import sys
from datetime import date, timedelta
from pathlib import Path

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
    DivergenceAssignmentRecord,
    DivergenceSubgroupRecord,
    GeneratedOptionRecord,
    NotificationRecipientRecord,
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


def test_offline_pack_auth_and_no_active_trip():
    SessionLocal = _setup_test_db()
    try:
        with SessionLocal() as db:
            db.add(TravellerPreferenceRecord(traveller_id="TRV-NO-TRIP", name="Asha"))
            db.commit()

        client = TestClient(app)

        r_anon = client.get(
            "/travellers/TRV-NO-TRIP/offline-pack",
            headers={"X-User-Role": "anonymous"},
        )
        assert r_anon.status_code == 401

        r_forbidden = client.get(
            "/travellers/TRV-NO-TRIP/offline-pack",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV-OTHER"},
        )
        assert r_forbidden.status_code == 403

        r_empty = client.get(
            "/travellers/TRV-NO-TRIP/offline-pack",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV-NO-TRIP"},
        )
        assert r_empty.status_code == 200
        data = r_empty.json()
        assert data["trip"] is None
        assert data["reunion"] is None
        assert data["itinerary_days"] == []
        assert data["group_leaders"] == []
        assert data["coordinators"] == []
        assert data["signal_coverage"]["available"] is False
    finally:
        app.dependency_overrides.clear()


def test_offline_pack_dynamic_trip_itinerary_contacts_and_hash_updates():
    SessionLocal = _setup_test_db()
    try:
        today = date.today()
        with SessionLocal() as db:
            db.add(
                TripRecord(
                    trip_id="TRIP-OFF-1",
                    title="Wayanad Forest Retreat",
                    destination="Wayanad, Kerala",
                    start_date=today,
                    group_size=4,
                    days=[
                        {
                            "day_number": 1,
                            "title": "Arrival & Caves",
                            "activities": [
                                {
                                    "activity_id": "ACT-1",
                                    "name": "Edakkal Caves",
                                    "start_time": "10:00",
                                    "location": {
                                        "name": "Edakkal",
                                        "latitude": 11.6267,
                                        "longitude": 76.2342,
                                    },
                                }
                            ],
                        }
                    ],
                )
            )
            db.add(TravellerPreferenceRecord(traveller_id="TRV-WYN-1", name="Karthik"))
            db.add(TripTravellerRecord(trip_id="TRIP-OFF-1", traveller_id="TRV-WYN-1"))
            db.add(
                GeneratedOptionRecord(
                    option_id="OPT-WYN-1",
                    trip_id="TRIP-OFF-1",
                    style="balanced",
                    status="approved",
                    summary="Balanced Wayanad retreat",
                    days=[
                        {
                            "day_number": 1,
                            "title": "Approved Wayanad Day 1",
                            "activities": [
                                {
                                    "activity_id": "ACT-APP-1",
                                    "name": "Banasura Sagar Dam",
                                    "start_time": "09:30",
                                    "location": {
                                        "name": "Banasura",
                                        "latitude": 11.6708,
                                        "longitude": 75.9578,
                                    },
                                }
                            ],
                        }
                    ],
                )
            )
            db.add(
                DivergenceSubgroupRecord(
                    subgroup_id="SUB-1",
                    trip_id="TRIP-OFF-1",
                    name="Forest Trekkers",
                    category="adventure",
                    leader_name="Divya Nair",
                    leader_role="Trail Leader",
                    leader_phone="+919876543210",
                )
            )
            db.add(
                DivergenceSubgroupRecord(
                    subgroup_id="SUB-2",
                    trip_id="TRIP-OFF-1",
                    name="Base Camp",
                    category="relaxation",
                    leader_name="Rohan Menon",
                    leader_role="Trip Coordinator",
                    leader_phone=None,
                )
            )
            db.add(
                DivergenceAssignmentRecord(
                    trip_id="TRIP-OFF-1",
                    subgroup_id="SUB-1",
                    traveller_id="TRV-WYN-1",
                )
            )
            db.add(
                NotificationRecord(
                    notification_id="NTF-OFF-1",
                    trip_id="TRIP-OFF-1",
                    title="Meet at Eco Gate",
                    message="Meet at Eco Gate at 17:30",
                    category="divergence_alert",
                    priority="high",
                    created_by="company",
                )
            )
            db.add(
                NotificationRecipientRecord(
                    recipient_id="NRP-OFF-1",
                    notification_id="NTF-OFF-1",
                    traveller_id="TRV-WYN-1",
                    is_dismissed=False,
                )
            )
            db.commit()

        client = TestClient(app)
        headers = {"X-User-Role": "traveller", "X-Traveller-Id": "TRV-WYN-1"}
        res = client.get("/travellers/TRV-WYN-1/offline-pack", headers=headers)
        assert res.status_code == 200
        d = res.json()

        assert d["trip"]["trip_id"] == "TRIP-OFF-1"
        assert d["trip"]["title"] == "Wayanad Forest Retreat"
        assert d["itinerary_days"][0]["title"] == "Approved Wayanad Day 1"
        assert d["itinerary_days"][0]["activities"][0]["name"] == "Banasura Sagar Dam"
        assert d["subgroup"]["name"] == "Forest Trekkers"

        assert len(d["group_leaders"]) == 1
        assert d["group_leaders"][0]["name"] == "Divya Nair"
        assert d["group_leaders"][0]["phone"] == "+919876543210"

        assert len(d["coordinators"]) == 1
        assert d["coordinators"][0]["name"] == "Rohan Menon"
        assert d["coordinators"][0]["phone"] is None

        assert len(d["notifications"]) == 1
        assert d["notifications"][0]["title"] == "Meet at Eco Gate"
        assert d["signal_coverage"]["available"] is False

        hash_before = d["version_hash"]

        # Update leader phone in DB and verify version_hash updates for sync detection
        with SessionLocal() as db:
            sub2 = db.query(DivergenceSubgroupRecord).filter_by(subgroup_id="SUB-2").first()
            sub2.leader_phone = "+919111222333"
            db.commit()

        res2 = client.get("/travellers/TRV-WYN-1/offline-pack", headers=headers)
        assert res2.status_code == 200
        d2 = res2.json()
        assert d2["coordinators"][0]["phone"] == "+919111222333"
        assert d2["version_hash"] != hash_before
    finally:
        app.dependency_overrides.clear()
