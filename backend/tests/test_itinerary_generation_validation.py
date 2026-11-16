import json
import sys
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = BACKEND_DIR.parent
for p in (str(PROJECT_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import ai_ml.generate_itinerary as gen_mod  # noqa: E402
from database import Base, get_db  # noqa: E402
from main import app  # noqa: E402
from models.db_models import TripRecord  # noqa: E402


def _sample_master():
    return {
        "trip_id": "TRIP-GEN-VAL-1",
        "destination": "Munnar, Kerala",
        "duration_days": 2,
        "rules": {"preserve_all_master_activities": True},
        "days": [
            {
                "day_number": 1,
                "activities": [
                    {
                        "activity_id": "ACT_1",
                        "name": "Tea Museum",
                        "description": "Guided tea history tour",
                        "location": {"name": "Tea Museum", "latitude": 10.089, "longitude": 77.059},
                        "duration_minutes": 90,
                        "category": "sightseeing",
                        "intensity": "low",
                        "is_fixed": False,
                        "is_optional": False,
                        "start_time": "09:00",
                        "end_time": "10:30",
                    }
                ],
            },
            {
                "day_number": 2,
                "activities": [
                    {
                        "activity_id": "ACT_2",
                        "name": "Top Station",
                        "description": "Scenic ridge viewpoint",
                        "location": {"name": "Top Station", "latitude": 10.125, "longitude": 77.245},
                        "duration_minutes": 120,
                        "category": "sightseeing",
                        "intensity": "medium",
                        "is_fixed": False,
                        "is_optional": True,
                        "start_time": "09:30",
                        "end_time": "11:30",
                    }
                ],
            },
        ],
        "candidate_additions": [
            {
                "activity_id": "CAND_REL_1",
                "style_hint": "relaxed",
                "name": "Blossom Park",
                "description": "Quiet park walk",
                "location": {"name": "Blossom Park", "latitude": 10.08, "longitude": 77.06},
                "duration_minutes": 60,
                "category": "relaxation",
                "intensity": "low",
            },
            {
                "activity_id": "CAND_BAL_1",
                "style_hint": "balanced",
                "name": "Mattupetty Dam",
                "description": "Dam & lake",
                "location": {"name": "Mattupetty", "latitude": 10.10, "longitude": 77.12},
                "duration_minutes": 75,
                "category": "sightseeing",
                "intensity": "medium",
            },
            {
                "activity_id": "CAND_ADV_1",
                "style_hint": "adventure",
                "name": "Anamudi Peak Trail",
                "description": "High-altitude trek",
                "location": {"name": "Anamudi", "latitude": 10.17, "longitude": 77.06},
                "duration_minutes": 120,
                "category": "adventure",
                "intensity": "high",
            },
        ],
    }


def _mock_groq_response_payload(omit_required_fields_on_adventure_day2: bool = True):
    def make_opt(style, extra_cand_id, omit_fields=False):
        day2_acts = [
            {
                "activity_id": "ACT_2",
                "name": "Top Station",
                "description": "",
                "duration": 120,
                "category": "sightseeing",
                "is_fixed": False,
                "is_optional": False,
                "walking_level": "moderate",
                "start_time": "09:30",
                "end_time": "11:30",
            }
        ]
        cand_act = {
            "activity_id": extra_cand_id,
            "name": "Added Stop",
            "description": "",
            "duration": 90,
            "category": "adventure" if style == "adventure" else "sightseeing",
            "is_optional": True,
        }
        if not omit_fields:
            cand_act.update({
                "is_fixed": False,
                "walking_level": "strenuous" if style == "adventure" else "easy",
                "start_time": "13:00",
                "end_time": "14:30",
            })
        day2_acts.append(cand_act)
        return {
            "option_id": f"TRIP-GEN-VAL-1_{style}",
            "trip_id": "TRIP-GEN-VAL-1",
            "style": style,
            "status": "pending_approval",
            "summary": f"{style.title()} itinerary",
            "days": [
                {
                    "day_number": 1,
                    "activities": [
                        {
                            "activity_id": "ACT_1",
                            "name": "Tea Museum",
                            "description": "",
                            "duration": 90,
                            "category": "sightseeing",
                            "is_fixed": False,
                            "is_optional": False,
                            "walking_level": "low",  # non-enum synonym -> must normalize to 'easy'
                            "start_time": "9:00 AM",  # 12h format -> must normalize to '09:00'
                            "end_time": "10:30",
                        }
                    ],
                },
                {"day_number": 2, "activities": day2_acts},
            ],
        }

    return {
        "trip_id": "TRIP-GEN-VAL-1",
        "options": [
            make_opt("relaxed", "CAND_REL_1", omit_fields=False),
            make_opt("balanced", "CAND_BAL_1", omit_fields=False),
            make_opt("adventure", "CAND_ADV_1", omit_fields=omit_required_fields_on_adventure_day2),
        ],
    }


def test_hydrates_missing_activity_fields_across_all_options(monkeypatch):
    payload = _mock_groq_response_payload(omit_required_fields_on_adventure_day2=True)

    class FakeCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))]
            )

    fake_client = SimpleNamespace(chat=SimpleNamespace(completions=FakeCompletions()))
    monkeypatch.setattr(gen_mod, "get_groq_client", lambda: fake_client)

    out = gen_mod.generate_itineraries(
        master_data=_sample_master(),
        weather_context="Weather unavailable.",
        save_output=False,
    )

    assert len(out["options"]) == 3
    # Verify options[2].days[1].activities[1] (the exact path from the bug report) is complete & valid
    adv_cand = out["options"][2]["days"][1]["activities"][1]
    assert adv_cand["activity_id"] == "CAND_ADV_1"
    assert adv_cand["is_fixed"] is False
    assert adv_cand["walking_level"] == "strenuous"
    assert "start_time" in adv_cand and "end_time" in adv_cand

    # Verify synonym & 12h normalization on day 1
    act1 = out["options"][0]["days"][0]["activities"][0]
    assert act1["walking_level"] == "easy"
    assert act1["start_time"] == "09:00"


