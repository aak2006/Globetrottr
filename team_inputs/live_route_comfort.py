#!/usr/bin/env python3
"""
Globetrottr - live-data route comfort analysis. NO synthetic or bundled road data.

Live sources
  Route geometry/distance/duration : Google Routes API (GOOGLE_MAPS_API_KEY)  or  OSRM (open, no key)
  Elevation                        : Google Elevation API                      or  OpenTopoData SRTM
  Road surface / smoothness        : OpenStreetMap tags via Overpass (crowd-sourced, partial coverage)

What it does NOT claim
  * Nobody here measures vibration. Bumpiness is only reported when enough OSM surface/smoothness
    tags exist along the route; otherwise it is "unknown".
  * Curvature and climb are reported SEPARATELY from surface roughness (they are not proof of bumps).
  * The motion-sickness score is a transparent, UNCALIBRATED heuristic. Tune the constants below
    against real traveller feedback before showing it as a validated prediction.

Usage:  python live_route_comfort.py "Kochi" "Munnar" --sensitivity high --provider osrm
"""
import argparse, json, math, os, time
import requests

UA = {"User-Agent": "globetrottr/1.0 (contact: set-your-email@example.com)"}  # set a real contact
TIMEOUT = 30

# ---- uncalibrated heuristic constants (tune with real feedback) ----
CURV_HIGH_DEG_PER_KM = 250.0      # curvature at which curve score saturates
CLIMB_HIGH_M_PER_KM = 40.0        # net up+down per km at which climb score saturates
DURATION_HIGH_H = 4.0
SENSITIVITY_MULT = {"low": 0.8, "medium": 1.0, "high": 1.25}
MIN_SURFACE_COVERAGE = 0.5        # below this, bumpiness stays "unknown"
ROUGH_SURFACES = {"unpaved", "gravel", "dirt", "ground", "earth", "sand", "mud", "grass",
                  "compacted", "fine_gravel", "pebblestone", "cobblestone", "sett", "unhewn_cobblestone"}
ROUGH_SMOOTHNESS = {"bad", "very_bad", "horrible", "very_horrible", "impassable"}

# ---------------- geometry ----------------
def haversine_km(a, b):
    (la1, lo1), (la2, lo2) = a, b
    p1, p2 = math.radians(la1), math.radians(la2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lo2 - lo1) / 2) ** 2
    return 6371.0088 * 2 * math.asin(math.sqrt(h))

def bearing(a, b):
    (la1, lo1), (la2, lo2) = a, b
    p1, p2, dl = math.radians(la1), math.radians(la2), math.radians(lo2 - lo1)
    return math.degrees(math.atan2(math.sin(dl) * math.cos(p2),
           math.cos(p1) * math.sin(p2) - math.sin(p1) * math.cos(p2) * math.cos(dl))) % 360

def decode_polyline(s, precision=5):
    """Google encoded polyline -> [(lat, lon)]"""
    pts, i, lat, lon, f = [], 0, 0, 0, 10 ** precision
    while i < len(s):
        for which in (0, 1):
            shift = result = 0
            while True:
                b = ord(s[i]) - 63; i += 1
                result |= (b & 0x1F) << shift; shift += 5
                if b < 0x20: break
            d = ~(result >> 1) if result & 1 else result >> 1
            if which == 0: lat += d
            else: lon += d
        pts.append((lat / f, lon / f))
    return pts

def path_length_km(pts):
    return sum(haversine_km(pts[i], pts[i + 1]) for i in range(len(pts) - 1))

def curvature_deg_per_km(pts, min_step_km=0.03):
    """Total absolute heading change / km, ignoring sub-30 m jitter."""
    kept = [pts[0]]
    for p in pts[1:]:
        if haversine_km(kept[-1], p) >= min_step_km: kept.append(p)
    if len(kept) < 3: return 0.0
    total = 0.0
    for i in range(1, len(kept) - 1):
        d = (bearing(kept[i], kept[i + 1]) - bearing(kept[i - 1], kept[i]) + 180) % 360 - 180
        total += abs(d)
    return total / max(path_length_km(kept), 1e-6)

def sample_along(pts, n):
    """n points evenly spaced by distance (includes both ends)."""
    if len(pts) < 2 or n < 2: return list(pts)
    cum = [0.0]
    for i in range(1, len(pts)): cum.append(cum[-1] + haversine_km(pts[i - 1], pts[i]))
    total, out, j = cum[-1], [], 0
    for k in range(n):
        target = total * k / (n - 1)
        while j < len(cum) - 2 and cum[j + 1] < target: j += 1
        seg = cum[j + 1] - cum[j]
        t = 0 if seg == 0 else (target - cum[j]) / seg
        out.append((pts[j][0] + t * (pts[j + 1][0] - pts[j][0]), pts[j][1] + t * (pts[j + 1][1] - pts[j][1])))
    return out

