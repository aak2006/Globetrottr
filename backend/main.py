import os
import sys
from uuid import uuid4
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List, Dict, Optional, Tuple

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, Depends, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

load_dotenv(PROJECT_ROOT / ".env")
load_dotenv(BACKEND_DIR / ".env")

from database import Base, SessionLocal, engine, get_db

from models.trip import TripCreate, TripUpdate
from models.option import OptionUpdate
from models.preferences import (
    TravellerPreferences,
    TravellerCreate,
    TripTravellerAssociate,
)
from models.recommendation import GeneratedData
from models.notification import NotificationCreate
from models.routing import (
    RoutePairRequest,
    MultiStopRouteRequest,
    ScheduleIntegrationRequest,
    RouteComfortRequest,
    ConfirmPlaceCoordinatesRequest,
)

from models.db_models import (
    TripRecord,
    GeneratedOptionRecord,
    TravellerPreferenceRecord,
    TripTravellerRecord,
    NotificationRecord,
    NotificationRecipientRecord,
)

from services.recommendation import recommend_for_group
from services.itinerary_generator import generate_trip_options
from services.itinerary_parser import ItineraryParseError, parse_itinerary_document
from services.routing import (
    get_route_between_points,
    get_multi_stop_route,
    integrate_routing_into_schedule,
)
from services.activity_metadata import (
    get_activity_metadata_list,
    get_activity_metadata_by_id,
)
from services.places import (
    search_places,
    reverse_geocode_coordinates,
    enrich_activity_with_place,
    PlacesProviderError,
)
from services.route_comfort import (
    analyze_route_comfort,
    analyze_remaining_route_comfort,
    RouteComfortError,
)
from services.traveller_dashboard import build_traveller_dashboard, build_traveller_offline_pack
from services.divergence_service import (
    DivergenceServiceError,
    broadcast_divergence_alert,
    create_divergence_subgroup,
    get_company_divergence_dashboard,
    reassign_traveller_subgroup,
    reset_divergence_statuses,
    update_subgroup_status,
)
from ai_ml.recommendation.approval_gate import get_customer_recommendation
from ai_ml.recommendation.recommender import recommend_group_itinerary
from ai_ml.generate_itinerary import validate_activity_rules


app = FastAPI(
    title="Globetrottr API",
    description="Backend API for Globetrottr group travel planning, AI itinerary generation, approval workflow, personalised recommendations, notifications and OSRM routing.",
    version="1.0.0",
)

# ==========================================
# CORS CONFIGURATION
# ==========================================

DEFAULT_CORS_ORIGINS = (
    "http://localhost:5173,"
    "http://127.0.0.1:5173,"
    "http://localhost:3000,"
    "http://127.0.0.1:3000"
)

raw_origins = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
allowed_origins = [
    origin.strip()
    for origin in raw_origins.split(",")
    if origin.strip() and origin.strip() != "*"
]

if not allowed_origins:
    allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


# ==========================================
# REQUEST MODELS
# ==========================================

class GroupRecommendationInput(BaseModel):
    individual_scores: Optional[List[Dict[str, float]]] = None
    traveller_ids: Optional[List[str]] = None


class IndividualRecommendationInput(BaseModel):
    traveller_id: str


class NotificationPinUpdate(BaseModel):
    is_pinned: bool


# ==========================================
# NORMALIZATION & VALIDATION HELPERS
# ==========================================

def normalize_pace(value: Optional[str]) -> str:
    mapping = {
        "slow": "relaxed",
        "relaxed": "relaxed",
        "moderate": "moderate",
        "balanced": "moderate",
        "fast": "fast",
        "adventure": "fast",
    }
    return mapping.get((value or "moderate").lower(), "moderate")


def normalize_activity_level(value: Optional[str]) -> str:
    mapping = {
        "low": "low",
        "moderate": "medium",
        "medium": "medium",
        "high": "high",
    }
    return mapping.get((value or "medium").lower(), "medium")


def serialize_option(option: GeneratedOptionRecord) -> dict:
    return {
        "option_id": option.option_id,
        "trip_id": option.trip_id,
        "style": option.style,
        "status": option.status,
        "summary": option.summary,
        "days": option.days,
    }


def serialize_preferences(record: TravellerPreferenceRecord, db: Session) -> dict:
    associations = (
        db.query(TripTravellerRecord)
        .filter_by(traveller_id=record.traveller_id)
        .all()
    )
    trip_ids = [assoc.trip_id for assoc in associations]
    return {
        "traveller_id": record.traveller_id,
        "name": record.name,
        "email": record.email,
        "interests": record.interests or [],
        "preferred_pace": normalize_pace(record.preferred_pace),
        "activity_level": normalize_activity_level(record.activity_level),
        "budget": record.budget,
        "walking_preference": record.walking_preference,
        "rest_preference": record.rest_preference,
        "motion_sickness_sensitivity": record.motion_sickness_sensitivity,
        "trip_ids": trip_ids,
    }


def build_master_data_from_trip(trip: TripRecord) -> dict:
    walking_to_intensity = {
        "easy": "low",
        "moderate": "medium",
        "strenuous": "high",
    }
    master_days = []
    for day in trip.days:
        activities = []
        for activity in day.get("activities", []):
            act_copy = dict(activity)
            is_fixed = bool(act_copy.get("is_fixed", False))
            is_optional = False if is_fixed else bool(act_copy.get("is_optional", False))
            act_copy["is_fixed"] = is_fixed
            act_copy["is_optional"] = is_optional
            act_copy["intensity"] = act_copy.get("intensity") or walking_to_intensity.get(
                act_copy.get("walking_level", "moderate"),
                "medium",
            )
            raw_dur = act_copy.get("duration_minutes", act_copy.get("duration"))
            act_copy["duration_minutes"] = (
                raw_dur if isinstance(raw_dur, int) and raw_dur > 0 else 60
            )
            loc = act_copy.get("location") or {}
            act_copy["location"] = {
                "name": (loc.get("name") or "").strip() or trip.destination,
                "latitude": loc.get("latitude"),
                "longitude": loc.get("longitude"),
            }
            act_copy["interest_tags"] = act_copy.get("interest_tags", [])
            activities.append(act_copy)

        master_days.append({
            "day_number": day["day_number"],
            "activities": activities,
        })

    return {
        "trip_id": trip.trip_id,
        "days": master_days,
    }


def validate_trip_days_structure(days_data: List[dict]):
    seen_days = set()
    seen_activities = set()

    for day in days_data:
        day_num = day.get("day_number")
        if day_num in seen_days:
            raise HTTPException(
                status_code=400,
                detail=f"Duplicate day_number {day_num} in trip days.",
            )
        seen_days.add(day_num)

        scheduled_slots = []
        for act in day.get("activities", []):
            act_id = act.get("activity_id")
            if act_id in seen_activities:
                raise HTTPException(
                    status_code=400,
                    detail=f"Duplicate activity_id '{act_id}' in trip.",
                )
            seen_activities.add(act_id)

            start_str = act.get("start_time")
            end_str = act.get("end_time")
            start_dt = None
            end_dt = None
            if start_str is not None:
                try:
                    start_dt = datetime.strptime(start_str, "%H:%M")
                except ValueError:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Invalid HH:MM start_time format for activity '{act_id}'.",
                    )
            if end_str is not None:
                try:
                    end_dt = datetime.strptime(end_str, "%H:%M")
                except ValueError:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Invalid HH:MM end_time format for activity '{act_id}'.",
                    )
            if start_dt is not None and end_dt is not None:
                if end_dt <= start_dt:
                    raise HTTPException(
                        status_code=400,
                        detail=f"End time must be after start time for activity '{act_id}'.",
                    )
                scheduled_slots.append((start_dt, end_dt, act_id))

        scheduled_slots.sort(key=lambda item: item[0])
        for i in range(1, len(scheduled_slots)):
            if scheduled_slots[i][0] < scheduled_slots[i - 1][1]:
                raise HTTPException(
                    status_code=400,
                    detail=f"Overlapping activity schedule on day {day_num}.",
                )