def test_invalid_json_retries_once_and_fails_cleanly_if_still_invalid(monkeypatch):
    payload = _mock_groq_response_payload(omit_required_fields_on_adventure_day2=False)
    calls = {"count": 0}

    class RetrySuccessCompletions:
        def create(self, **kwargs):
            calls["count"] += 1
            content = "{bad json" if calls["count"] == 1 else json.dumps(payload)
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])

    monkeypatch.setattr(
        gen_mod,
        "get_groq_client",
        lambda: SimpleNamespace(chat=SimpleNamespace(completions=RetrySuccessCompletions())),
    )
    out = gen_mod.generate_itineraries(
        master_data=_sample_master(),
        weather_context="Weather unavailable.",
        save_output=False,
    )
    assert calls["count"] == 2
    assert len(out["options"]) == 3

    class AlwaysInvalidCompletions:
        def create(self, **kwargs):
            return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="{truncated"))])

    monkeypatch.setattr(
        gen_mod,
        "get_groq_client",
        lambda: SimpleNamespace(chat=SimpleNamespace(completions=AlwaysInvalidCompletions())),
    )
    with pytest.raises(ValueError, match="Groq returned invalid JSON"):
        gen_mod.generate_itineraries(
            master_data=_sample_master(),
            weather_context="Weather unavailable.",
            save_output=False,
        )


def test_regenerate_endpoint_persists_and_retrieves_options(monkeypatch):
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
    payload = _mock_groq_response_payload(omit_required_fields_on_adventure_day2=True)

    try:
        with TestingSessionLocal() as db:
            master = _sample_master()
            db.add(
                TripRecord(
                    trip_id=master["trip_id"],
                    title="Munnar Validation Trip",
                    destination=master["destination"],
                    start_date=date.today(),
                    group_size=4,
                    days=master["days"],
                )
            )
            db.commit()

        monkeypatch.setattr(
            gen_mod,
            "get_groq_client",
            lambda: SimpleNamespace(
                chat=SimpleNamespace(
                    completions=SimpleNamespace(
                        create=lambda **kwargs: SimpleNamespace(
                            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))]
                        )
                    )
                )
            ),
        )
        # Keep candidate lookup deterministic without network Places call
        import services.itinerary_generator as ig_mod
        monkeypatch.setattr(
            ig_mod,
            "_fetch_verified_candidate_additions",
            lambda *args, **kwargs: _sample_master()["candidate_additions"],
        )

        client = TestClient(app)
        r_regen = client.post(
            "/trips/TRIP-GEN-VAL-1/regenerate",
            headers={"X-User-Role": "company"},
        )
        assert r_regen.status_code == 200
        regen_data = r_regen.json()
        assert len(regen_data["options"]) == 3

        r_get = client.get(
            "/trips/TRIP-GEN-VAL-1/options",
            headers={"X-User-Role": "company"},
        )
        assert r_get.status_code == 200
        get_data = r_get.json()
        assert {o["style"] for o in get_data} == {"relaxed", "balanced", "adventure"}
    finally:
        app.dependency_overrides.clear()