def elevation_stats(elevs, length_km, hysteresis_m=3.0):
    """Gain/loss with hysteresis (suppresses SRTM noise) + max gradient over ~sample spacing."""
    if len(elevs) < 2 or length_km <= 0: return None
    gain = loss = 0.0; ref = elevs[0]
    for e in elevs[1:]:
        if e - ref >= hysteresis_m: gain += e - ref; ref = e
        elif ref - e >= hysteresis_m: loss += ref - e; ref = e
    step_m = length_km * 1000 / (len(elevs) - 1)
    max_grad = max(abs(elevs[i + 1] - elevs[i]) / step_m * 100 for i in range(len(elevs) - 1))
    return {"gain_m": round(gain), "loss_m": round(loss), "min_m": round(min(elevs)), "max_m": round(max(elevs)),
            "max_gradient_pct": round(max_grad, 1), "sample_spacing_m": round(step_m)}

# ---------------- live providers ----------------
def geocode(query):
    """Nominatim (OSM). 1 req/s policy. Returns (lat, lon, display_name)."""
    r = requests.get("https://nominatim.openstreetmap.org/search", headers=UA, timeout=TIMEOUT,
                     params={"q": query, "format": "jsonv2", "limit": 1})
    r.raise_for_status(); j = r.json()
    if not j: raise ValueError(f"No geocoding result for {query!r}")
    time.sleep(1.0)
    return float(j[0]["lat"]), float(j[0]["lon"]), j[0]["display_name"]

def route_osrm(o, d):
    url = f"https://router.project-osrm.org/route/v1/driving/{o[1]},{o[0]};{d[1]},{d[0]}"
    r = requests.get(url, headers=UA, timeout=TIMEOUT, params={"overview": "full", "geometries": "geojson"})
    r.raise_for_status(); j = r.json()
    if j.get("code") != "Ok": raise RuntimeError(f"OSRM: {j.get('code')} {j.get('message','')}")
    rt = j["routes"][0]
    return {"provider": "osrm", "distance_km": rt["distance"] / 1000, "duration_min": rt["duration"] / 60,
            "points": [(lat, lon) for lon, lat in rt["geometry"]["coordinates"]]}

def route_google(o, d, key):
    r = requests.post("https://routes.googleapis.com/directions/v2:computeRoutes", timeout=TIMEOUT,
        headers={"X-Goog-Api-Key": key, "Content-Type": "application/json",
                 "X-Goog-FieldMask": "routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline"},
        json={"origin": {"location": {"latLng": {"latitude": o[0], "longitude": o[1]}}},
              "destination": {"location": {"latLng": {"latitude": d[0], "longitude": d[1]}}},
              "travelMode": "DRIVE", "routingPreference": "TRAFFIC_AWARE"})
    r.raise_for_status(); rts = r.json().get("routes") or []
    if not rts: raise RuntimeError("Google Routes returned no route")
    rt = rts[0]
    return {"provider": "google_routes", "distance_km": rt["distanceMeters"] / 1000,
            "duration_min": float(rt["duration"].rstrip("s")) / 60,
            "points": decode_polyline(rt["polyline"]["encodedPolyline"])}

def elevation_google(pts, key):
    out = []
    for i in range(0, len(pts), 100):
        loc = "|".join(f"{a},{b}" for a, b in pts[i:i + 100])
        r = requests.get("https://maps.googleapis.com/maps/api/elevation/json", timeout=TIMEOUT,
                         params={"locations": loc, "key": key}); r.raise_for_status(); j = r.json()
        if j.get("status") != "OK": raise RuntimeError(f"Google Elevation: {j.get('status')}")
        out += [x["elevation"] for x in j["results"]]
    return out

def elevation_opentopo(pts):
    out = []
    for i in range(0, len(pts), 100):  # public server: 100 locations/request, ~1 req/s
        loc = "|".join(f"{a},{b}" for a, b in pts[i:i + 100])
        r = requests.get("https://api.opentopodata.org/v1/srtm90m", headers=UA, timeout=TIMEOUT, params={"locations": loc})
        r.raise_for_status(); j = r.json()
        if j.get("status") != "OK": raise RuntimeError(f"OpenTopoData: {j}")
        out += [x["elevation"] for x in j["results"]]; time.sleep(1.1)
    if any(e is None for e in out): raise RuntimeError("OpenTopoData returned null elevations")
    return out

def osm_surface_tags(sample_pts, radius_m=30, max_match_m=40):
    """For each sample point, take surface/smoothness of the nearest OSM highway way, if tagged."""
    flat = ",".join(f"{a:.5f},{b:.5f}" for a, b in sample_pts)
    q = f'[out:json][timeout:60];way(around:{radius_m},{flat})["highway"];out tags geom;'
    r = requests.post("https://overpass-api.de/api/interpreter", data={"data": q}, headers=UA, timeout=90)
    r.raise_for_status(); ways = r.json().get("elements", [])
    res = []
    for p in sample_pts:
        best, bd = None, 1e9
        for w in ways:
            for g in w.get("geometry", []):
                dd = haversine_km(p, (g["lat"], g["lon"])) * 1000
                if dd < bd: bd, best = dd, w
        tags = best.get("tags", {}) if best and bd <= max_match_m else {}
        res.append({"surface": tags.get("surface"), "smoothness": tags.get("smoothness")})
    return res