def validate_single_option_against_master(
    option_style: str,
    option_days: List[dict],
    master_trip: TripRecord,
):
    """
    Validate an edited itinerary option against master trip constraints:
    - No invented activities
    - Original activity-day constraints preserved
    - Fixed (is_fixed=True) and mandatory (is_optional=False) activities preserved
    - No overlapping activity schedules
    """
    validate_trip_days_structure(option_days)
    master_data = build_master_data_from_trip(master_trip)

    master_activities = {}
    fixed_activities = []
    mandatory_activities = []

    for day in master_data["days"]:
        day_number = day["day_number"]
        for activity in day["activities"]:
            act_id = activity["activity_id"]
            master_activities[act_id] = {
                "day_number": day_number,
                "activity": activity,
            }
            if activity.get("is_fixed") is True:
                fixed_activities.append((day_number, activity))
            elif activity.get("is_optional") is False:
                mandatory_activities.append((day_number, activity))

    generated_by_day_and_id = {}
    for day in option_days:
        day_num = day["day_number"]
        for act in day.get("activities", []):
            act_id = act["activity_id"]
            if act_id not in master_activities:
                raise HTTPException(
                    status_code=400,
                    detail=f"Unknown activity '{act_id}' is not in the master itinerary.",
                )
            orig_day = master_activities[act_id]["day_number"]
            if day_num != orig_day:
                raise HTTPException(
                    status_code=400,
                    detail=f"Activity '{act_id}' cannot be moved from day {orig_day} to day {day_num}.",
                )
            generated_by_day_and_id[(day_num, act_id)] = act

    for orig_day, fixed_act in fixed_activities:
        act_id = fixed_act["activity_id"]
        gen_act = generated_by_day_and_id.get((orig_day, act_id))
        if gen_act is None:
            raise HTTPException(
                status_code=400,
                detail=f"Fixed activity '{act_id}' cannot be removed from the {option_style} itinerary.",
            )
        if not gen_act.get("is_fixed", False):
            raise HTTPException(
                status_code=400,
                detail=f"Fixed activity '{act_id}' must remain marked is_fixed=true.",
            )
        for time_field in ["start_time", "end_time"]:
            if fixed_act.get(time_field) is not None and gen_act.get(time_field) != fixed_act.get(time_field):
                raise HTTPException(
                    status_code=400,
                    detail=f"Fixed activity '{act_id}' timing ({time_field}) cannot be modified.",
                )

    for orig_day, mand_act in mandatory_activities:
        act_id = mand_act["activity_id"]
        gen_act = generated_by_day_and_id.get((orig_day, act_id))
        if gen_act is None:
            raise HTTPException(
                status_code=400,
                detail=f"Mandatory activity '{act_id}' (is_optional=false) cannot be removed from the {option_style} itinerary.",
            )


def _get_trip_and_option(
    db: Session,
    trip_id: str,
    option_id: str,
) -> tuple[TripRecord, GeneratedOptionRecord]:
    clean_trip_id = trip_id.strip()
    clean_option_id = option_id.strip()

    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    option = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id, option_id=clean_option_id)
        .first()
    )

    if not option and clean_option_id.lower() in {"relaxed", "balanced", "adventure"}:
        canonical_option_id = f"{clean_trip_id}_{clean_option_id.lower()}"
        option = (
            db.query(GeneratedOptionRecord)
            .filter_by(trip_id=clean_trip_id, option_id=canonical_option_id)
            .first()
        )

    if not option:
        raise HTTPException(status_code=404, detail="Option not found")

    return trip, option


def trigger_trip_notification(
    db: Session,
    trip_id: str,
    title: str,
    message: str,
    category: str,
    priority: str = "normal",
    target_traveller_ids: Optional[List[str]] = None,
    related_entity_id: Optional[str] = None,
    related_entity_type: Optional[str] = None,
):
    """
    Create a notification for travellers associated with the trip (or explicit recipients).
    Does nothing if there are no target travellers.
    """
    if target_traveller_ids is None:
        associations = (
            db.query(TripTravellerRecord)
            .filter_by(trip_id=trip_id)
            .all()
        )
        traveller_ids = list({assoc.traveller_id for assoc in associations})
    else:
        traveller_ids = list(set(target_traveller_ids))

    if not traveller_ids:
        return None

    notification_id = f"NOTIF-{uuid4().hex[:10].upper()}"
    notification = NotificationRecord(
        notification_id=notification_id,
        trip_id=trip_id,
        title=title,
        message=message,
        category=category,
        priority=priority,
        related_entity_id=related_entity_id,
        related_entity_type=related_entity_type,
    )
    db.add(notification)
    db.flush()

    for tid in traveller_ids:
        recipient = NotificationRecipientRecord(
            recipient_id=f"REC-{uuid4().hex[:10].upper()}",
            notification_id=notification_id,
            traveller_id=tid,
            is_read=False,
            is_pinned=False,
            is_dismissed=False,
        )
        db.add(recipient)

    return notification


# ==========================================
# BASIC APIs
# ==========================================

def require_company_role(
    x_user_role: Optional[str] = Header(default=None, alias="X-User-Role"),
):
    """
    Protect company-only endpoints against Traveller or non-company sessions.
    When X-User-Role is provided by the client, it must be 'company'.
    """
    if x_user_role is None:
        return
    normalized = x_user_role.strip().lower()
    if normalized == "company":
        return
    if normalized == "traveller":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are logged in as a Traveller. Please log in with a Company account to access this dashboard.",
        )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Company account authentication required to access this endpoint.",
    )


@app.get("/")
def home():
    return {"message": "Welcome to Globetrottr!"}


@app.get("/health")
def health():
    return {"status": "ok"}


# ==========================================
# TRIP APIs
# ==========================================

@app.post("/itineraries/parse", dependencies=[Depends(require_company_role)])
async def parse_itinerary_file(
    file: UploadFile = File(...),
    destination: Optional[str] = Form(default=None),
):
    """
    Parse an uploaded itinerary document (.pdf, .json, .csv, .docx) into the
    master itinerary activity schema for company review before trip creation.
    """
    raw_bytes = await file.read()
    try:
        return parse_itinerary_document(file.filename or "upload", raw_bytes, destination=destination or "")
    except ItineraryParseError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)


@app.post("/trips", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_company_role)])
def create_trip(trip: TripCreate, db: Session = Depends(get_db)):
    trip_data = trip.model_dump(mode="json")
    validate_trip_days_structure(trip_data["days"])

    trip_id = f"TRIP-{uuid4().hex[:8].upper()}"
    while db.query(TripRecord).filter_by(trip_id=trip_id).first():
        trip_id = f"TRIP-{uuid4().hex[:8].upper()}"

    new_trip = TripRecord(
        trip_id=trip_id,
        title=trip.title,
        destination=trip.destination,
        days=trip_data["days"],
        start_date=trip.start_date,
        group_size=trip.group_size,
    )

    db.add(new_trip)
    db.commit()
    db.refresh(new_trip)

    return {
        "trip_id": new_trip.trip_id,
        "title": new_trip.title,
        "destination": new_trip.destination,
        "days": new_trip.days,
        "start_date": new_trip.start_date,
        "group_size": new_trip.group_size,
    }


@app.get("/trips")
def get_all_trips(db: Session = Depends(get_db)):
    all_trips = db.query(TripRecord).all()
    result = []

    for trip in all_trips:
        options = (
            db.query(GeneratedOptionRecord)
            .filter_by(trip_id=trip.trip_id)
            .all()
        )
        traveller_count = (
            db.query(TripTravellerRecord)
            .filter_by(trip_id=trip.trip_id)
            .count()
        )

        option_counts = {
            "pending_approval": 0,
            "approved": 0,
            "rejected": 0,
        }

        for option in options:
            if option.status in option_counts:
                option_counts[option.status] += 1

        result.append({
            "trip_id": trip.trip_id,
            "title": trip.title,
            "destination": trip.destination,
            "day_count": len(trip.days),
            "option_counts": option_counts,
            "traveller_count": traveller_count,
            "start_date": trip.start_date,
            "group_size": trip.group_size,
        })

    return result


@app.get("/trips/{trip_id}")
def get_trip(trip_id: str, db: Session = Depends(get_db)):
    trip = db.query(TripRecord).filter_by(trip_id=trip_id.strip()).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    associations = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=trip.trip_id)
        .all()
    )

    return {
        "trip_id": trip.trip_id,
        "title": trip.title,
        "destination": trip.destination,
        "days": trip.days,
        "start_date": trip.start_date,
        "group_size": trip.group_size,
        "traveller_ids": [assoc.traveller_id for assoc in associations],
    }


