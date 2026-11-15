import os
import sys
import copy
import json
from pathlib import Path
from unittest.mock import patch, MagicMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

PROJECT_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = PROJECT_ROOT / "backend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from database import Base, get_db
from main import app
from ai_ml.generate_itinerary import validate_activity_rules
from services.routing import (
    get_route_between_points,
    get_multi_stop_route,
    integrate_routing_into_schedule,
)


# ==========================================
# ISOLATED TEST DATABASE FIXTURE
# ==========================================

@pytest.fixture
def client():
    """
    Create an isolated in-memory database per test so real PostgreSQL
    records are never modified or overwritten during testing.
    """
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


# ==========================================
# CUSTOM NON-MUNNAR TRIP PAYLOAD (JAIPUR)
# ==========================================

JAIPUR_TRIP_PAYLOAD = {
    "title": "Jaipur Royal Heritage & Desert Cultural Tour",
    "destination": "Jaipur, Rajasthan, India",
    "start_date": "2026-12-10",
    "group_size": 4,
    "days": [
        {
            "day_number": 1,
            "activities": [
                {
                    "activity_id": "JPR-101",
                    "name": "Amber Fort Guided Heritage Walk",
                    "description": "Guided tour of the hilltop Amber Fort and Sheesh Mahal.",
                    "location": {
                        "name": "Amber Fort, Jaipur",
                        "latitude": 26.9855,
                        "longitude": 75.8513,
                    },
                    "duration": 120,
                    "category": "heritage",
                    "interest_tags": ["history", "architecture", "culture"],
                    "is_fixed": True,
                    "is_optional": False,
                    "walking_level": "moderate",
                    "start_time": "09:00",
                    "end_time": "11:00",
                },
                {
                    "activity_id": "JPR-102",
                    "name": "City Palace Museum Visit",
                    "description": "Explore royal courtyards, textiles and museum galleries.",
                    "location": {
                        "name": "City Palace, Jaipur",
                        "latitude": 26.9258,
                        "longitude": 75.8237,
                    },
                    "duration": 90,
                    "category": "culture",
                    "interest_tags": ["history", "culture", "museums"],
                    "is_fixed": False,
                    "is_optional": False,
                    "walking_level": "easy",
                    "start_time": "13:00",
                    "end_time": "14:30",
                },
                {
                    "activity_id": "JPR-103",
                    "name": "Nahargarh Fort Sunset Trek",
                    "description": "Steep scenic hike up to Nahargarh Fort ridge.",
                    "location": {
                        "name": "Nahargarh Fort, Jaipur",
                        "latitude": 26.9373,
                        "longitude": 75.8155,
                    },
                    "duration": 90,
                    "category": "adventure",
                    "interest_tags": ["trekking", "photography", "outdoor"],
                    "is_fixed": False,
                    "is_optional": True,
                    "walking_level": "strenuous",
                    "start_time": "16:30",
                    "end_time": "18:00",
                },
            ],
        },
        {
            "day_number": 2,
            "activities": [
                {
                    "activity_id": "JPR-201",
                    "name": "Hawa Mahal & Jantar Mantar Observatory",
                    "description": "Morning visit to the Palace of Winds and astronomical instruments.",
                    "location": {
                        "name": "Jantar Mantar, Jaipur",
                        "latitude": 26.9248,
                        "longitude": 75.8246,
                    },
                    "duration": 90,
                    "category": "sightseeing",
                    "interest_tags": ["history", "science", "photography"],
                    "is_fixed": False,
                    "is_optional": False,
                    "walking_level": "easy",
                    "start_time": "09:30",
                    "end_time": "11:00",
                },
                {
                    "activity_id": "JPR-202",
                    "name": "Johari Bazaar Craft & Culinary Walk",
                    "description": "Sample traditional Rajasthani cuisine and local crafts.",
                    "location": {
                        "name": "Johari Bazaar, Jaipur",
                        "latitude": 26.9210,
                        "longitude": 75.8278,
                    },
                    "duration": 75,
                    "category": "food",
                    "interest_tags": ["food", "shopping", "culture"],
                    "is_fixed": False,
                    "is_optional": True,
                    "walking_level": "moderate",
                    "start_time": "15:00",
                    "end_time": "16:15",
                },
            ],
        },
    ],
}


