import io
import json
import sys
from pathlib import Path

from docx import Document
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402


client = TestClient(app)


def _build_text_pdf_bytes(lines):
    """Build a minimal valid single-page PDF containing extractable text lines."""
    stream_lines = ["BT", "/F1 11 Tf", "40 760 Td", "14 TL"]
    for idx, line in enumerate(lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx == 0:
            stream_lines.append(f"({escaped}) Tj")
        else:
            stream_lines.append(f"T* ({escaped}) Tj")
    stream_bytes = "\n".join(stream_lines + ["ET"]).encode("latin-1")

    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1") + stream_bytes + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets = []
    for obj in objs:
        offsets.append(buf.tell())
        buf.write(obj)
    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets:
        buf.write(f"{off:010d} 00000 n \n".encode("latin-1"))
    buf.write(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return buf.getvalue()


def test_parse_json_itinerary():
    payload = {
        "activities": [
            {
                "activity_id": "M001",
                "name": "Tea Museum",
                "duration_minutes": 90,
                "location": {"name": "Tea Museum, Munnar", "latitude": 10.0955, "longitude": 77.0507},
                "is_fixed": True,
            }
        ]
    }
    res = client.post(
        "/itineraries/parse",
        files={"file": ("munnar.json", json.dumps(payload).encode("utf-8"), "application/json")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["file_type"] == "json"
    assert data["activity_count"] == 1
    assert data["activities"][0]["activity_id"] == "M001"


def test_parse_csv_itinerary():
    csv_text = (
        "activity_id,name,location,duration_minutes,day_number,start_time,end_time,is_fixed\n"
        "M001,Tea Museum,\"Tea Museum, Munnar\",90,1,09:00,10:30,true\n"
        "M002,Mattupetty Dam,\"Mattupetty, Munnar\",60,1,11:00,12:00,false\n"
    )
    res = client.post(
        "/itineraries/parse",
        files={"file": ("munnar.csv", csv_text.encode("utf-8"), "text/csv")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["activity_count"] == 2
    assert data["day_count"] == 1


def test_parse_3day_munnar_pdf_ignores_headings_and_notes():
    pdf_bytes = _build_text_pdf_bytes([
        "MUNNAR",
        "3-Day / 2-Night Sample Travel Itinerary",
        "Trip Overview: Scenic hill station group trip",
        "Day 1: Kochi to Munnar",
        "07:00 - 10:30 Drive from Kochi to Munnar",
        "10:30 - 11:00 Refreshment break",
        "12:30 - 14:00 Hotel check-in and lunch",
        "14:30 - 16:00 Visit Tea Museum",
        "16:30 - 18:00 Tea garden viewpoint visit",
        "19:30 - 21:00 Dinner and overnight",
        "Day 2: Eravikulam & Subgroup Split",
        "06:00 - 07:30 Sunrise viewpoint visit (Pothamedu View Point)",
        "08:00 - 09:00 Breakfast",
        "09:30 - 12:00 Visit Eravikulam National Park",
        "12:30 - 13:30 Lunch",
        "14:00 - 16:00 Adventure subgroup",
        "14:00 - 16:00 Scenic tea estate subgroup",
        "14:00 - 16:00 Relaxed leisure subgroup",
        "16:00 - 16:30 Subgroup reunion and headcount",
        "16:45 - 18:00 Visit Mattupetty Dam area",
        "19:30 - 21:00 Dinner and overnight",
        "Day 3: Departure",
        "08:00 - 09:30 Breakfast and hotel check-out",
        "10:00 - 11:30 Visit Echo Point or Kundala Lake",
        "12:00 - 12:30 Refreshment break",
        "12:30 - 16:00 Drive from Munnar to Kochi",
        "Notes and Disclaimers",
        "Timings are subject to weather and traffic conditions.",
        "Traveller Preferences: Relaxed / Balanced / Adventure",
        "Page 1 of 1",
    ])
    res = client.post(
        "/itineraries/parse",
        files={"file": ("munnar_sample_itinerary.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["day_count"] == 3
    assert data["activity_count"] == 18
    assert data["validation_errors"] == []
    assert data["summary"] == "18 activities extracted across 3 days"

    by_name = {a["name"]: a for a in data["activities"]}
    assert by_name["Drive from Kochi to Munnar"]["location"]["name"] == "Kochi to Munnar"
    assert by_name["Drive from Kochi to Munnar"]["duration_minutes"] == 210
    assert by_name["Drive from Kochi to Munnar"]["is_fixed"] is True

    # Do not invent fake locations when not present in the PDF
    assert data["activities"][1]["name"] == "Refreshment break"
    assert data["activities"][1]["location"]["name"] == ""
    assert by_name["Hotel check-in and lunch"]["location"]["name"] == ""
    assert by_name["Visit Tea Museum"]["location"]["name"] == "Tea Museum"
    assert by_name["Visit Tea Museum"]["is_fixed"] is False

    assert by_name["Visit Eravikulam National Park"]["location"]["name"] == "Eravikulam National Park"
    assert by_name["Visit Eravikulam National Park"]["is_fixed"] is False

    assert "Interest-based subgroup activities" in by_name
    assert by_name["Interest-based subgroup activities"]["is_fixed"] is False
    assert by_name["Subgroup reunion and headcount"]["location"]["name"] == ""
    assert by_name["Subgroup reunion and headcount"]["is_fixed"] is True

    assert by_name["Visit Mattupetty Dam area"]["location"]["name"] == "Mattupetty Dam"
    assert by_name["Visit Echo Point or Kundala Lake"]["location"]["name"] == "Echo Point / Kundala Lake"
    assert by_name["Drive from Munnar to Kochi"]["location"]["name"] == "Munnar to Kochi"
    assert by_name["Drive from Munnar to Kochi"]["is_fixed"] is True

    # Overview, notes, and preferences preserved in trip_metadata rather than turned into activities
    meta = data["trip_metadata"]
    assert meta["destination"] == "Munnar"
    assert meta["duration_days"] == 3
    assert "Scenic hill station group trip" in meta["overview"]
    assert any("weather and traffic" in n for n in meta["notes"])
    assert any("Relaxed" in p for p in meta["preferences"])


def test_pdf_does_not_invent_location_or_60min_duration():
    pdf_bytes = _build_text_pdf_bytes([
        "Day 1: Arrival",
        "Refreshment break",
    ])
    res = client.post(
        "/itineraries/parse",
        files={"file": ("no_schedule.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["validation_errors"] == []
    act = data["activities"][0]
    assert act["name"] == "Refreshment break"
    assert act["location"]["name"] == ""
    assert act["duration_minutes"] is None


def test_flexible_pdf_allows_missing_location_duration_and_onward_time():
    pdf_bytes = _build_text_pdf_bytes([
        "GOA RETREAT",
        "Day 1: Arrival",
        "19:00 onward Dinner and overnight stay | Location: Not specified",
    ])
    res = client.post(
        "/itineraries/parse",
        files={"file": ("goa_onward.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["validation_errors"] == []
    act = data["activities"][0]
    assert act["name"] == "Dinner and overnight stay"
    assert act["start_time"] == "19:00"
    assert act["end_time"] is None
    assert act["duration_minutes"] is None
    assert act["location"]["name"] == ""

    # Confirm POST /trips accepts the imported activity with unspecified location, duration, and end_time
    trip_res = client.post(
        "/trips",
        json={
            "title": "Goa Retreat",
            "destination": "Goa",
            "days": [
                {
                    "day_number": 1,
                    "activities": [
                        {
                            "activity_id": act["activity_id"],
                            "name": act["name"],
                            "description": act["description"],
                            "location": None,
                            "duration": None,
                            "is_fixed": act["is_fixed"],
                            "start_time": act["start_time"],
                            "end_time": act["end_time"],
                        }
                    ],
                }
            ],
        },
    )
    assert trip_res.status_code == 201
    created = trip_res.json()
    assert created["days"][0]["activities"][0]["duration"] is None
    assert created["days"][0]["activities"][0]["location"] is None


def test_non_munnar_paragraph_pdf_preserves_descriptions_and_notes():
    pdf_bytes = _build_text_pdf_bytes([
        "ROYAL RAJASTHAN",
        "Destination: Jaipur",
        "2-Day Heritage Tour",
        "Trip Overview: Guided cultural tour of Jaipur forts and bazaars.",
        "Day 1: Delhi to Jaipur",
        "- Depart Delhi after breakfast.",
        "Approx. 4-5 hours by road; allow extra time for stops and traffic.",
        "- Visit Amber Fort @ Amer, Jaipur",
        "Day 2: Old City",
        "- Morning walk at Hawa Mahal",
        "Notes: Carry comfortable walking shoes and drinking water.",
    ])
    res = client.post(
        "/itineraries/parse",
        files={"file": ("jaipur_tour.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["day_count"] == 2
    assert data["activity_count"] == 3
    assert data["validation_errors"] == []

    first = data["activities"][0]
    assert first["name"] == "Depart Delhi after breakfast."
    assert "Approx. 4-5 hours by road; allow extra time for stops and traffic." in first["description"]
    assert data["activities"][1]["location"]["name"] == "Amer, Jaipur"
    assert data["activities"][2]["location"]["name"] == "Hawa Mahal"
    assert data["trip_metadata"]["destination"] == "Jaipur"
    assert "Guided cultural tour" in data["trip_metadata"]["overview"]
    assert any("comfortable walking shoes" in n for n in data["trip_metadata"]["notes"])

    # Confirm POST /trips succeeds with these paragraph-extracted activities (even with null durations/locations)
    days_map = {}
    for a in data["activities"]:
        dn = a["day_number"] or 1
        days_map.setdefault(dn, []).append({
            "activity_id": a["activity_id"],
            "name": a["name"],
            "description": a["description"],
            "location": a["location"] if a["location"]["name"] else None,
            "duration": a["duration_minutes"],
            "is_fixed": a["is_fixed"],
            "start_time": a["start_time"],
            "end_time": a["end_time"],
        })
    trip_res = client.post(
        "/trips",
        json={
            "title": "Royal Rajasthan",
            "destination": "Jaipur",
            "days": [{"day_number": dn, "activities": acts} for dn, acts in sorted(days_map.items())],
        },
    )
    assert trip_res.status_code == 201


def test_scanned_pdf_reports_ocr_required():
    empty_pdf = _build_text_pdf_bytes([])
    res = client.post(
        "/itineraries/parse",
        files={"file": ("scanned.pdf", empty_pdf, "application/pdf")},
    )
    assert res.status_code == 400
    assert "ocr" in res.json()["detail"].lower()


def test_parse_docx_table_itinerary():
    doc = Document()
    table = doc.add_table(rows=3, cols=5)
    headers = ["activity_id", "name", "location", "duration_minutes", "is_fixed"]
    for c, h in enumerate(headers):
        table.cell(0, c).text = h
    for c, val in enumerate(["D001", "Tea Gardens Walk", "Munnar Tea Estate", "75", "true"]):
        table.cell(1, c).text = val
    for c, val in enumerate(["D002", "Echo Point", "Echo Point, Munnar", "60", "false"]):
        table.cell(2, c).text = val

    buf = io.BytesIO()
    doc.save(buf)
    res = client.post(
        "/itineraries/parse",
        files={
            "file": (
                "munnar_itinerary.docx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["activity_count"] == 2


def test_legacy_doc_returns_clear_unsupported_error():
    res = client.post(
        "/itineraries/parse",
        files={"file": ("legacy.doc", b"dummy binary doc", "application/msword")},
    )
    assert res.status_code == 415
    assert ".doc" in res.json()["detail"].lower()