@app.put("/trips/{trip_id}", dependencies=[Depends(require_company_role)])
@app.patch("/trips/{trip_id}", dependencies=[Depends(require_company_role)])
def update_trip(
    trip_id: str,
    trip_update: TripUpdate,
    db: Session = Depends(get_db),
):
    trip = db.query(TripRecord).filter_by(trip_id=trip_id.strip()).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    update_data = trip_update.model_dump(exclude_unset=True, mode="json")

    if "days" in update_data and update_data["days"] is not None:
        validate_trip_days_structure(update_data["days"])
        trip.days = update_data["days"]

        # Reset any previously approved options to pending_approval when master days change
        existing_options = (
            db.query(GeneratedOptionRecord)
            .filter_by(trip_id=trip.trip_id)
            .all()
        )
        for opt in existing_options:
            opt.status = "pending_approval"

    if "title" in update_data and update_data["title"] is not None:
        trip.title = trip_update.title

    if "destination" in update_data and update_data["destination"] is not None:
        trip.destination = trip_update.destination

    if "start_date" in update_data:
        trip.start_date = trip_update.start_date

    if "group_size" in update_data:
        trip.group_size = trip_update.group_size

    db.commit()
    db.refresh(trip)

    return {
        "message": "Trip updated successfully",
        "trip_id": trip.trip_id,
        "title": trip.title,
        "destination": trip.destination,
        "days": trip.days,
        "start_date": trip.start_date,
        "group_size": trip.group_size,
    }


# ==========================================
# AI/ML ITINERARY GENERATION
# ==========================================

@app.post("/trips/{trip_id}/generate", dependencies=[Depends(require_company_role)])
def generate_options(
    trip_id: str,
    regenerate: bool = Query(
        default=False,
        description="Set to true to regenerate options when none are approved.",
    ),
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    master_trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not master_trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    existing_options = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )

    if existing_options:
        if not regenerate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Itinerary options already exist for this trip. "
                    "Pass regenerate=true to regenerate unapproved options."
                ),
            )

        if any(opt.status == "approved" for opt in existing_options):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Cannot regenerate itinerary options because one or more "
                    "options have already been approved by the company. "
                    "Edit or reject approved options before regenerating."
                ),
            )

    try:
        generated_data = generate_trip_options(master_trip)

        if not isinstance(generated_data, dict):
            raise ValueError("AI/ML generator returned an invalid response format")

        if generated_data.get("trip_id") != clean_trip_id:
            raise ValueError("Generated trip ID does not match master trip")

        generated_options = generated_data.get("options", [])

        if len(generated_options) != 3:
            raise ValueError("AI/ML generator must return exactly three options")

        expected_styles = {"relaxed", "balanced", "adventure"}
        actual_styles = {option.get("style") for option in generated_options}

        if actual_styles != expected_styles:
            raise ValueError("AI/ML generator returned invalid itinerary styles")

        # Validate fixed, mandatory, optional, day and schedule rules against master trip
        master_data = build_master_data_from_trip(master_trip)
        master_data["candidate_additions"] = generated_data.pop("_candidate_additions", [])
        validate_activity_rules(generated_data, master_data)

        existing_by_style = {opt.style: opt for opt in existing_options}
        saved_options = []

        style_order = ["relaxed", "balanced", "adventure"]
        options_by_style = {opt["style"]: opt for opt in generated_options}

        for style in style_order:
            generated_option = options_by_style[style]
            option_id = f"{clean_trip_id}_{style}"
            day_counts = [len(d.get("activities", [])) for d in generated_option.get("days", [])]
            act_names = [
                a.get("name")
                for d in generated_option.get("days", [])
                for a in d.get("activities", [])
            ]
            print(
                f"[generate_options] option_id={option_id} style={style} "
                f"day_activity_counts={day_counts} activities={act_names}"
            )

            if style in existing_by_style:
                option = existing_by_style[style]
                option.option_id = option_id
                option.status = "pending_approval"
                option.summary = generated_option.get("summary", "")
                option.days = generated_option.get("days", [])
            else:
                option = GeneratedOptionRecord(
                    option_id=option_id,
                    trip_id=clean_trip_id,
                    style=style,
                    status="pending_approval",
                    summary=generated_option.get("summary", ""),
                    days=generated_option.get("days", []),
                )
                db.add(option)

            saved_options.append(option)

        db.commit()
        for option in saved_options:
            db.refresh(option)

        return {
            "message": "Three AI-generated itinerary options created successfully",
            "trip_id": clean_trip_id,
            "options": [serialize_option(option) for option in saved_options],
        }

    except HTTPException:
        raise

    except ValueError as error:
        db.rollback()
        err_msg = str(error)
        if "API key" in err_msg or "GROQ_API_KEY" in err_msg:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AI itinerary generation service is not configured. Set a valid GROQ_API_KEY in Globetrottr/.env.",
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Itinerary generation validation failed: {err_msg}",
        )

    except Exception as error:
        db.rollback()
        print(f"[generate_options] ERROR trip_id={clean_trip_id} type={type(error).__name__}: {error}")
        try:
            from groq import (
                APIConnectionError,
                APIStatusError,
                APITimeoutError,
                AuthenticationError,
                BadRequestError,
                RateLimitError,
            )
        except ImportError:
            AuthenticationError = RateLimitError = BadRequestError = APIConnectionError = APITimeoutError = APIStatusError = ()  # type: ignore

        if isinstance(error, AuthenticationError):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Groq API authentication failed (401 Invalid API Key). Please set a valid GROQ_API_KEY in Globetrottr/.env and restart the backend.",
            )
        if isinstance(error, RateLimitError) or (
            isinstance(error, APIStatusError)
            and (getattr(error, "status_code", None) == 413 or "rate_limit" in str(error).lower())
        ):
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="AI itinerary generation exceeded the Groq rate or token limit. Please wait a moment and try again.",
            )
        if isinstance(error, BadRequestError):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Groq AI request failed ({getattr(error, 'status_code', 400)}): {str(error)}",
            )
        if isinstance(error, APITimeoutError):
            raise HTTPException(
                status_code=status.HTTP_504_GATEWAY_TIMEOUT,
                detail="Groq AI request timed out while generating itineraries. Please try again.",
            )
        if isinstance(error, APIConnectionError):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"Unable to connect to Groq AI service: {str(error)}",
            )
        if isinstance(error, APIStatusError):
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Groq AI service returned an error ({getattr(error, 'status_code', 502)}): {str(error)}",
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Itinerary generation failed: {type(error).__name__}: {str(error)}",
        )


@app.post("/trips/{trip_id}/regenerate", dependencies=[Depends(require_company_role)])
def regenerate_options(trip_id: str, db: Session = Depends(get_db)):
    return generate_options(trip_id=trip_id, regenerate=True, db=db)


# ==========================================
# GET & EDIT GENERATED OPTIONS
# ==========================================

@app.get("/trips/{trip_id}/options")
def get_trip_options(trip_id: str, db: Session = Depends(get_db)):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    options = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )

    style_priority = {"relaxed": 0, "balanced": 1, "adventure": 2}
    options.sort(key=lambda o: style_priority.get(o.style, 99))

    return [serialize_option(option) for option in options]


@app.get("/trips/{trip_id}/options/{option_id}")
def get_single_option(
    trip_id: str,
    option_id: str,
    db: Session = Depends(get_db),
):
    _, option = _get_trip_and_option(db, trip_id, option_id)
    return serialize_option(option)


@app.put("/trips/{trip_id}/options/{option_id}", dependencies=[Depends(require_company_role)])
@app.patch("/trips/{trip_id}/options/{option_id}", dependencies=[Depends(require_company_role)])
def edit_option(
    trip_id: str,
    option_id: str,
    option_update: OptionUpdate,
    db: Session = Depends(get_db),
):
    trip, option = _get_trip_and_option(db, trip_id, option_id)

    update_payload = option_update.model_dump(exclude_unset=True, mode="json")
    if not update_payload:
        raise HTTPException(
            status_code=400,
            detail="At least one field (summary or days) must be provided to update an option.",
        )

    if "days" in update_payload and update_payload["days"] is not None:
        validate_single_option_against_master(
            option_style=option.style,
            option_days=update_payload["days"],
            master_trip=trip,
        )
        option.days = update_payload["days"]

    if "summary" in update_payload and update_payload["summary"] is not None:
        option.summary = option_update.summary

    # Editing an approved (or rejected) alternative resets its status to pending_approval
    option.status = "pending_approval"

    trigger_trip_notification(
        db=db,
        trip_id=trip.trip_id,
        title="Itinerary Option Updated",
        message=(
            f"The {option.style} itinerary option for '{trip.title}' "
            f"has been updated and is pending approval."
        ),
        category="itinerary_update",
        priority="normal",
        related_entity_id=option.option_id,
        related_entity_type="itinerary_option",
    )

    db.commit()
    db.refresh(option)

    return {
        "message": "Option updated successfully and status reset to pending_approval",
        **serialize_option(option),
    }


