# Globetrottr – live-data pack (Munnar demo)

Built from `Munnar_Integration_Release_Candidate.zip`, following the team's brief:
**small verified activity metadata + everything else via live APIs.**

## What's in here
| File | Purpose |
|---|---|
| `activity_metadata.csv` | The 9 fields the team asked for, 24 Munnar activities. No coordinates, hours, fees, weather or ratings. |
| `build_activity_metadata.py` | Regenerates the CSV from the old pack (so every value is traceable). |
| `live_route_comfort.py` | Live route → curvature, elevation, OSM surface tags → comfort output. Providers: OSRM or Google Routes. |
| `tests/test_offline.py` | 7 offline tests of the maths/scoring (pass). They do not touch the network. |

## Deliberately removed (synthetic / demo / unverified)
`bumpy_ghat_road_segments.csv`, `motion_sickness_research.csv`, `comfort_rules_demo.csv`, `traveller_preferences.csv`,
`traveller_feedback.csv`, `munnar_route_segments.csv`, `munnar_master_itinerary.json`, `company_rules.json`,
all coordinates/fees/hours columns. Live replacements: routes, elevation and surface come from the APIs at request time.

## Honest status
- **Not run against the live APIs.** The build sandbox had no internet. Run once on a connected machine:
  `python live_route_comfort.py "Kochi" "Munnar" --sensitivity high --provider osrm` and check the JSON.
- `mandatory_or_optional` and `is_fixed_every_itinerary` are `PENDING_OWNER_DECISION` for all 24 – only the company can decide.
- `verification_status` is `desk_referenced_NOT_company_approved` for every row. Duration/intensity/tags are the old pack's team estimates.
- Restrictions are only those already stated in the old pack's notes; others say "None documented - confirm with company".
- Only **one** destination (Munnar) exists; the brief asked for 2–3. Another 1–2 need new source data.
- Activity coordinates: resolve at runtime from `api_search_query` (Google Places Text Search or Nominatim) and have a human confirm the pin.

## What "live" can and can't tell you
- Google/OSRM give geometry, distance, duration. Neither measures bumpiness.
- Surface roughness comes from OSM `surface`/`smoothness` tags (crowd-sourced, patchy). If < 50% of sampled points are tagged,
  `bumpiness_estimate` is `null` with status `insufficient_verified_surface_data` – by design.
- Curvature and climb are reported separately from surface. The motion-sickness score is an **uncalibrated heuristic**
  (constants at the top of the file) – calibrate with real traveller feedback before calling it a prediction.

## Setup
`pip install -r requirements.txt`; for Google: `export GOOGLE_MAPS_API_KEY=...` (enable Routes + Elevation APIs) and use `--provider google`.
Set a real contact email in `UA` (Nominatim/Overpass policy). Public OSRM/Nominatim/Overpass/OpenTopoData servers are for light demo use only; cache results.
Attribution: © OpenStreetMap contributors (ODbL).

## Backend wiring
Call `analyse_trip(origin, destination, sensitivity, provider)` from your endpoint; store the returned dict (JSON) against the trip row in PostgreSQL
(`retrieved_at_utc` is included for cache expiry). Don't store raw API responses permanently.