def build_mock_generated_itineraries(master_data: dict) -> dict:
    """
    Build valid 3-style generated output dynamically from whatever master_data
    was passed in, respecting fixed and mandatory rules.
    """
    trip_id = master_data["trip_id"]
    intensity_to_walking = {
        "low": "easy",
        "medium": "moderate",
        "high": "strenuous",
    }

    def convert_activity(act, start_override=None, end_override=None):
        is_fixed = bool(act.get("is_fixed", False))
        return {
            "activity_id": act["activity_id"],
            "name": act["name"],
            "description": act.get("description", ""),
            "location": act["location"],
            "duration": act.get("duration_minutes", act.get("duration", 60)),
            "category": act["category"],
            "is_fixed": is_fixed,
            "is_optional": False if is_fixed else bool(act.get("is_optional", False)),
            "walking_level": intensity_to_walking.get(
                act.get("intensity"),
                act.get("walking_level", "moderate"),
            ),
            "start_time": act["start_time"] if is_fixed else (start_override or act.get("start_time") or "10:00"),
            "end_time": act["end_time"] if is_fixed else (end_override or act.get("end_time") or "11:30"),
        }

    relaxed_days = []
    balanced_days = []
    adventure_days = []

    for day in master_data["days"]:
        day_num = day["day_number"]
        acts = day["activities"]

        # Relaxed: only fixed + mandatory (omit optional)
        rel_acts = [
            convert_activity(a)
            for a in acts
            if a.get("is_fixed") or not a.get("is_optional", False)
        ]
        # Balanced: fixed + mandatory + first optional if present
        bal_acts = []
        optional_added = False
        for a in acts:
            if a.get("is_fixed") or not a.get("is_optional", False):
                bal_acts.append(convert_activity(a))
            elif not optional_added:
                bal_acts.append(convert_activity(a))
                optional_added = True
        # Adventure: all activities (fixed + mandatory + all optional)
        adv_acts = [convert_activity(a) for a in acts]

        relaxed_days.append({"day_number": day_num, "activities": rel_acts})
        balanced_days.append({"day_number": day_num, "activities": bal_acts})
        adventure_days.append({"day_number": day_num, "activities": adv_acts})

    return {
        "trip_id": trip_id,
        "options": [
            {
                "option_id": f"{trip_id}_relaxed",
                "trip_id": trip_id,
                "style": "relaxed",
                "status": "pending_approval",
                "summary": f"Relaxed itinerary for {master_data.get('destination', 'trip')}.",
                "days": relaxed_days,
            },
            {
                "option_id": f"{trip_id}_balanced",
                "trip_id": trip_id,
                "style": "balanced",
                "status": "pending_approval",
                "summary": f"Balanced itinerary for {master_data.get('destination', 'trip')}.",
                "days": balanced_days,
            },
            {
                "option_id": f"{trip_id}_adventure",
                "trip_id": trip_id,
                "style": "adventure",
                "status": "pending_approval",
                "summary": f"Adventure itinerary for {master_data.get('destination', 'trip')}.",
                "days": adventure_days,
            },
        ],
    }


# ==========================================
# 1. TRIP FUNCTIONALITY TESTS
# ==========================================

def test_create_retrieve_and_list_trips(client):
    # Create trip
    res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    assert res.status_code == 201
    created = res.json()
    trip_id = created["trip_id"]
    assert trip_id.startswith("TRIP-")
    assert created["title"] == JAIPUR_TRIP_PAYLOAD["title"]
    assert created["destination"] == "Jaipur, Rajasthan, India"
    assert len(created["days"]) == 2

    # Retrieve trip
    get_res = client.get(f"/trips/{trip_id}")
    assert get_res.status_code == 200
    fetched = get_res.json()
    assert fetched["trip_id"] == trip_id
    assert fetched["destination"] == "Jaipur, Rajasthan, India"

    # List trips
    list_res = client.get("/trips")
    assert list_res.status_code == 200
    trips = list_res.json()
    assert len(trips) == 1
    assert trips[0]["trip_id"] == trip_id
    assert trips[0]["day_count"] == 2
    assert trips[0]["option_counts"] == {
        "pending_approval": 0,
        "approved": 0,
        "rejected": 0,
    }