# ==========================================
# OPTION APPROVAL AND REJECTION
# ==========================================

def update_option_status(
    trip_id: str,
    option_id: str,
    new_status: str,
    db: Session,
):
    if new_status not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid option status")

    trip, option = _get_trip_and_option(db, trip_id, option_id)

    if option.status != "pending_approval":
        raise HTTPException(
            status_code=400,
            detail=f"Option is not pending approval (current status: {option.status})",
        )

    option.status = new_status
    db.flush()

    if new_status == "approved":
        all_options = (
            db.query(GeneratedOptionRecord)
            .filter_by(trip_id=trip.trip_id)
            .all()
        )
        if len(all_options) == 3 and all(o.status == "approved" for o in all_options):
            trigger_trip_notification(
                db=db,
                trip_id=trip.trip_id,
                title="All Itineraries Approved",
                message=(
                    f"All three itinerary options for '{trip.title}' have been "
                    f"approved by the company. Personalised recommendations are now available!"
                ),
                category="itinerary_update",
                priority="important",
                related_entity_id=trip.trip_id,
                related_entity_type="trip",
            )

    db.commit()
    db.refresh(option)

    return {
        "message": f"Option {new_status} successfully",
        **serialize_option(option),
    }


@app.put("/trips/{trip_id}/options/{option_id}/approve", dependencies=[Depends(require_company_role)])
def approve_option(
    trip_id: str,
    option_id: str,
    db: Session = Depends(get_db),
):
    return update_option_status(trip_id, option_id, "approved", db)


@app.put("/trips/{trip_id}/options/{option_id}/reject", dependencies=[Depends(require_company_role)])
def reject_option(
    trip_id: str,
    option_id: str,
    db: Session = Depends(get_db),
):
    return update_option_status(trip_id, option_id, "rejected", db)


# ==========================================
# TRAVELLER REGISTRATION, PREFERENCES & TRIP ASSOCIATION
# ==========================================

@app.post("/travellers", status_code=status.HTTP_201_CREATED)
def create_traveller(
    traveller: TravellerCreate,
    db: Session = Depends(get_db),
):
    traveller_id = (
        traveller.traveller_id.strip()
        if traveller.traveller_id and traveller.traveller_id.strip()
        else f"TRAV-{uuid4().hex[:8].upper()}"
    )

    existing = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=traveller_id)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Traveller '{traveller_id}' already exists.",
        )

    trip_to_associate = None
    if traveller.trip_id:
        trip_to_associate = (
            db.query(TripRecord)
            .filter_by(trip_id=traveller.trip_id.strip())
            .first()
        )
        if not trip_to_associate:
            raise HTTPException(status_code=404, detail="Trip not found")

    record = TravellerPreferenceRecord(
        traveller_id=traveller_id,
        name=traveller.name,
        email=traveller.email,
        interests=traveller.interests,
        preferred_pace=normalize_pace(traveller.preferred_pace),
        activity_level=normalize_activity_level(traveller.activity_level),
        budget=traveller.budget,
        walking_preference=traveller.walking_preference,
        rest_preference=traveller.rest_preference,
        motion_sickness_sensitivity=traveller.motion_sickness_sensitivity,
    )
    db.add(record)
    db.flush()

    if trip_to_associate:
        assoc = TripTravellerRecord(
            trip_id=trip_to_associate.trip_id,
            traveller_id=traveller_id,
        )
        db.add(assoc)

    db.commit()
    db.refresh(record)

    return {
        "message": "Traveller created successfully",
        "traveller": serialize_preferences(record, db),
    }


@app.get("/travellers")
def list_travellers(db: Session = Depends(get_db)):
    records = db.query(TravellerPreferenceRecord).all()
    return [serialize_preferences(record, db) for record in records]


@app.get("/travellers/{traveller_id}")
def get_traveller(traveller_id: str, db: Session = Depends(get_db)):
    record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=traveller_id.strip())
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Traveller not found")

    return serialize_preferences(record, db)


@app.get("/travellers/{traveller_id}/dashboard")
def get_traveller_dashboard(
    traveller_id: str,
    trip_id: Optional[str] = Query(default=None),
    x_user_role: Optional[str] = Header(default=None, alias="X-User-Role"),
    x_traveller_id: Optional[str] = Header(default=None, alias="X-Traveller-Id"),
    db: Session = Depends(get_db),
):
    if x_user_role and x_user_role.strip().lower() == "anonymous":
        raise HTTPException(status_code=401, detail="Authentication required.")
    if (
        x_traveller_id
        and x_user_role != "company"
        and x_traveller_id.strip() != traveller_id.strip()
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied: cannot view another traveller's dashboard.",
        )
    return build_traveller_dashboard(
        db=db,
        traveller_id=traveller_id,
        preferred_trip_id=trip_id,
    )


@app.get("/travellers/{traveller_id}/offline-pack")
def get_traveller_offline_pack(
    traveller_id: str,
    trip_id: Optional[str] = Query(default=None),
    x_user_role: Optional[str] = Header(default=None, alias="X-User-Role"),
    x_traveller_id: Optional[str] = Header(default=None, alias="X-Traveller-Id"),
    db: Session = Depends(get_db),
):
    if x_user_role and x_user_role.strip().lower() == "anonymous":
        raise HTTPException(status_code=401, detail="Authentication required.")
    if (
        x_traveller_id
        and x_user_role != "company"
        and x_traveller_id.strip() != traveller_id.strip()
    ):
        raise HTTPException(
            status_code=403,
            detail="Access denied: cannot view another traveller's offline pack.",
        )
    return build_traveller_offline_pack(
        db=db,
        traveller_id=traveller_id,
        preferred_trip_id=trip_id,
    )


@app.put("/travellers/{traveller_id}/preferences")
def save_traveller_preferences(
    traveller_id: str,
    preferences: TravellerPreferences,
    trip_id: Optional[str] = Query(
        default=None,
        description="Optional trip_id to associate the traveller with.",
    ),
    db: Session = Depends(get_db),
):
    clean_traveller_id = traveller_id.strip()

    if (
        preferences.traveller_id is not None
        and preferences.traveller_id.strip() != clean_traveller_id
    ):
        raise HTTPException(
            status_code=400,
            detail="Traveller ID in URL and request body must match",
        )

    target_trip_id = (
        (preferences.trip_id or trip_id).strip()
        if (preferences.trip_id or trip_id)
        else None
    )

    if target_trip_id:
        trip = db.query(TripRecord).filter_by(trip_id=target_trip_id).first()
        if not trip:
            raise HTTPException(status_code=404, detail="Trip not found")

    record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=clean_traveller_id)
        .first()
    )

    if not record:
        record = TravellerPreferenceRecord(traveller_id=clean_traveller_id)
        db.add(record)

    if preferences.name is not None:
        record.name = preferences.name
    if preferences.email is not None:
        record.email = preferences.email

    record.interests = preferences.interests
    record.preferred_pace = normalize_pace(preferences.preferred_pace)
    record.activity_level = normalize_activity_level(preferences.activity_level)
    record.budget = preferences.budget
    record.walking_preference = preferences.walking_preference
    record.rest_preference = preferences.rest_preference
    record.motion_sickness_sensitivity = preferences.motion_sickness_sensitivity

    db.flush()

    if target_trip_id:
        existing_assoc = (
            db.query(TripTravellerRecord)
            .filter_by(trip_id=target_trip_id, traveller_id=clean_traveller_id)
            .first()
        )
        if not existing_assoc:
            db.add(
                TripTravellerRecord(
                    trip_id=target_trip_id,
                    traveller_id=clean_traveller_id,
                )
            )

    db.commit()
    db.refresh(record)

    return {
        "message": "Traveller preferences saved successfully",
        "preferences": serialize_preferences(record, db),
    }


@app.get("/travellers/{traveller_id}/preferences")
def get_traveller_preferences(
    traveller_id: str,
    db: Session = Depends(get_db),
):
    record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=traveller_id.strip())
        .first()
    )

    if not record:
        raise HTTPException(
            status_code=404,
            detail="Traveller preferences not found",
        )

    return serialize_preferences(record, db)


