import sys
from datetime import date, timedelta
from pathlib import Path
from typing import List, Optional, Tuple

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database import Base, get_db  # noqa: E402
from main import app  # noqa: E402
from models.db_models import (  # noqa: E402
    NotificationRecord,
    TravellerPreferenceRecord,
    TripRecord,
    TripTravellerRecord,
)


def _setup_test_db():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestingSessionLocal


def _seed_trip(
    db,
    trip_id: str,
    title: str = "Coorg Coffee Escape",
    destination: str = "Coorg, Karnataka",
    travellers: Optional[List[Tuple[str, str]]] = None,
):
    today = date.today()
    trip = TripRecord(
        trip_id=trip_id,
        title=title,
        destination=destination,
        start_date=today,
        group_size=len(travellers or []),
        days=[
            {
                "day_number": 1,
                "title": "Arrival & Estate Walk",
                "activities": [
                    {
                        "activity_id": f"{trip_id}-ACT-1",
                        "name": "Coffee Estate Walk",
                        "time": "10:00",
                        "location": destination,
                    }
                ],
            }
        ],
    )
    db.add(trip)
    db.flush()

    for trv_id, trv_name in (travellers or []):
        pref = db.query(TravellerPreferenceRecord).filter_by(traveller_id=trv_id).first()
        if not pref:
            db.add(
                TravellerPreferenceRecord(
                    traveller_id=trv_id,
                    name=trv_name,
                )
            )
            db.flush()
        db.add(
            TripTravellerRecord(
                trip_id=trip_id,
                traveller_id=trv_id,
            )
        )
    db.commit()


def test_divergence_auth_and_not_found():
    SessionLocal = _setup_test_db()
    try:
        with SessionLocal() as db:
            _seed_trip(db, "TRIP-AUTH-1")

        client = TestClient(app)

        # Traveller role must be rejected with 403
        r_traveller = client.get(
            "/trips/TRIP-AUTH-1/divergence",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV-1"},
        )
        assert r_traveller.status_code == 403

        # Unknown trip returns 404 for company
        r_missing = client.get(
            "/trips/TRIP-DOES-NOT-EXIST/divergence",
            headers={"X-User-Role": "company"},
        )
        assert r_missing.status_code == 404

        # Valid company access succeeds
        r_ok = client.get(
            "/trips/TRIP-AUTH-1/divergence",
            headers={"X-User-Role": "company"},
        )
        assert r_ok.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_divergence_empty_state_no_subgroups_or_reunion():
    SessionLocal = _setup_test_db()
    try:
        with SessionLocal() as db:
            _seed_trip(
                db,
                "TRIP-EMPTY-1",
                title="Hampi Heritage",
                destination="Hampi, Karnataka",
                travellers=[("TRV-1", "Asha"), ("TRV-2", "Rohan")],
            )

        client = TestClient(app)
        res = client.get(
            "/trips/TRIP-EMPTY-1/divergence",
            headers={"X-User-Role": "company"},
        )
        assert res.status_code == 200
        data = res.json()

        assert data["trip"]["trip_id"] == "TRIP-EMPTY-1"
        assert data["trip"]["title"] == "Hampi Heritage"
        assert data["trip"]["destination"] == "Hampi, Karnataka"
        assert data["subgroups"] == []
        assert data["trip"]["reunion"] is None
        assert data["reunion_progress"] == {
            "reunited_count": 0,
            "total_subgroups": 0,
            "percentage": 0,
        }
        assert len(data["travellers"]) == 2
        assert all(t["subgroup_id"] == "" for t in data["travellers"])
    finally:
        app.dependency_overrides.clear()


