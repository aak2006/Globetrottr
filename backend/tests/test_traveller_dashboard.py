import sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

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
    GeneratedOptionRecord,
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


def test_dashboard_user_isolation_and_auth():
    SessionLocal = _setup_test_db()
    try:
        client = TestClient(app)

        # Anonymous role rejected
        r_anon = client.get(
            "/travellers/TRV_A/dashboard",
            headers={"X-User-Role": "anonymous"},
        )
        assert r_anon.status_code == 401

        # Cross-traveller access rejected
        r_forbidden = client.get(
            "/travellers/TRV_A/dashboard",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV_B"},
        )
        assert r_forbidden.status_code == 403

        # Traveller with no trip & no quiz gets clean empty states (never Munnar fallback)
        r_empty = client.get(
            "/travellers/TRV_EMPTY/dashboard",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV_EMPTY"},
        )
        assert r_empty.status_code == 200
        body = r_empty.json()
        assert body["active_trip"] is None
        assert body["regrouping"] is None
        assert body["recommendation"]["has_preferences"] is False
        assert body["recommendation"]["recommended_style"] is None
    finally:
        app.dependency_overrides.clear()


def test_dashboard_active_trip_regrouping_and_recommendation():
    SessionLocal = _setup_test_db()
    try:
        db = SessionLocal()
        tz = ZoneInfo("Asia/Kolkata")
        now_local = datetime.now(tz)
        today = now_local.date()
        future_dt = now_local + timedelta(hours=1)
        later_dt = now_local + timedelta(hours=2)
        # Keep within today if near midnight; otherwise test upcoming
        if future_dt.date() != today:
            future_dt = datetime.combine(today, datetime.max.time().replace(microsecond=0), tzinfo=tz) - timedelta(minutes=10)
            later_dt = future_dt + timedelta(minutes=5)

        start_dt = today - timedelta(days=1)  # Day 2 of 3

        trip_jaipur = TripRecord(
            trip_id="TRIP-JAIPUR-1",
            title="Royal Jaipur Expedition",
            destination="Jaipur, Rajasthan",
            start_date=start_dt,
            group_size=10,
            days=[
                {"day_number": 1, "activities": []},
                {
                    "day_number": 2,
                    "activities": [
                        {
                            "activity_id": "ACT_1",
                            "name": "Hawa Mahal Checkpoint",
                            "description": "Group reunion checkpoint",
                            "is_fixed": True,
                            "start_time": future_dt.strftime("%H:%M"),
                            "end_time": (future_dt + timedelta(minutes=30)).strftime("%H:%M"),
                            "location": {"name": "Hawa Mahal Courtyard"},
                        },
                        {
                            "activity_id": "ACT_2",
                            "name": "City Palace Tour",
                            "description": "Guided palace visit",
                            "is_fixed": False,
                            "start_time": later_dt.strftime("%H:%M"),
                            "location": {"name": "City Palace Gate"},
                        },
                    ],
                },
                {"day_number": 3, "activities": []},
            ],
        )
        db.add(trip_jaipur)

        for style, act_level in [("relaxed", "easy"), ("balanced", "moderate"), ("adventure", "strenuous")]:
            db.add(
                GeneratedOptionRecord(
                    option_id=f"TRIP-JAIPUR-1_{style}",
                    trip_id="TRIP-JAIPUR-1",
                    style=style,
                    status="approved",
                    summary=f"{style} Jaipur",
                    days=trip_jaipur.days,
                )
            )

        traveller_a = TravellerPreferenceRecord(
            traveller_id="TRV_A",
            name="Aarav Sharma",
            email="aarav@example.com",
            interests=["adventure", "trekking"],
            preferred_pace="fast",
            activity_level="high",
            walking_preference="high",
            rest_preference="very_little",
        )
        db.add(traveller_a)
        db.add(TripTravellerRecord(trip_id="TRIP-JAIPUR-1", traveller_id="TRV_A"))
        db.commit()
        db.close()

        client = TestClient(app)
        resp = client.get(
            "/travellers/TRV_A/dashboard",
            headers={"X-User-Role": "traveller", "X-Traveller-Id": "TRV_A"},
        )
        assert resp.status_code == 200
        data = resp.json()

        assert data["traveller"]["name"] == "Aarav Sharma"
        assert data["active_trip"]["trip_id"] == "TRIP-JAIPUR-1"
        assert data["active_trip"]["title"] == "Royal Jaipur Expedition"
        assert data["active_trip"]["destination"] == "Jaipur, Rajasthan"
        assert data["active_trip"]["status"] == "active"
        assert data["active_trip"]["current_day"] == 2
        assert data["active_trip"]["total_days"] == 3

        assert data["regrouping"] is not None
        assert data["regrouping"]["meeting_point"] == "Hawa Mahal Courtyard"
        assert data["regrouping"]["next_activity"] == "City Palace Tour"
        assert data["regrouping"]["status"] in {"upcoming", "in_progress"}

        assert data["recommendation"]["has_preferences"] is True
        assert data["recommendation"]["recommended_style"] == "adventure"
    finally:
        app.dependency_overrides.clear()


def test_dashboard_upcoming_completed_and_cancelled_regrouping():
    SessionLocal = _setup_test_db()
    try:
        db = SessionLocal()
        tz = ZoneInfo("Asia/Kolkata")
        today = datetime.now(tz).date()

        upcoming_trip = TripRecord(
            trip_id="TRIP-UP",
            title="Goa Upcoming",
            destination="Goa",
            start_date=today + timedelta(days=5),
            days=[{"day_number": 1, "activities": []}],
        )
        completed_trip = TripRecord(
            trip_id="TRIP-DONE",
            title="Coorg Completed",
            destination="Coorg",
            start_date=today - timedelta(days=5),
            days=[{"day_number": 1, "activities": []}, {"day_number": 2, "activities": []}],
        )
        db.add_all([upcoming_trip, completed_trip])
        db.add(TravellerPreferenceRecord(traveller_id="TRV_UP", name="Up User"))
        db.add(TravellerPreferenceRecord(traveller_id="TRV_DONE", name="Done User"))
        db.add(TripTravellerRecord(trip_id="TRIP-UP", traveller_id="TRV_UP"))
        db.add(TripTravellerRecord(trip_id="TRIP-DONE", traveller_id="TRV_DONE"))
        db.commit()
        db.close()

        client = TestClient(app)

        r_up = client.get("/travellers/TRV_UP/dashboard").json()
        assert r_up["active_trip"]["status"] == "upcoming"
        assert r_up["active_trip"]["current_day"] is None
        assert r_up["regrouping"] is None

        r_done = client.get("/travellers/TRV_DONE/dashboard").json()
        assert r_done["active_trip"]["status"] == "completed"
        assert r_done["active_trip"]["current_day"] is None
        assert r_done["regrouping"] is None
    finally:
        app.dependency_overrides.clear()