@app.post("/trips/{trip_id}/travellers", status_code=status.HTTP_201_CREATED, dependencies=[Depends(require_company_role)])
def associate_traveller_with_trip(
    trip_id: str,
    request: TripTravellerAssociate,
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    clean_traveller_id = request.traveller_id.strip()

    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    existing_assoc = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=clean_trip_id, traveller_id=clean_traveller_id)
        .first()
    )
    if existing_assoc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Traveller '{clean_traveller_id}' is already associated with trip '{clean_trip_id}'.",
        )

    record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=clean_traveller_id)
        .first()
    )

    if not record:
        record = TravellerPreferenceRecord(
            traveller_id=clean_traveller_id,
            name=request.name,
            email=request.email,
            interests=request.interests if request.interests is not None else [],
            preferred_pace=normalize_pace(request.preferred_pace),
            activity_level=normalize_activity_level(request.activity_level),
            budget=request.budget,
            walking_preference=request.walking_preference,
            rest_preference=request.rest_preference,
            motion_sickness_sensitivity=request.motion_sickness_sensitivity,
        )
        db.add(record)
        db.flush()
    else:
        if request.name is not None:
            record.name = request.name
        if request.email is not None:
            record.email = request.email
        if request.interests is not None:
            record.interests = request.interests
        if request.preferred_pace is not None:
            record.preferred_pace = normalize_pace(request.preferred_pace)
        if request.activity_level is not None:
            record.activity_level = normalize_activity_level(request.activity_level)
        if request.budget is not None:
            record.budget = request.budget
        if request.walking_preference is not None:
            record.walking_preference = request.walking_preference
        if request.rest_preference is not None:
            record.rest_preference = request.rest_preference
        if request.motion_sickness_sensitivity is not None:
            record.motion_sickness_sensitivity = request.motion_sickness_sensitivity

    association = TripTravellerRecord(
        trip_id=clean_trip_id,
        traveller_id=clean_traveller_id,
    )
    db.add(association)
    db.flush()

    trigger_trip_notification(
        db=db,
        trip_id=clean_trip_id,
        title="Joined Trip",
        message=f"You have been added to '{trip.title}' ({trip.destination}).",
        category="group_update",
        priority="normal",
        target_traveller_ids=[clean_traveller_id],
        related_entity_id=clean_trip_id,
        related_entity_type="trip",
    )

    db.commit()
    db.refresh(association)
    db.refresh(record)

    return {
        "message": "Traveller associated with trip successfully",
        "trip_id": clean_trip_id,
        "traveller_id": clean_traveller_id,
        "joined_at": (
            association.joined_at.isoformat() if association.joined_at else None
        ),
        "preferences": serialize_preferences(record, db),
    }


@app.get("/trips/{trip_id}/travellers")
def get_trip_travellers(trip_id: str, db: Session = Depends(get_db)):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    associations = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=clean_trip_id)
        .order_by(TripTravellerRecord.id.asc())
        .all()
    )

    travellers = []
    for assoc in associations:
        pref = (
            db.query(TravellerPreferenceRecord)
            .filter_by(traveller_id=assoc.traveller_id)
            .first()
        )
        if pref:
            travellers.append({
                "trip_id": clean_trip_id,
                "traveller_id": assoc.traveller_id,
                "joined_at": (
                    assoc.joined_at.isoformat() if assoc.joined_at else None
                ),
                "preferences": serialize_preferences(pref, db),
            })

    return travellers


@app.put("/trips/{trip_id}/travellers/{traveller_id}/preferences")
def save_trip_traveller_preferences(
    trip_id: str,
    traveller_id: str,
    preferences: TravellerPreferences,
    db: Session = Depends(get_db),
):
    return save_traveller_preferences(
        traveller_id=traveller_id,
        preferences=preferences,
        trip_id=trip_id,
        db=db,
    )


@app.delete("/trips/{trip_id}/travellers/{traveller_id}", dependencies=[Depends(require_company_role)])
def remove_traveller_from_trip(
    trip_id: str,
    traveller_id: str,
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    clean_traveller_id = traveller_id.strip()

    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    association = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=clean_trip_id, traveller_id=clean_traveller_id)
        .first()
    )
    if not association:
        raise HTTPException(
            status_code=404,
            detail="Traveller is not associated with this trip",
        )

    db.delete(association)
    db.commit()

    return {
        "message": "Traveller removed from trip successfully",
        "trip_id": clean_trip_id,
        "traveller_id": clean_traveller_id,
    }


# ==========================================
# GROUP RECOMMENDATION
# ==========================================

@app.post("/trips/{trip_id}/recommend")
def recommend_trip(
    trip_id: str,
    request: Optional[GroupRecommendationInput] = None,
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    options = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )

    if len(options) != 3:
        raise HTTPException(
            status_code=400,
            detail="Three generated itinerary options are required",
        )

    if any(option.status != "approved" for option in options):
        raise HTTPException(
            status_code=400,
            detail="All three itinerary options must be approved before recommendations",
        )

    options_payload = [serialize_option(option) for option in options]

    # Case 1: Pre-calculated individual_scores provided (existing contract)
    if request and request.individual_scores is not None:
        generated_data = GeneratedData(
            trip_id=clean_trip_id,
            options=options_payload,
        )
        try:
            result = recommend_for_group(
                generated_data,
                request.individual_scores,
            )
            return result.model_dump()
        except ValueError as error:
            raise HTTPException(status_code=400, detail=str(error))

    # Case 2: Compute group recommendation from trip's associated travellers
    associations = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )
    associated_ids = {assoc.traveller_id for assoc in associations}

    if request and request.traveller_ids:
        target_ids = [tid.strip() for tid in request.traveller_ids]
        for tid in target_ids:
            if tid not in associated_ids:
                raise HTTPException(
                    status_code=400,
                    detail=f"Traveller '{tid}' is not associated with trip '{clean_trip_id}'.",
                )
    else:
        target_ids = list(associated_ids)

    if not target_ids:
        raise HTTPException(
            status_code=400,
            detail="At least one traveller score or associated trip traveller is required.",
        )

    traveller_prefs = []
    for tid in target_ids:
        pref = (
            db.query(TravellerPreferenceRecord)
            .filter_by(traveller_id=tid)
            .first()
        )
        if not pref:
            raise HTTPException(
                status_code=404,
                detail=f"Traveller preferences not found for '{tid}'.",
            )
        traveller_prefs.append({
            "interests": pref.interests or [],
            "activity_level": normalize_activity_level(pref.activity_level),
            "preferred_pace": normalize_pace(pref.preferred_pace),
        })

    master_data = build_master_data_from_trip(trip)
    try:
        return recommend_group_itinerary(
            {"trip_id": clean_trip_id, "options": options_payload},
            traveller_prefs,
            master_data,
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


# ==========================================
# INDIVIDUAL AI RECOMMENDATION
# ==========================================

@app.post("/trips/{trip_id}/recommendation")
def recommend_for_traveller(
    trip_id: str,
    request: IndividualRecommendationInput,
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    clean_traveller_id = request.traveller_id.strip()

    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    preference_record = (
        db.query(TravellerPreferenceRecord)
        .filter_by(traveller_id=clean_traveller_id)
        .first()
    )
    if not preference_record:
        raise HTTPException(
            status_code=404,
            detail="Traveller preferences not found",
        )

    # Validate that the traveller belongs to the requested trip
    association = (
        db.query(TripTravellerRecord)
        .filter_by(trip_id=clean_trip_id, traveller_id=clean_traveller_id)
        .first()
    )
    if not association:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Traveller '{clean_traveller_id}' is not associated with "
                f"trip '{clean_trip_id}'. Please associate the traveller with the trip first."
            ),
        )

    options = (
        db.query(GeneratedOptionRecord)
        .filter_by(trip_id=clean_trip_id)
        .all()
    )

    generated_data = {
        "trip_id": clean_trip_id,
        "options": [serialize_option(option) for option in options],
    }

    master_data = build_master_data_from_trip(trip)

    preferences = {
        "interests": preference_record.interests or [],
        "activity_level": normalize_activity_level(
            preference_record.activity_level
        ),
        "preferred_pace": normalize_pace(
            preference_record.preferred_pace
        ),
    }

    try:
        result = get_customer_recommendation(
            generated_data,
            preferences,
            master_data,
        )

        if result.get("status") == "blocked":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=result,
            )

        recommendation = result.get("recommendation", {})
        recommended_id = recommendation.get("recommended_itinerary_id")

        recommended_option = next(
            (
                option for option in generated_data["options"]
                if option["option_id"] == recommended_id
            ),
            None,
        )

        if recommended_option is None:
            raise HTTPException(
                status_code=500,
                detail="Recommended itinerary could not be found",
            )

        sensitivity = (getattr(preference_record, "sensitivity", None) or "medium").strip().lower()
        if sensitivity not in {"low", "medium", "high"}:
            sensitivity = "medium"

        comfort_report = None
        try:
            ordered_locations = []
            for day in recommended_option.get("days", []):
                for act in day.get("activities", []):
                    loc = act.get("location") or {}
                    lat = loc.get("latitude")
                    lon = loc.get("longitude")
                    if lat is not None and lon is not None:
                        ordered_locations.append(
                            {
                                "name": loc.get("name") or act.get("name") or "Stop",
                                "latitude": lat,
                                "longitude": lon,
                            }
                        )
            if len(ordered_locations) >= 2:
                route_res = get_multi_stop_route(
                    ordered_locations,
                    optimize=False,
                    sensitivity=sensitivity,
                )
                comfort_report = route_res.get("comfort")
        except Exception:
            comfort_report = None

        recommended_option["comfort_report"] = comfort_report

        return {
            "status": "success",
            "traveller_id": clean_traveller_id,
            "trip_id": clean_trip_id,
            "recommended_itinerary_id": recommended_id,
            "recommended_style": recommendation.get("recommended_style"),
            "match_score": recommendation.get("match_score"),
            "explanation": recommendation.get("explanation"),
            "all_scores": recommendation.get("all_scores"),
            "recommendation": recommendation,
            "recommended_option": recommended_option,
            "comfort_report": comfort_report,
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Recommendation failed: {str(error)}",
        )