# ---------------- scoring ----------------
def surface_summary(tagged):
    n = len(tagged)
    known = [t for t in tagged if t["surface"] or t["smoothness"]]
    cov = len(known) / n if n else 0.0
    rough = [t for t in known if (t["surface"] in ROUGH_SURFACES) or (t["smoothness"] in ROUGH_SMOOTHNESS)]
    rough_share = len(rough) / len(known) if known else None
    if cov < MIN_SURFACE_COVERAGE or rough_share is None:
        est = None; status = "insufficient_verified_surface_data"
    else:
        est = "low" if rough_share < 0.1 else "moderate" if rough_share < 0.3 else "high"
        status = "estimated_from_osm_tags"
    return {"osm_tag_coverage_pct": round(cov * 100), "rough_share_of_tagged_pct":
            None if rough_share is None else round(rough_share * 100), "bumpiness_estimate": est, "status": status}

def motion_sickness_heuristic(curv, climb_m_per_km, duration_min, sensitivity):
    c = min(curv / CURV_HIGH_DEG_PER_KM, 1); e = min(climb_m_per_km / CLIMB_HIGH_M_PER_KM, 1)
    t = min(duration_min / 60 / DURATION_HIGH_H, 1)
    base = 0.5 * c + 0.3 * e + 0.2 * t
    score = min(base * SENSITIVITY_MULT[sensitivity], 1.0)
    level = "low" if score < 0.33 else "moderate" if score < 0.66 else "high"
    return {"score_0_1": round(score, 2), "level": level, "method": "heuristic_UNCALIBRATED",
            "components": {"curvature": round(c, 2), "climb": round(e, 2), "duration": round(t, 2)}}

# ---------------- main entry ----------------
def analyse_trip(origin, destination, sensitivity="medium", provider="osrm", elevation_provider=None,
                 n_elev=100, n_surface=60):
    """origin/destination: 'lat,lon' or free text. Returns a JSON-serialisable dict."""
    sensitivity = sensitivity.lower()
    if sensitivity not in SENSITIVITY_MULT: raise ValueError("sensitivity must be low/medium/high")
    key = os.getenv("GOOGLE_MAPS_API_KEY")
    def resolve(x):
        try: a, b = x.split(","); return float(a), float(b), x
        except ValueError: return geocode(x)
    o, d = resolve(origin), resolve(destination)
    rt = route_google(o[:2], d[:2], key) if provider == "google" else route_osrm(o[:2], d[:2])
    pts = rt["points"]; length = path_length_km(pts)
    ep = elevation_provider or ("google" if provider == "google" and key else "opentopo")
    elev_pts = sample_along(pts, n_elev)
    elevs = elevation_google(elev_pts, key) if ep == "google" else elevation_opentopo(elev_pts)
    es = elevation_stats(elevs, length)
    curv = curvature_deg_per_km(pts)
    climb_per_km = (es["gain_m"] + es["loss_m"]) / max(length, 1e-6)
    surf = surface_summary(osm_surface_tags(sample_along(pts, n_surface)))
    return {
        "retrieved_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "origin": {"query": origin, "lat": o[0], "lon": o[1]}, "destination": {"query": destination, "lat": d[0], "lon": d[1]},
        "route": {"provider": rt["provider"], "distance_km": round(rt["distance_km"], 1), "duration_min": round(rt["duration_min"])},
        "geometry": {"curvature_deg_per_km": round(curv, 1), "elevation": es, "elevation_provider": ep},
        "road_surface": surf,
        "motion_sickness": motion_sickness_heuristic(curv, climb_per_km, rt["duration_min"], sensitivity),
        "notes": ["Bumpiness is never inferred from curvature or elevation.",
                  "OSM surface tags are crowd-sourced; low coverage => bumpiness unknown.",
                  "Motion-sickness score is an uncalibrated heuristic."],
        "attribution": "Route/map data: " + ("Google" if provider == "google" else "OSRM, © OpenStreetMap contributors (ODbL)")
                       + "; surface tags © OpenStreetMap contributors (ODbL); elevation: " + ep,
    }

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("origin"); ap.add_argument("destination")
    ap.add_argument("--sensitivity", default="medium", choices=list(SENSITIVITY_MULT))
    ap.add_argument("--provider", default="osrm", choices=["osrm", "google"])
    a = ap.parse_args()
    print(json.dumps(analyse_trip(a.origin, a.destination, a.sensitivity, a.provider), indent=2))