def test_update_trip_details(client):
    res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    trip_id = res.json()["trip_id"]

    upd_res = client.put(
        f"/trips/{trip_id}",
        json={"title": "Updated Jaipur Heritage Tour", "group_size": 8},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["title"] == "Updated Jaipur Heritage Tour"
    assert upd_res.json()["group_size"] == 8


def test_invalid_trip_id_returns_404(client):
    res = client.get("/trips/TRIP-NONEXISTENT")
    assert res.status_code == 404
    assert res.json()["detail"] == "Trip not found"

    upd_res = client.put("/trips/TRIP-NONEXISTENT", json={"title": "Nope"})
    assert upd_res.status_code == 404


# ==========================================
# 2. AI/ML GENERATION & VALIDATION TESTS
# ==========================================

def test_dynamic_trip_generation_and_rules(client):
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    trip_id = create_res.json()["trip_id"]

    with patch(
        "services.itinerary_generator.generate_itineraries",
        side_effect=lambda master_data, save_output=False: build_mock_generated_itineraries(master_data),
    ) as mock_gen:
        gen_res = client.post(f"/trips/{trip_id}/generate")
        assert gen_res.status_code == 200
        body = gen_res.json()
        assert body["trip_id"] == trip_id
        assert len(body["options"]) == 3

        # Verify actual trip data was passed as master_data (not sample Munnar)
        passed_master = mock_gen.call_args.kwargs["master_data"]
        assert passed_master["trip_id"] == trip_id
        assert passed_master["destination"] == "Jaipur, Rajasthan, India"

        styles = {opt["style"] for opt in body["options"]}
        assert styles == {"relaxed", "balanced", "adventure"}

        for opt in body["options"]:
            assert opt["status"] == "pending_approval"
            day1_ids = [a["activity_id"] for a in opt["days"][0]["activities"]]
            day2_ids = [a["activity_id"] for a in opt["days"][1]["activities"]]
            # Fixed activity JPR-101 and mandatory JPR-102, JPR-201 must be in every option
            assert "JPR-101" in day1_ids
            assert "JPR-102" in day1_ids
            assert "JPR-201" in day2_ids

        # Duplicate generation without regenerate=true returns 409 Conflict
        dup_res = client.post(f"/trips/{trip_id}/generate")
        assert dup_res.status_code == 409


def test_ai_ml_validation_rejects_missing_fixed_mandatory_and_invented():
    master = {
        "trip_id": "TRIP-VAL-1",
        "days": [
            {
                "day_number": 1,
                "activities": [
                    {
                        "activity_id": "A1",
                        "name": "Fixed Act",
                        "description": "Desc",
                        "location": {"name": "Loc1", "latitude": 12.0, "longitude": 77.0},
                        "duration_minutes": 60,
                        "category": "culture",
                        "intensity": "low",
                        "is_fixed": True,
                        "is_optional": False,
                        "start_time": "09:00",
                        "end_time": "10:00",
                    },
                    {
                        "activity_id": "A2",
                        "name": "Mandatory Act",
                        "description": "Desc",
                        "location": {"name": "Loc2", "latitude": 12.1, "longitude": 77.1},
                        "duration_minutes": 60,
                        "category": "nature",
                        "intensity": "medium",
                        "is_fixed": False,
                        "is_optional": False,
                        "start_time": "11:00",
                        "end_time": "12:00",
                    },
                ],
            }
        ],
    }

    valid_generated = build_mock_generated_itineraries(master)
    validate_activity_rules(valid_generated, master)

    # 1. Invented activity
    invented = copy.deepcopy(valid_generated)
    invented["options"][0]["days"][0]["activities"].append({
        "activity_id": "INVENTED-999",
        "name": "Fake",
        "description": "",
        "location": {"name": "Fake", "latitude": None, "longitude": None},
        "duration": 30,
        "category": "other",
        "is_fixed": False,
        "is_optional": True,
        "walking_level": "easy",
        "start_time": "15:00",
        "end_time": "15:30",
    })
    with pytest.raises(ValueError, match="Unknown activity generated"):
        validate_activity_rules(invented, master)

    # 2. Missing mandatory activity (is_optional = false)
    missing_mandatory = copy.deepcopy(valid_generated)
    missing_mandatory["options"][0]["days"][0]["activities"] = [
        a for a in missing_mandatory["options"][0]["days"][0]["activities"]
        if a["activity_id"] != "A2"
    ]
    with pytest.raises(ValueError, match="Mandatory activity A2"):
        validate_activity_rules(missing_mandatory, master)

    # 3. Missing fixed activity (is_fixed = true)
    missing_fixed = copy.deepcopy(valid_generated)
    missing_fixed["options"][0]["days"][0]["activities"] = [
        a for a in missing_fixed["options"][0]["days"][0]["activities"]
        if a["activity_id"] != "A1"
    ]
    with pytest.raises(ValueError, match="Fixed activity A1 is missing"):
        validate_activity_rules(missing_fixed, master)


def test_invalid_ai_output_handled_gracefully(client):
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    trip_id = create_res.json()["trip_id"]

    with patch(
        "services.itinerary_generator.generate_itineraries",
        side_effect=ValueError("Groq returned invalid JSON"),
    ):
        res = client.post(f"/trips/{trip_id}/generate")
        assert res.status_code == 500
        assert "invalid JSON" in res.json()["detail"]

    # Database should remain clean (0 options saved on failure)
    opts = client.get(f"/trips/{trip_id}/options").json()
    assert opts == []


# ==========================================
# 3. COMPANY APPROVAL WORKFLOW TESTS
# ==========================================

def test_approval_rejection_editing_and_reset_workflow(client):
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    trip_id = create_res.json()["trip_id"]

    with patch(
        "services.itinerary_generator.generate_itineraries",
        side_effect=lambda master_data, save_output=False: build_mock_generated_itineraries(master_data),
    ):
        client.post(f"/trips/{trip_id}/generate")

    relaxed_id = f"{trip_id}_relaxed"
    balanced_id = f"{trip_id}_balanced"
    adventure_id = f"{trip_id}_adventure"

    # Initial status is pending_approval
    opt_res = client.get(f"/trips/{trip_id}/options/{relaxed_id}")
    assert opt_res.status_code == 200
    assert opt_res.json()["status"] == "pending_approval"

    # Approve relaxed option -> returns trip_id and style as well
    app_res = client.put(f"/trips/{trip_id}/options/{relaxed_id}/approve")
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"
    assert app_res.json()["trip_id"] == trip_id
    assert app_res.json()["style"] == "relaxed"

    # Approving an already approved option returns 400
    dup_app = client.put(f"/trips/{trip_id}/options/{relaxed_id}/approve")
    assert dup_app.status_code == 400

    # Reject balanced option
    rej_res = client.put(f"/trips/{trip_id}/options/{balanced_id}/reject")
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "rejected"

    # Regenerating while one option (relaxed) is approved is blocked (409)
    regen_blocked = client.post(f"/trips/{trip_id}/generate?regenerate=true")
    assert regen_blocked.status_code == 409

    # Edit the approved relaxed option -> resets its status to pending_approval
    edit_res = client.put(
        f"/trips/{trip_id}/options/{relaxed_id}",
        json={"summary": "Company-edited relaxed Jaipur summary"},
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["status"] == "pending_approval"
    assert edit_res.json()["summary"] == "Company-edited relaxed Jaipur summary"

    # Edit the rejected balanced option -> resets to pending_approval so it can be approved
    edit_bal = client.put(
        f"/trips/{trip_id}/options/{balanced_id}",
        json={"summary": "Revised balanced Jaipur itinerary"},
    )
    assert edit_bal.status_code == 200
    assert edit_bal.json()["status"] == "pending_approval"


# ==========================================
# 4. TRAVELLER ASSOCIATION & END-TO-END RECOMMENDATION TESTS
# ==========================================

def test_end_to_end_recommendation_and_traveller_association_workflow(client):
    # Step 1: Create trip
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    assert create_res.status_code == 201
    trip_id = create_res.json()["trip_id"]

    # Step 2: Generate three alternatives
    with patch(
        "services.itinerary_generator.generate_itineraries",
        side_effect=lambda master_data, save_output=False: build_mock_generated_itineraries(master_data),
    ):
        gen_res = client.post(f"/trips/{trip_id}/generate")
        assert gen_res.status_code == 200

    # Step 3: Save preferences for an unassociated traveller & test association check
    unassoc_res = client.put(
        "/travellers/TRAV-UNASSOC/preferences",
        json={
            "traveller_id": "TRAV-UNASSOC",
            "interests": ["history", "culture"],
            "preferred_pace": "relaxed",
            "activity_level": "low",
        },
    )
    assert unassoc_res.status_code == 200

    # Requesting recommendation for a traveller NOT associated with the trip fails with 400
    not_in_trip_res = client.post(
        f"/trips/{trip_id}/recommendation",
        json={"traveller_id": "TRAV-UNASSOC"},
    )
    assert not_in_trip_res.status_code == 400
    assert "not associated" in not_in_trip_res.json()["detail"]

    # Step 4: Associate traveller TRAV-JAIPUR-1 with the trip and save preferences
    assoc_res = client.post(
        f"/trips/{trip_id}/travellers",
        json={
            "traveller_id": "TRAV-JAIPUR-1",
            "name": "Aarav Sharma",
            "interests": ["trekking", "photography", "outdoor", "food"],
            "preferred_pace": "fast",
            "activity_level": "high",
        },
    )
    assert assoc_res.status_code == 201

    # Duplicate association is prevented (409)
    dup_assoc = client.post(
        f"/trips/{trip_id}/travellers",
        json={"traveller_id": "TRAV-JAIPUR-1"},
    )
    assert dup_assoc.status_code == 409

    # Retrieve preferences
    pref_get = client.get("/travellers/TRAV-JAIPUR-1/preferences")
    assert pref_get.status_code == 200
    assert trip_id in pref_get.json()["trip_ids"]

    # Step 5: Attempt recommendation BEFORE approval -> Blocked (409)
    blocked_rec = client.post(
        f"/trips/{trip_id}/recommendation",
        json={"traveller_id": "TRAV-JAIPUR-1"},
    )
    assert blocked_rec.status_code == 409
    assert blocked_rec.json()["detail"]["status"] == "blocked"

    # Step 6: Approve all three alternatives
    for style in ["relaxed", "balanced", "adventure"]:
        app_res = client.put(f"/trips/{trip_id}/options/{trip_id}_{style}/approve")
        assert app_res.status_code == 200

    # Verify approval notification was triggered for TRAV-JAIPUR-1
    notifs = client.get("/travellers/TRAV-JAIPUR-1/notifications").json()
    assert any(n["title"] == "All Itineraries Approved" for n in notifs)

    # Step 7: Request individual recommendation -> Success!
    rec_res = client.post(
        f"/trips/{trip_id}/recommendation",
        json={"traveller_id": "TRAV-JAIPUR-1"},
    )
    assert rec_res.status_code == 200
    rec_body = rec_res.json()
    assert rec_body["status"] == "success"
    assert rec_body["trip_id"] == trip_id
    assert rec_body["traveller_id"] == "TRAV-JAIPUR-1"
    assert rec_body["recommended_style"] == "adventure"
    assert rec_body["recommended_itinerary_id"] == f"{trip_id}_adventure"
    assert rec_body["recommended_option"]["option_id"] == f"{trip_id}_adventure"
    assert 0 <= rec_body["match_score"] <= 100

    # Add a second traveller with relaxed preferences to verify individual recommendations don't use group averages
    client.put(
        "/travellers/TRAV-JAIPUR-2/preferences",
        json={
            "traveller_id": "TRAV-JAIPUR-2",
            "trip_id": trip_id,
            "interests": ["history", "culture"],
            "preferred_pace": "relaxed",
            "activity_level": "low",
        },
    )
    rec2_res = client.post(
        f"/trips/{trip_id}/recommendation",
        json={"traveller_id": "TRAV-JAIPUR-2"},
    )
    assert rec2_res.status_code == 200
    assert rec2_res.json()["recommended_style"] == "relaxed"


# ==========================================
# 5. OSRM ROUTING FUNCTIONALITY TESTS
# ==========================================

def test_routing_valid_coordinates_mocked(client):
    mock_osrm_payload = {
        "code": "Ok",
        "routes": [
            {
                "distance": 11450.0,
                "duration": 1380.0,
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [75.8513, 26.9855],
                        [75.8400, 26.9500],
                        [75.8237, 26.9258],
                    ],
                },
            }
        ],
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.raise_for_status.return_value = None
    mock_response.json.return_value = mock_osrm_payload

    with patch("services.routing.httpx.get", return_value=mock_response):
        res = client.post(
            "/routing/distance",
            json={
                "origin": {
                    "name": "Amber Fort",
                    "latitude": 26.9855,
                    "longitude": 75.8513,
                },
                "destination": {
                    "name": "City Palace",
                    "latitude": 26.9258,
                    "longitude": 75.8237,
                },
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ok"
        assert data["available"] is True
        assert data["distance_km"] == 11.45
        assert data["duration_minutes"] == 23.0
        assert data["comfort"] is not None


def test_routing_missing_coordinates_returns_unavailable(client):
    res = client.post(
        "/routing/distance",
        json={
            "origin": {"name": "Amber Fort", "latitude": None, "longitude": None},
            "destination": {"name": "City Palace", "latitude": 26.9258, "longitude": 75.8237},
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "unavailable"
    assert data["available"] is False
    assert data["reason"] == "missing_coordinates"
    assert data["distance_km"] is None
    assert data["duration_minutes"] is None


def test_routing_service_failure_handled_gracefully(client):
    with patch(
        "services.routing.httpx.get",
        side_effect=Exception("Connection refused"),
    ):
        res = client.post(
            "/routing/distance",
            json={
                "origin": {"name": "A", "latitude": 26.9855, "longitude": 75.8513},
                "destination": {"name": "B", "latitude": 26.9258, "longitude": 75.8237},
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "unavailable"
        assert data["available"] is False
        assert data["reason"] == "service_unavailable"
        assert data["distance_km"] is None
        assert data["duration_minutes"] is None


def test_routing_schedule_integration_adjusts_flexible_timings():
    days = [
        {
            "day_number": 1,
            "activities": [
                {
                    "activity_id": "A1",
                    "name": "Start Spot",
                    "location": {"name": "L1", "latitude": 26.9855, "longitude": 75.8513},
                    "duration": 60,
                    "is_fixed": True,
                    "start_time": "09:00",
                    "end_time": "10:00",
                },
                {
                    "activity_id": "A2",
                    "name": "Second Spot",
                    "location": {"name": "L2", "latitude": 26.9258, "longitude": 75.8237},
                    "duration": 60,
                    "is_fixed": False,
                    "start_time": "10:05",
                    "end_time": "11:05",
                },
            ],
        }
    ]

    mock_leg = {
        "status": "ok",
        "available": True,
        "reason": None,
        "message": "OK",
        "origin": {},
        "destination": {},
        "distance_meters": 15000.0,
        "distance_km": 15.0,
        "duration_seconds": 1800.0,
        "duration_minutes": 30.0,
        "geometry": [],
        "comfort": None,
    }

    with patch("services.routing.get_route_between_points", return_value=mock_leg):
        # 1. Without adjust_times, detects insufficient_travel_time warning (5 min gap < 30 min travel)
        check_report = integrate_routing_into_schedule(days, adjust_times=False)
        assert check_report["schedule_valid"] is False
        assert check_report["warnings"][0]["type"] == "insufficient_travel_time"

        # 2. With adjust_times=True and buffer_minutes=15, A2 is shifted to 10:45 - 11:45
        adjusted = integrate_routing_into_schedule(
            days,
            buffer_minutes=15,
            adjust_times=True,
        )
        assert adjusted["schedule_valid"] is True
        act2 = adjusted["days"][0]["activities"][1]
        assert act2["start_time"] == "10:45"
        assert act2["end_time"] == "11:45"


def test_multi_stop_routing_and_notifications_endpoints(client):
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    trip_id = create_res.json()["trip_id"]

    # Associate traveller
    client.post(
        f"/trips/{trip_id}/travellers",
        json={"traveller_id": "TRAV-NOTIF-1", "name": "Priya"},
    )

    # Create explicit notification
    notif_res = client.post(
        f"/trips/{trip_id}/notifications",
        json={
            "title": "Departure Reminder",
            "message": "Meet at the hotel lobby at 08:30.",
            "category": "trip_announcement",
            "priority": "important",
            "target_traveller_ids": ["TRAV-NOTIF-1"],
        },
    )
    assert notif_res.status_code == 201
    notif_id = notif_res.json()["notification_id"]

    # Check unread count (1 welcome + 1 explicit = 2)
    unread_res = client.get("/travellers/TRAV-NOTIF-1/notifications/unread-count")
    assert unread_res.status_code == 200
    assert unread_res.json()["unread_count"] == 2

    # Pin, mark read, dismiss
    pin_res = client.patch(
        f"/travellers/TRAV-NOTIF-1/notifications/{notif_id}/pin",
        json={"is_pinned": True},
    )
    assert pin_res.status_code == 200
    assert pin_res.json()["is_pinned"] is True

    read_res = client.patch(
        f"/travellers/TRAV-NOTIF-1/notifications/{notif_id}/read"
    )
    assert read_res.status_code == 200
    assert read_res.json()["is_read"] is True

    dismiss_res = client.patch(
        f"/travellers/TRAV-NOTIF-1/notifications/{notif_id}/dismiss"
    )
    assert dismiss_res.status_code == 200
    assert dismiss_res.json()["is_dismissed"] is True


@pytest.mark.skipif(
    not os.getenv("GROQ_API_KEY") or os.getenv("RUN_LIVE_AI_TESTS") != "1",
    reason="Live Groq integration test runs only when GROQ_API_KEY and RUN_LIVE_AI_TESTS=1 are set.",
)
def test_live_groq_itinerary_generation_integration(client):
    create_res = client.post("/trips", json=JAIPUR_TRIP_PAYLOAD)
    assert create_res.status_code == 201
    trip_id = create_res.json()["trip_id"]

    gen_res = client.post(f"/trips/{trip_id}/generate")
    assert gen_res.status_code == 200
    body = gen_res.json()
    assert body["trip_id"] == trip_id
    assert len(body["options"]) == 3
    assert {o["style"] for o in body["options"]} == {"relaxed", "balanced", "adventure"}


def test_distinct_style_activity_selection_without_explicit_optional_flags():
    """
    When a trip has non-fixed activities that defaulted to is_optional=False,
    Relaxed, Balanced, and Adventure must still produce distinct activity selections
    while preserving all fixed activities.
    """
    from types import SimpleNamespace
    from unittest.mock import MagicMock
    from main import build_master_data_from_trip
    from services.itinerary_generator import generate_trip_options

    trip = SimpleNamespace(
        trip_id="TRIP-DISTINCT-1",
        title="Munnar Sample",
        destination="Munnar",
        start_date=None,
        days=[
            {
                "day_number": 1,
                "activities": [
                    {
                        "activity_id": "M1",
                        "name": "Tea Museum",
                        "description": "Fixed stop",
                        "location": {"name": "Tea Museum, Munnar", "latitude": None, "longitude": None},
                        "duration": 60,
                        "category": "culture",
                        "walking_level": "easy",
                        "is_fixed": True,
                        "is_optional": False,
                        "start_time": "09:30",
                        "end_time": "10:30",
                    },
                    {
                        "activity_id": "M2",
                        "name": "Eravikulam National Park",
                        "description": "Trekking and wildlife",
                        "location": {"name": "Rajamalai, Munnar", "latitude": None, "longitude": None},
                        "duration": 150,
                        "category": "adventure",
                        "walking_level": "strenuous",
                        "is_fixed": False,
                        "is_optional": False,
                        "start_time": "11:00",
                        "end_time": "13:30",
                    },
                ],
            },
            {
                "day_number": 2,
                "activities": [
                    {
                        "activity_id": "M3",
                        "name": "Top Station Viewpoint",
                        "description": "Scenic viewpoint",
                        "location": {"name": "Top Station, Munnar", "latitude": None, "longitude": None},
                        "duration": 90,
                        "category": "nature",
                        "walking_level": "moderate",
                        "is_fixed": False,
                        "is_optional": False,
                        "start_time": "10:00",
                        "end_time": "11:30",
                    },
                ],
            },
        ],
    )

    master_data = build_master_data_from_trip(trip)
    identical_days = [
        {
            "day_number": d["day_number"],
            "activities": [
                {
                    "activity_id": a["activity_id"],
                    "name": a["name"],
                    "description": a.get("description", ""),
                    "location": a["location"],
                    "duration": a["duration_minutes"],
                    "category": a["category"],
                    "is_fixed": a["is_fixed"],
                    "is_optional": a["is_optional"],
                    "walking_level": "moderate",
                    "start_time": a.get("start_time"),
                    "end_time": a.get("end_time"),
                }
                for a in d["activities"]
            ],
        }
        for d in master_data["days"]
    ]
    fake_json = json.dumps({
        "trip_id": "TRIP-DISTINCT-1",
        "options": [
            {"option_id": "TRIP-DISTINCT-1_relaxed", "trip_id": "TRIP-DISTINCT-1", "style": "relaxed", "status": "pending_approval", "summary": "Relaxed", "days": json.loads(json.dumps(identical_days))},
            {"option_id": "TRIP-DISTINCT-1_balanced", "trip_id": "TRIP-DISTINCT-1", "style": "balanced", "status": "pending_approval", "summary": "Balanced", "days": json.loads(json.dumps(identical_days))},
            {"option_id": "TRIP-DISTINCT-1_adventure", "trip_id": "TRIP-DISTINCT-1", "style": "adventure", "status": "pending_approval", "summary": "Adventure", "days": json.loads(json.dumps(identical_days))},
        ],
    })
    mock_resp = MagicMock()
    mock_resp.choices = [MagicMock(message=MagicMock(content=fake_json))]
    mock_client = MagicMock()
    mock_client.chat.completions.create.return_value = mock_resp

    fake_candidates = [
        {"activity_id": "ADD_REL_1", "style_hint": "relaxed", "name": "Blossom Park", "location": {"name": "Blossom Park, Munnar", "latitude": 10.08, "longitude": 77.06}, "duration_minutes": 90, "category": "relaxation", "walking_level": "easy", "is_fixed": False, "is_optional": True},
        {"activity_id": "ADD_BAL_1", "style_hint": "balanced", "name": "Mattupetty Dam", "location": {"name": "Mattupetty Dam, Munnar", "latitude": 10.10, "longitude": 77.12}, "duration_minutes": 75, "category": "sightseeing", "walking_level": "moderate", "is_fixed": False, "is_optional": True},
        {"activity_id": "ADD_ADV_1", "style_hint": "adventure", "name": "Anamudi Peak Trail", "location": {"name": "Anamudi, Munnar", "latitude": 10.17, "longitude": 77.06}, "duration_minutes": 120, "category": "adventure", "walking_level": "strenuous", "is_fixed": False, "is_optional": True},
    ]

    with patch("ai_ml.generate_itinerary.get_groq_client", return_value=mock_client), \
         patch("ai_ml.generate_itinerary.get_weather_context", return_value="Weather unavailable"), \
         patch("services.itinerary_generator._fetch_verified_candidate_additions", return_value=fake_candidates):
        result = generate_trip_options(trip)

    master_data["candidate_additions"] = result.pop("_candidate_additions", [])
    validate_activity_rules(result, master_data)
    ids_by_style = {
        opt["style"]: tuple(a["activity_id"] for d in opt["days"] for a in d["activities"])
        for opt in result["options"]
    }
    assert len(set(ids_by_style.values())) == 3
    for style, ids in ids_by_style.items():
        for orig_id in ("M1", "M2", "M3"):
            assert orig_id in ids, f"Original activity {orig_id} missing from {style}"
    assert "ADD_REL_1" in ids_by_style["relaxed"]
    assert "ADD_BAL_1" in ids_by_style["balanced"]
    assert "ADD_ADV_1" in ids_by_style["adventure"]