# ==========================================
# OSRM ROUTING ENDPOINTS
# ==========================================

@app.post("/routing/distance")
def calculate_pair_route(request: RoutePairRequest):
    return get_route_between_points(
        origin=request.origin.model_dump(),
        destination=request.destination.model_dump(),
        sensitivity=request.sensitivity,
    )


@app.post("/routing/route")
def calculate_multi_stop_route(request: MultiStopRouteRequest):
    locations = [loc.model_dump() for loc in request.locations]
    return get_multi_stop_route(
        locations=locations,
        optimize=request.optimize,
        sensitivity=request.sensitivity,
    )


def _resolve_days_missing_coordinates(
    days: List[Dict[str, Any]],
    destination: Optional[str] = None,
) -> List[Dict[str, Any]]:
    import copy
    import time

    resolved_days = copy.deepcopy(days or [])
    geo_cache: Dict[str, Optional[Tuple[float, float]]] = {}
    live_lookup_count = 0

    def _lookup_query(query_text: str) -> Optional[Tuple[float, float]]:
        nonlocal live_lookup_count
        clean_q = query_text.strip()
        if not clean_q:
            return None
        cache_key = f"{clean_q.lower()}::{(destination or '').strip().lower()}"
        if cache_key in geo_cache:
            return geo_cache[cache_key]

        if live_lookup_count > 0:
            time.sleep(0.35)
        live_lookup_count += 1

        coords: Optional[Tuple[float, float]] = None
        try:
            res = search_places(
                query=clean_q,
                destination=destination,
                limit=1,
                use_cache=True,
            )
            items = res.get("activities") or []
            if items:
                first_loc = items[0].get("location") or {}
                r_lat = first_loc.get("latitude")
                r_lon = first_loc.get("longitude")
                if isinstance(r_lat, (int, float)) and isinstance(r_lon, (int, float)):
                    coords = (float(r_lat), float(r_lon))
        except Exception as exc:
            print(f"[routing] Geocoding failed for '{clean_q}': {exc}")
            coords = None

        geo_cache[cache_key] = coords
        return coords

    for day in resolved_days:
        if not isinstance(day, dict):
            continue
        for act in day.get("activities") or []:
            if not isinstance(act, dict):
                continue
            loc = act.get("location")
            if not isinstance(loc, dict):
                loc = {}
            lat = loc.get("latitude")
            lon = loc.get("longitude")
            if isinstance(lat, (int, float)) and isinstance(lon, (int, float)):
                continue

            loc_name = str(loc.get("name") or "").strip()
            act_name = str(act.get("name") or "").strip()

            candidates = []
            if loc_name:
                candidates.append(loc_name)
            if act_name and act_name.lower() != loc_name.lower():
                candidates.append(act_name)

            resolved_coords: Optional[Tuple[float, float]] = None
            for cand in candidates:
                resolved_coords = _lookup_query(cand)
                if resolved_coords is not None:
                    break

            if resolved_coords is not None:
                loc["latitude"] = resolved_coords[0]
                loc["longitude"] = resolved_coords[1]
                act["location"] = loc

    return resolved_days


def _attach_day_reports_to_days(report: Dict[str, Any]) -> Dict[str, Any]:
    reports_by_day = {
        dr.get("day_number"): dr
        for dr in (report.get("day_reports") or [])
        if isinstance(dr, dict) and dr.get("day_number") is not None
    }
    for idx, day in enumerate(report.get("days") or []):
        if not isinstance(day, dict):
            continue
        day_num = day.get("day_number")
        dr = reports_by_day.get(day_num)
        if dr is None and idx < len(report.get("day_reports") or []):
            dr = report["day_reports"][idx]
        dr = dr if isinstance(dr, dict) else {}
        raw_legs = dr.get("legs")
        day["legs"] = raw_legs if isinstance(raw_legs, list) else []
        day["routing_available"] = bool(dr.get("routing_available", False))
        day["total_distance_km"] = dr.get("total_distance_km")
        day["total_travel_duration_minutes"] = dr.get("total_travel_duration_minutes")
        raw_warnings = dr.get("schedule_warnings")
        day["schedule_warnings"] = raw_warnings if isinstance(raw_warnings, list) else []
    return report


@app.get("/trips/{trip_id}/routing")
def get_trip_routing(
    trip_id: str,
    sensitivity: str = Query(default="medium", pattern="^(low|medium|high)$"),
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    resolved_days = _resolve_days_missing_coordinates(trip.days, destination=trip.destination)
    report = integrate_routing_into_schedule(
        days=resolved_days,
        adjust_times=False,
        sensitivity=sensitivity,
    )
    _attach_day_reports_to_days(report)
    return {
        "trip_id": trip.trip_id,
        **report,
    }


@app.get("/trips/{trip_id}/options/{option_id}/routing")
def get_option_routing(
    trip_id: str,
    option_id: str,
    sensitivity: str = Query(default="medium", pattern="^(low|medium|high)$"),
    db: Session = Depends(get_db),
):
    trip, option = _get_trip_and_option(db, trip_id, option_id)

    resolved_days = _resolve_days_missing_coordinates(option.days, destination=trip.destination)
    report = integrate_routing_into_schedule(
        days=resolved_days,
        adjust_times=False,
        sensitivity=sensitivity,
    )
    _attach_day_reports_to_days(report)
    return {
        "trip_id": trip.trip_id,
        "option_id": option.option_id,
        "style": option.style,
        **report,
    }


@app.post("/trips/{trip_id}/options/{option_id}/schedule")
def schedule_option_with_routing(
    trip_id: str,
    option_id: str,
    request: ScheduleIntegrationRequest,
    db: Session = Depends(get_db),
):
    trip, option = _get_trip_and_option(db, trip_id, option_id)

    report = integrate_routing_into_schedule(
        days=option.days,
        day_start_time=request.day_start_time,
        buffer_minutes=request.buffer_minutes,
        optimize_order=request.optimize_order,
        adjust_times=True,
    )

    if request.apply_changes:
        validate_single_option_against_master(
            option_style=option.style,
            option_days=report["days"],
            master_trip=trip,
        )
        option.days = report["days"]
        option.status = "pending_approval"
        db.commit()
        db.refresh(option)

    return {
        "trip_id": trip.trip_id,
        "option_id": option.option_id,
        "style": option.style,
        "status": option.status,
        "applied": request.apply_changes,
        **report,
    }


@app.post("/routing/comfort")
def get_route_comfort_analysis(request: RouteComfortRequest):
    """
    Live route-comfort analysis combining OSRM (reusing existing routing service)
    or Google Routes with elevation, OSM surface tags, curvature and an
    UNCALIBRATED motion-comfort heuristic.
    """
    origin_input = (
        request.origin.model_dump()
        if hasattr(request.origin, "model_dump")
        else request.origin
    )
    dest_input = (
        request.destination.model_dump()
        if hasattr(request.destination, "model_dump")
        else request.destination
    )
    try:
        return analyze_route_comfort(
            origin=origin_input,
            destination=dest_input,
            sensitivity=request.sensitivity,
            provider=request.provider,
            elevation_provider=request.elevation_provider,
            use_cache=request.use_cache,
        )
    except RouteComfortError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)
    except PlacesProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)