def test_divergence_crud_reassign_progress_broadcast_and_reset():
    SessionLocal = _setup_test_db()
    try:
        with SessionLocal() as db:
            _seed_trip(
                db,
                "TRIP-OPS-1",
                travellers=[("TRV-10", "Ananya"), ("TRV-11", "Vikram")],
            )

        client = TestClient(app)
        headers = {"X-User-Role": "company"}

        # Create 2 subgroups
        r1 = client.post(
            "/trips/TRIP-OPS-1/divergence/subgroups",
            headers=headers,
            json={
                "name": "Trail Blazers",
                "category": "adventure",
                "leader_name": "Kabir",
                "activity_name": "Ridge Trek",
                "location_name": "Mandalpatti",
            },
        )
        assert r1.status_code == 201
        sg1 = next(s for s in r1.json()["subgroups"] if s["name"] == "Trail Blazers")

        r2 = client.post(
            "/trips/TRIP-OPS-1/divergence/subgroups",
            headers=headers,
            json={
                "name": "Leisure Group",
                "category": "relaxation",
                "activity_name": "Spa & Estate",
                "location_name": "Madikeri",
            },
        )
        assert r2.status_code == 201
        sg2 = next(s for s in r2.json()["subgroups"] if s["name"] == "Leisure Group")
        assert sg2["has_leader"] is False
        assert sg2["leader"]["name"] == "Coordinator not assigned"

        # Assign TRV-10 to sg1, then reassign TRV-10 to sg2 (mutual exclusivity)
        r_assign = client.patch(
            "/trips/TRIP-OPS-1/divergence/travellers/TRV-10/reassign",
            headers=headers,
            json={"target_subgroup_id": sg1["subgroup_id"]},
        )
        assert r_assign.status_code == 200
        sg1_after = next(s for s in r_assign.json()["subgroups"] if s["subgroup_id"] == sg1["subgroup_id"])
        assert "TRV-10" in sg1_after["traveller_ids"]

        r_reassign = client.patch(
            "/trips/TRIP-OPS-1/divergence/travellers/TRV-10/reassign",
            headers=headers,
            json={"target_subgroup_id": sg2["subgroup_id"]},
        )
        assert r_reassign.status_code == 200
        data_reassign = r_reassign.json()
        sg1_re = next(s for s in data_reassign["subgroups"] if s["subgroup_id"] == sg1["subgroup_id"])
        sg2_re = next(s for s in data_reassign["subgroups"] if s["subgroup_id"] == sg2["subgroup_id"])
        assert "TRV-10" not in sg1_re["traveller_ids"]
        assert "TRV-10" in sg2_re["traveller_ids"]

        # Status transitions & progress percentage: 0% -> 50% -> 100%
        assert data_reassign["reunion_progress"]["percentage"] == 0

        r_ret = client.patch(
            f"/trips/TRIP-OPS-1/divergence/subgroups/{sg1['subgroup_id']}/status",
            headers=headers,
            json={"status": "Returning"},
        )
        assert r_ret.status_code == 200
        assert r_ret.json()["reunion_progress"]["percentage"] == 0

        r_reunited_1 = client.patch(
            f"/trips/TRIP-OPS-1/divergence/subgroups/{sg1['subgroup_id']}/status",
            headers=headers,
            json={"status": "Reunited"},
        )
        assert r_reunited_1.status_code == 200
        assert r_reunited_1.json()["reunion_progress"] == {
            "reunited_count": 1,
            "total_subgroups": 2,
            "percentage": 50,
        }

        r_delayed = client.patch(
            f"/trips/TRIP-OPS-1/divergence/subgroups/{sg2['subgroup_id']}/status",
            headers=headers,
            json={"status": "Delayed", "note": "Traffic near town"},
        )
        assert r_delayed.status_code == 200
        assert r_delayed.json()["reunion_progress"]["percentage"] == 50

        r_reunited_2 = client.patch(
            f"/trips/TRIP-OPS-1/divergence/subgroups/{sg2['subgroup_id']}/status",
            headers=headers,
            json={"status": "Reunited"},
        )
        assert r_reunited_2.status_code == 200
        assert r_reunited_2.json()["reunion_progress"] == {
            "reunited_count": 2,
            "total_subgroups": 2,
            "percentage": 100,
        }

        # Verify persistence via fresh GET
        r_get = client.get("/trips/TRIP-OPS-1/divergence", headers=headers)
        assert r_get.status_code == 200
        assert r_get.json()["reunion_progress"]["percentage"] == 100

        # Broadcast alert persists in notifications table
        r_broadcast = client.post(
            "/trips/TRIP-OPS-1/divergence/broadcast",
            headers=headers,
            json={
                "title": "Regroup at Lobby",
                "message": "Meet at main lobby in 15 mins",
                "priority": "high",
            },
        )
        assert r_broadcast.status_code == 200
        with SessionLocal() as db:
            notifs = (
                db.query(NotificationRecord)
                .filter_by(trip_id="TRIP-OPS-1", category="divergence_alert")
                .all()
            )
            assert any(n.title == "Regroup at Lobby" for n in notifs)

        # Reset sets live statuses back to Diverged without deleting subgroups or assignments
        r_reset = client.post("/trips/TRIP-OPS-1/divergence/reset", headers=headers)
        assert r_reset.status_code == 200
        reset_data = r_reset.json()
        assert len(reset_data["subgroups"]) == 2
        assert all(s["status"] == "Diverged" for s in reset_data["subgroups"])
        assert reset_data["reunion_progress"]["percentage"] == 0
        sg2_after_reset = next(s for s in reset_data["subgroups"] if s["subgroup_id"] == sg2["subgroup_id"])
        assert "TRV-10" in sg2_after_reset["traveller_ids"]
    finally:
        app.dependency_overrides.clear()


def test_divergence_cross_trip_isolation():
    SessionLocal = _setup_test_db()
    try:
        with SessionLocal() as db:
            _seed_trip(
                db,
                "TRIP-1",
                title="Trip One",
                destination="Goa",
                travellers=[("TRV-A", "Alice")],
            )
            _seed_trip(
                db,
                "TRIP-2",
                title="Trip Two",
                destination="Manali",
                travellers=[("TRV-B", "Bob")],
            )

        client = TestClient(app)
        headers = {"X-User-Role": "company"}

        client.post(
            "/trips/TRIP-1/divergence/subgroups",
            headers=headers,
            json={"name": "Goa Beach Crew", "category": "relaxation"},
        )
        client.post(
            "/trips/TRIP-2/divergence/subgroups",
            headers=headers,
            json={"name": "Manali Trekkers", "category": "adventure"},
        )

        d1 = client.get("/trips/TRIP-1/divergence", headers=headers).json()
        d2 = client.get("/trips/TRIP-2/divergence", headers=headers).json()

        assert [s["name"] for s in d1["subgroups"]] == ["Goa Beach Crew"]
        assert [t["traveller_id"] for t in d1["travellers"]] == ["TRV-A"]

        assert [s["name"] for s in d2["subgroups"]] == ["Manali Trekkers"]
        assert [t["traveller_id"] for t in d2["travellers"]] == ["TRV-B"]
    finally:
        app.dependency_overrides.clear()