class RemainingRoutePoint(BaseModel):
    lat: float
    lon: float


class RemainingRouteComfortRequest(BaseModel):
    points: List[RemainingRoutePoint]
    remaining_distance_km: Optional[float] = None
    remaining_duration_minutes: Optional[float] = None
    sensitivity: str = "medium"


@app.post("/routing/comfort/remaining")
def get_remaining_route_comfort_analysis(request: RemainingRouteComfortRequest):
    """
    Re-analyse only the remaining route geometry ahead during live journey monitoring
    using the existing Comfort AI pipeline.
    """
    try:
        return analyze_remaining_route_comfort(
            points=[{"lat": p.lat, "lon": p.lon} for p in request.points],
            remaining_distance_km=request.remaining_distance_km,
            remaining_duration_minutes=request.remaining_duration_minutes,
            sensitivity=request.sensitivity,
        )
    except RouteComfortError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)


# ==========================================
# ACTIVITY METADATA & PLACES API INTEGRATION
# ==========================================

@app.get("/activities/metadata")
def list_activity_metadata(
    destination: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
):
    """
    Return the initial desk-referenced activity metadata from team_inputs/activity_metadata.csv
    mapped to master activity format with PENDING_OWNER_DECISION preserved.
    """
    items = get_activity_metadata_list(destination=destination, category=category)
    return {
        "count": len(items),
        "verification_note": "Desk-referenced metadata only; company approval and mandatory/fixed decisions are pending.",
        "activities": items,
    }


@app.post("/activities/metadata/{activity_id}/enrich")
def enrich_metadata_activity(
    activity_id: str,
    provider: Optional[str] = Query(default=None, pattern="^(auto|google|osm)$"),
):
    """
    Enrich a desk-referenced metadata activity with live Places API coordinates and details,
    preserving its activity_id and PENDING_OWNER_DECISION / verification_status metadata.
    """
    activity = get_activity_metadata_by_id(activity_id)
    if not activity:
        raise HTTPException(status_code=404, detail="Activity metadata record not found")

    query = activity.get("api_search_query") or f"{activity['name']}, {activity.get('destination', '')}"
    try:
        search_res = search_places(query=query, limit=1, provider=provider)
    except PlacesProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)

    places = search_res.get("activities") or []
    if not places:
        raise HTTPException(
            status_code=404,
            detail=f"No live place match found for query: {query}",
        )

    enriched = enrich_activity_with_place(activity, places[0])
    return {
        "message": "Activity enriched with live place details (pending human coordinate confirmation).",
        "provider": search_res["provider"],
        "cached": search_res["cached"],
        "activity": enriched,
    }


@app.get("/places/search")
def search_live_places(
    query: str = Query(..., min_length=1),
    destination: Optional[str] = Query(default=None),
    limit: int = Query(default=10, ge=1, le=20),
    provider: Optional[str] = Query(default=None, pattern="^(auto|google|osm)$"),
):
    """
    Discover attractions dynamically via Google Places (when configured) or
    OpenStreetMap Nominatim fallback, normalized into master activity format.
    """
    try:
        return search_places(
            query=query,
            destination=destination,
            limit=limit,
            provider=provider,
        )
    except PlacesProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.get("/places/reverse")
def reverse_geocode_location(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lon: float = Query(..., ge=-180.0, le=180.0),
):
    """
    Resolve device GPS coordinates into a readable location name via OpenStreetMap Nominatim.
    """
    try:
        return reverse_geocode_coordinates(latitude=lat, longitude=lon)
    except PlacesProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))


@app.post("/trips/{trip_id}/activities/discover", dependencies=[Depends(require_company_role)])
def discover_trip_activities(
    trip_id: str,
    query: str = Query(default="tourist attractions"),
    limit: int = Query(default=10, ge=1, le=20),
    provider: Optional[str] = Query(default=None, pattern="^(auto|google|osm)$"),
    db: Session = Depends(get_db),
):
    """
    Discover candidate attractions for an existing trip's destination.
    Returned activities are marked api_discovered_PENDING_CONFIRMATION and are not
    auto-approved or auto-added as mandatory.
    """
    trip = db.query(TripRecord).filter_by(trip_id=trip_id.strip()).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    try:
        res = search_places(
            query=query,
            destination=trip.destination,
            limit=limit,
            provider=provider,
        )
        return {
            "trip_id": trip.trip_id,
            "destination": trip.destination,
            **res,
        }
    except PlacesProviderError as error:
        raise HTTPException(status_code=error.status_code, detail=error.message)


@app.post("/trips/{trip_id}/activities/{activity_id}/confirm-place", dependencies=[Depends(require_company_role)])
def confirm_trip_activity_place(
    trip_id: str,
    activity_id: str,
    confirmation: ConfirmPlaceCoordinatesRequest,
    db: Session = Depends(get_db),
):
    """
    Allow human confirmation/adjustment of resolved coordinates and place details
    for an activity inside a trip while preserving activity_id and company rules.
    """
    import copy

    trip = db.query(TripRecord).filter_by(trip_id=trip_id.strip()).first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    updated_days = copy.deepcopy(trip.days)
    target_activity = None

    for day in updated_days:
        for act in day.get("activities", []):
            if act.get("activity_id") == activity_id.strip():
                loc = dict(act.get("location") or {})
                loc["latitude"] = confirmation.latitude
                loc["longitude"] = confirmation.longitude
                if confirmation.location_name:
                    loc["name"] = confirmation.location_name
                act["location"] = loc
                if confirmation.place_id is not None:
                    act["place_id"] = confirmation.place_id
                if confirmation.address is not None:
                    act["address"] = confirmation.address
                act["coordinate_confirmation_status"] = "human_confirmed"
                act["human_confirmation_required"] = False
                target_activity = act
                break
        if target_activity:
            break

    if not target_activity:
        raise HTTPException(status_code=404, detail="Activity not found in trip")

    trip.days = updated_days
    db.commit()
    db.refresh(trip)

    return {
        "message": "Activity coordinates confirmed by human reviewer",
        "trip_id": trip.trip_id,
        "activity": target_activity,
    }


# ==========================================
# NOTIFICATION HELPER & ENDPOINTS
# ==========================================

def notification_response(notification, recipient):
    return {
        "notification_id": notification.notification_id,
        "trip_id": notification.trip_id,
        "title": notification.title,
        "message": notification.message,
        "category": notification.category,
        "priority": notification.priority,
        "created_at": (
            notification.created_at.isoformat()
            if notification.created_at else None
        ),
        "is_read": recipient.is_read,
        "is_pinned": recipient.is_pinned,
        "is_dismissed": recipient.is_dismissed,
        "related_entity_id": notification.related_entity_id,
        "related_entity_type": notification.related_entity_type,
    }


@app.post(
    "/trips/{trip_id}/notifications",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_company_role)],
)
def create_notification(
    trip_id: str,
    request: NotificationCreate,
    db: Session = Depends(get_db),
):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    if request.target_traveller_ids is not None:
        traveller_ids = list({tid.strip() for tid in request.target_traveller_ids if tid.strip()})
    else:
        associations = (
            db.query(TripTravellerRecord)
            .filter_by(trip_id=clean_trip_id)
            .all()
        )
        traveller_ids = list({assoc.traveller_id for assoc in associations})

    if not traveller_ids:
        raise HTTPException(
            status_code=400,
            detail="At least one target traveller ID or associated trip traveller is required.",
        )

    notification_id = f"NOTIF-{uuid4().hex[:10].upper()}"

    notification = NotificationRecord(
        notification_id=notification_id,
        trip_id=clean_trip_id,
        title=request.title,
        message=request.message,
        category=request.category,
        priority=request.priority,
        related_entity_id=request.related_entity_id,
        related_entity_type=request.related_entity_type,
    )

    db.add(notification)
    db.flush()

    recipients = []

    for traveller_id in traveller_ids:
        recipient = NotificationRecipientRecord(
            recipient_id=f"REC-{uuid4().hex[:10].upper()}",
            notification_id=notification_id,
            traveller_id=traveller_id,
            is_read=False,
            is_pinned=False,
            is_dismissed=False,
        )

        db.add(recipient)

        recipients.append({
            "traveller_id": traveller_id,
            "is_read": False,
        })

    db.commit()
    db.refresh(notification)

    return {
        "message": "Notification created successfully",
        "notification_id": notification.notification_id,
        "trip_id": notification.trip_id,
        "title": notification.title,
        "message": notification.message,
        "category": notification.category,
        "priority": notification.priority,
        "created_at": notification.created_at,
        "recipients": recipients,
    }


@app.get("/trips/{trip_id}/notifications")
def get_trip_notifications(trip_id: str, db: Session = Depends(get_db)):
    clean_trip_id = trip_id.strip()
    trip = db.query(TripRecord).filter_by(trip_id=clean_trip_id).first()

    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    notifications = (
        db.query(NotificationRecord)
        .filter_by(trip_id=clean_trip_id)
        .order_by(NotificationRecord.created_at.desc())
        .all()
    )

    return [
        {
            "notification_id": n.notification_id,
            "trip_id": n.trip_id,
            "title": n.title,
            "message": n.message,
            "category": n.category,
            "priority": n.priority,
            "created_at": n.created_at.isoformat() if n.created_at else None,
            "related_entity_id": n.related_entity_id,
            "related_entity_type": n.related_entity_type,
        }
        for n in notifications
    ]


@app.get("/travellers/{traveller_id}/notifications")
def get_notifications(
    traveller_id: str,
    include_dismissed: bool = False,
    db: Session = Depends(get_db),
):
    clean_traveller_id = traveller_id.strip()
    query = (
        db.query(NotificationRecord, NotificationRecipientRecord)
        .join(
            NotificationRecipientRecord,
            NotificationRecord.notification_id
            == NotificationRecipientRecord.notification_id,
        )
        .filter(NotificationRecipientRecord.traveller_id == clean_traveller_id)
    )

    if not include_dismissed:
        query = query.filter(
            NotificationRecipientRecord.is_dismissed.is_(False)
        )

    results = query.order_by(NotificationRecord.created_at.desc()).all()

    return [
        notification_response(notification, recipient)
        for notification, recipient in results
    ]


@app.get("/travellers/{traveller_id}/notifications/unread-count")
def get_unread_count(traveller_id: str, db: Session = Depends(get_db)):
    clean_traveller_id = traveller_id.strip()
    count = (
        db.query(NotificationRecipientRecord)
        .filter(
            NotificationRecipientRecord.traveller_id == clean_traveller_id,
            NotificationRecipientRecord.is_read.is_(False),
            NotificationRecipientRecord.is_dismissed.is_(False),
        )
        .count()
    )

    return {
        "traveller_id": clean_traveller_id,
        "unread_count": count,
    }


@app.patch("/travellers/{traveller_id}/notifications/{notification_id}/read")
def mark_notification_read(
    traveller_id: str,
    notification_id: str,
    db: Session = Depends(get_db),
):
    recipient = (
        db.query(NotificationRecipientRecord)
        .filter_by(
            traveller_id=traveller_id.strip(),
            notification_id=notification_id.strip(),
        )
        .first()
    )

    if not recipient:
        raise HTTPException(
            status_code=404,
            detail="Notification not found for this traveller",
        )

    recipient.is_read = True
    recipient.read_at = datetime.now(timezone.utc)
    db.commit()

    return {
        "message": "Notification marked as read",
        "notification_id": notification_id,
        "is_read": True,
    }


@app.patch("/travellers/{traveller_id}/notifications/read-all")
def mark_all_notifications_read(
    traveller_id: str,
    db: Session = Depends(get_db),
):
    recipients = (
        db.query(NotificationRecipientRecord)
        .filter(
            NotificationRecipientRecord.traveller_id == traveller_id.strip(),
            NotificationRecipientRecord.is_read.is_(False),
            NotificationRecipientRecord.is_dismissed.is_(False),
        )
        .all()
    )

    current_time = datetime.now(timezone.utc)

    for recipient in recipients:
        recipient.is_read = True
        recipient.read_at = current_time

    db.commit()

    return {
        "message": "All notifications marked as read",
        "updated_count": len(recipients),
    }


@app.patch("/travellers/{traveller_id}/notifications/{notification_id}/pin")
def update_notification_pin(
    traveller_id: str,
    notification_id: str,
    request: NotificationPinUpdate,
    db: Session = Depends(get_db),
):
    recipient = (
        db.query(NotificationRecipientRecord)
        .filter_by(
            traveller_id=traveller_id.strip(),
            notification_id=notification_id.strip(),
        )
        .first()
    )

    if not recipient:
        raise HTTPException(
            status_code=404,
            detail="Notification not found for this traveller",
        )

    recipient.is_pinned = request.is_pinned
    db.commit()

    return {
        "message": "Notification pin status updated",
        "notification_id": notification_id,
        "is_pinned": recipient.is_pinned,
    }


@app.patch("/travellers/{traveller_id}/notifications/{notification_id}/dismiss")
def dismiss_notification(
    traveller_id: str,
    notification_id: str,
    db: Session = Depends(get_db),
):
    recipient = (
        db.query(NotificationRecipientRecord)
        .filter_by(
            traveller_id=traveller_id.strip(),
            notification_id=notification_id.strip(),
        )
        .first()
    )

    if not recipient:
        raise HTTPException(
            status_code=404,
            detail="Notification not found for this traveller",
        )

    recipient.is_dismissed = True
    db.commit()

    return {
        "message": "Notification dismissed successfully",
        "notification_id": notification_id,
        "is_dismissed": True,
    }


# ==========================================
# COMPANY CONTROLLED DIVERGENCE ENDPOINTS
# ==========================================

Base.metadata.create_all(bind=engine)


class DivergenceSubgroupCreate(BaseModel):
    name: str
    category: Optional[str] = "sightseeing"
    leader_name: Optional[str] = None
    leader_role: Optional[str] = None
    leader_phone: Optional[str] = None
    activity_name: Optional[str] = None
    activity_description: Optional[str] = None
    activity_intensity: Optional[str] = "Moderate"
    location_name: Optional[str] = None
    location_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    start_time: Optional[str] = None
    expected_completion_time: Optional[str] = None
    planned_return_time: Optional[str] = None
    traveller_ids: List[str] = []


class DivergenceStatusUpdate(BaseModel):
    status: str
    note: Optional[str] = None


class DivergenceReassignRequest(BaseModel):
    target_subgroup_id: str


class DivergenceBroadcastRequest(BaseModel):
    title: str
    message: str
    priority: str = "important"


@app.get("/trips/{trip_id}/divergence", dependencies=[Depends(require_company_role)])
def get_trip_divergence(trip_id: str, db: Session = Depends(get_db)):
    try:
        return get_company_divergence_dashboard(db, trip_id)
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)


@app.post(
    "/trips/{trip_id}/divergence/subgroups",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_company_role)],
)
def create_trip_divergence_subgroup(
    trip_id: str,
    request: DivergenceSubgroupCreate,
    db: Session = Depends(get_db),
):
    try:
        return create_divergence_subgroup(db, trip_id, request.model_dump())
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)


@app.patch(
    "/trips/{trip_id}/divergence/subgroups/{subgroup_id}/status",
    dependencies=[Depends(require_company_role)],
)
def patch_trip_divergence_subgroup_status(
    trip_id: str,
    subgroup_id: str,
    request: DivergenceStatusUpdate,
    db: Session = Depends(get_db),
):
    try:
        return update_subgroup_status(db, trip_id, subgroup_id, request.status, request.note)
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)


@app.patch(
    "/trips/{trip_id}/divergence/travellers/{traveller_id}/reassign",
    dependencies=[Depends(require_company_role)],
)
def patch_trip_divergence_reassign_traveller(
    trip_id: str,
    traveller_id: str,
    request: DivergenceReassignRequest,
    db: Session = Depends(get_db),
):
    try:
        return reassign_traveller_subgroup(db, trip_id, traveller_id, request.target_subgroup_id)
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)


@app.post("/trips/{trip_id}/divergence/reset", dependencies=[Depends(require_company_role)])
def post_trip_divergence_reset(trip_id: str, db: Session = Depends(get_db)):
    try:
        return reset_divergence_statuses(db, trip_id)
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)


@app.post("/trips/{trip_id}/divergence/broadcast", dependencies=[Depends(require_company_role)])
def post_trip_divergence_broadcast(
    trip_id: str,
    request: DivergenceBroadcastRequest,
    db: Session = Depends(get_db),
):
    try:
        return broadcast_divergence_alert(
            db, trip_id, request.title, request.message, request.priority
        )
    except DivergenceServiceError as err:
        raise HTTPException(status_code=err.status_code, detail=err.message)
