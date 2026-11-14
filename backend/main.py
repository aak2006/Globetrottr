
from uuid import uuid4
from datetime import datetime, timezone
from typing import List, Dict

from fastapi import FastAPI, HTTPException, status
from pydantic import BaseModel

from database import SessionLocal

from models.trip import TripCreate
from models.preferences import TravellerPreferences
from models.recommendation import GeneratedData
from models.notification import NotificationCreate

from models.db_models import (
    TripRecord,
    GeneratedOptionRecord,
    TravellerPreferenceRecord,
    NotificationRecord,
    NotificationRecipientRecord
)

from services.recommendation import recommend_for_group


app = FastAPI(title="Globetrottr API")


# ==========================================
# REQUEST MODELS
# ==========================================

class GroupRecommendationInput(BaseModel):
    individual_scores: List[Dict[str, float]]


class NotificationPinUpdate(BaseModel):
    is_pinned: bool


# ==========================================
# BASIC APIs
# ==========================================

@app.get("/")
def home():
    return {"message": "Welcome to Globetrottr!"}


@app.get("/health")
def health():
    return {"status": "ok"}


# ==========================================
# TRIP APIs
# ==========================================

@app.post("/trips", status_code=status.HTTP_201_CREATED)
def create_trip(trip: TripCreate):

    with SessionLocal() as db:

        trip_id = f"TRIP-{uuid4().hex[:8].upper()}"

        while db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first():
            trip_id = f"TRIP-{uuid4().hex[:8].upper()}"

        trip_data = trip.model_dump(mode="json")

        new_trip = TripRecord(
            trip_id=trip_id,
            title=trip.title,
            destination=trip.destination,
            days=trip_data["days"],
            start_date=trip.start_date,
            group_size=trip.group_size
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
            "group_size": new_trip.group_size
        }


@app.get("/trips")
def get_all_trips():

    with SessionLocal() as db:

        all_trips = db.query(TripRecord).all()
        result = []

        for trip in all_trips:

            options = db.query(
                GeneratedOptionRecord
            ).filter_by(
                trip_id=trip.trip_id
            ).all()

            option_counts = {
                "pending_approval": 0,
                "approved": 0,
                "rejected": 0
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
                "start_date": trip.start_date,
                "group_size": trip.group_size
            })

        return result


@app.get("/trips/{trip_id}")
def get_trip(trip_id: str):

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        return {
            "trip_id": trip.trip_id,
            "title": trip.title,
            "destination": trip.destination,
            "days": trip.days,
            "start_date": trip.start_date,
            "group_size": trip.group_size
        }


# ==========================================
# ITINERARY GENERATION
# ==========================================

@app.post("/trips/{trip_id}/generate")
def generate_options(trip_id: str):

    with SessionLocal() as db:

        master_trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not master_trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        styles = {
            "relaxed": "A comfortable itinerary with more rest time.",
            "balanced": "A mix of sightseeing and relaxation.",
            "adventure": "An activity-focused itinerary."
        }

        options = []

        for style, summary in styles.items():

            option_id = f"{trip_id}_{style}"

            existing_option = db.query(
                GeneratedOptionRecord
            ).filter_by(
                option_id=option_id
            ).first()

            if existing_option:
                option = existing_option
            else:
                option = GeneratedOptionRecord(
                    option_id=option_id,
                    trip_id=trip_id,
                    style=style,
                    status="pending_approval",
                    summary=summary,
                    days=master_trip.days
                )

                db.add(option)

            options.append(option)

        db.commit()

        return {
            "message": "Three itinerary options generated successfully",
            "options": [
                {
                    "option_id": option.option_id,
                    "trip_id": option.trip_id,
                    "style": option.style,
                    "status": option.status,
                    "summary": option.summary
                }
                for option in options
            ]
        }


@app.get("/trips/{trip_id}/options")
def get_trip_options(trip_id: str):

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        options = db.query(
            GeneratedOptionRecord
        ).filter_by(
            trip_id=trip_id
        ).all()

        return [
            {
                "option_id": option.option_id,
                "trip_id": option.trip_id,
                "style": option.style,
                "status": option.status,
                "summary": option.summary,
                "days": option.days
            }
            for option in options
        ]


@app.get("/trips/{trip_id}/options/{option_id}")
def get_single_option(trip_id: str, option_id: str):

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        option = db.query(
            GeneratedOptionRecord
        ).filter_by(
            trip_id=trip_id,
            option_id=option_id
        ).first()

        if not option:
            raise HTTPException(
                status_code=404,
                detail="Option not found"
            )

        return {
            "option_id": option.option_id,
            "trip_id": option.trip_id,
            "style": option.style,
            "status": option.status,
            "summary": option.summary,
            "days": option.days
        }


# ==========================================
# OPTION APPROVAL AND REJECTION
# ==========================================

def update_option_status(trip_id: str, option_id: str, new_status: str):

    if new_status not in ["approved", "rejected"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid option status"
        )

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        option = db.query(
            GeneratedOptionRecord
        ).filter_by(
            trip_id=trip_id,
            option_id=option_id
        ).first()

        if not option:
            raise HTTPException(
                status_code=404,
                detail="Option not found"
            )

        if option.status != "pending_approval":
            raise HTTPException(
                status_code=400,
                detail="Option is not pending approval"
            )

        option.status = new_status

        db.commit()
        db.refresh(option)

        return {
            "message": f"Option {new_status} successfully",
            "option_id": option.option_id,
            "status": option.status,
            "summary": option.summary,
            "days": option.days
        }


@app.put("/trips/{trip_id}/options/{option_id}/approve")
def approve_option(trip_id: str, option_id: str):

    return update_option_status(
        trip_id,
        option_id,
        "approved"
    )


@app.put("/trips/{trip_id}/options/{option_id}/reject")
def reject_option(trip_id: str, option_id: str):

    return update_option_status(
        trip_id,
        option_id,
        "rejected"
    )


# ==========================================
# TRAVELLER PREFERENCES
# ==========================================

@app.put("/travellers/{traveller_id}/preferences")
def save_traveller_preferences(
    traveller_id: str,
    preferences: TravellerPreferences
):

    if traveller_id != preferences.traveller_id:
        raise HTTPException(
            status_code=400,
            detail="Traveller ID in URL and request body must match"
        )

    with SessionLocal() as db:

        record = db.query(
            TravellerPreferenceRecord
        ).filter_by(
            traveller_id=traveller_id
        ).first()

        if not record:
            record = TravellerPreferenceRecord(
                traveller_id=traveller_id
            )
            db.add(record)

        record.interests = preferences.interests
        record.preferred_pace = preferences.preferred_pace
        record.budget = preferences.budget
        record.walking_preference = preferences.walking_preference
        record.rest_preference = preferences.rest_preference
        record.motion_sickness_sensitivity = (
            preferences.motion_sickness_sensitivity
        )

        db.commit()
        db.refresh(record)

        return {
            "message": "Traveller preferences saved successfully",
            "preferences": {
                "traveller_id": record.traveller_id,
                "interests": record.interests,
                "preferred_pace": record.preferred_pace,
                "budget": record.budget,
                "walking_preference": record.walking_preference,
                "rest_preference": record.rest_preference,
                "motion_sickness_sensitivity": (
                    record.motion_sickness_sensitivity
                )
            }
        }


@app.get("/travellers/{traveller_id}/preferences")
def get_traveller_preferences(traveller_id: str):

    with SessionLocal() as db:

        record = db.query(
            TravellerPreferenceRecord
        ).filter_by(
            traveller_id=traveller_id
        ).first()

        if not record:
            raise HTTPException(
                status_code=404,
                detail="Traveller preferences not found"
            )

        return {
            "traveller_id": record.traveller_id,
            "interests": record.interests,
            "preferred_pace": record.preferred_pace,
            "budget": record.budget,
            "walking_preference": record.walking_preference,
            "rest_preference": record.rest_preference,
            "motion_sickness_sensitivity": (
                record.motion_sickness_sensitivity
            )
        }


# ==========================================
# GROUP RECOMMENDATION
# ==========================================

@app.post("/trips/{trip_id}/recommend")
def recommend_trip(
    trip_id: str,
    request: GroupRecommendationInput
):

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        options = db.query(
            GeneratedOptionRecord
        ).filter_by(
            trip_id=trip_id
        ).all()

        if len(options) != 3:
            raise HTTPException(
                status_code=400,
                detail="Three generated itinerary options are required"
            )

        if any(option.status != "approved" for option in options):
            raise HTTPException(
                status_code=400,
                detail="All three itinerary options must be approved before recommendations"
            )

        generated_data = GeneratedData(
            trip_id=trip_id,
            options=[
                {
                    "option_id": option.option_id,
                    "trip_id": option.trip_id,
                    "style": option.style,
                    "status": option.status,
                    "summary": option.summary,
                    "days": option.days
                }
                for option in options
            ]
        )

        try:
            result = recommend_for_group(
                generated_data,
                request.individual_scores
            )

            return result.model_dump()

        except ValueError as error:
            raise HTTPException(
                status_code=400,
                detail=str(error)
            )


# ==========================================
# NOTIFICATION HELPER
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
        "related_entity_type": notification.related_entity_type
    }


# ==========================================
# CREATE NOTIFICATION
# ==========================================

@app.post(
    "/trips/{trip_id}/notifications",
    status_code=status.HTTP_201_CREATED
)
def create_notification(
    trip_id: str,
    request: NotificationCreate
):

    with SessionLocal() as db:

        trip = db.query(TripRecord).filter_by(
            trip_id=trip_id
        ).first()

        if not trip:
            raise HTTPException(
                status_code=404,
                detail="Trip not found"
            )

        traveller_ids = list(set(request.target_traveller_ids))

        notification_id = f"NOTIF-{uuid4().hex[:10].upper()}"

        notification = NotificationRecord(
            notification_id=notification_id,
            trip_id=trip_id,
            title=request.title,
            message=request.message,
            category=request.category,
            priority=request.priority,
            related_entity_id=request.related_entity_id,
            related_entity_type=request.related_entity_type
        )

        db.add(notification)

        # FIX: Save the parent notification before inserting recipients.
        # flush() sends the INSERT to PostgreSQL without committing yet.
        db.flush()

        recipients = []

        for traveller_id in traveller_ids:

            recipient = NotificationRecipientRecord(
                recipient_id=f"REC-{uuid4().hex[:10].upper()}",
                notification_id=notification_id,
                traveller_id=traveller_id,
                is_read=False,
                is_pinned=False,
                is_dismissed=False
            )

            db.add(recipient)

            recipients.append({
                "traveller_id": traveller_id,
                "is_read": False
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
            "recipients": recipients
        }


# ==========================================
# GET TRAVELLER NOTIFICATIONS
# ==========================================

@app.get("/travellers/{traveller_id}/notifications")
def get_notifications(
    traveller_id: str,
    include_dismissed: bool = False
):

    with SessionLocal() as db:

        query = db.query(
            NotificationRecord,
            NotificationRecipientRecord
        ).join(
            NotificationRecipientRecord,
            NotificationRecord.notification_id ==
            NotificationRecipientRecord.notification_id
        ).filter(
            NotificationRecipientRecord.traveller_id == traveller_id
        )

        if not include_dismissed:
            query = query.filter(
                NotificationRecipientRecord.is_dismissed.is_(False)
            )

        results = query.order_by(
            NotificationRecord.created_at.desc()
        ).all()

        return [
            notification_response(notification, recipient)
            for notification, recipient in results
        ]


# ==========================================
# UNREAD COUNT
# ==========================================

@app.get("/travellers/{traveller_id}/notifications/unread-count")
def get_unread_count(traveller_id: str):

    with SessionLocal() as db:

        count = db.query(
            NotificationRecipientRecord
        ).filter(
            NotificationRecipientRecord.traveller_id == traveller_id,
            NotificationRecipientRecord.is_read.is_(False),
            NotificationRecipientRecord.is_dismissed.is_(False)
        ).count()

        return {
            "traveller_id": traveller_id,
            "unread_count": count
        }


# ==========================================
# MARK ONE NOTIFICATION AS READ
# ==========================================

@app.patch(
    "/travellers/{traveller_id}/notifications/{notification_id}/read"
)
def mark_notification_read(
    traveller_id: str,
    notification_id: str
):

    with SessionLocal() as db:

        recipient = db.query(
            NotificationRecipientRecord
        ).filter_by(
            traveller_id=traveller_id,
            notification_id=notification_id
        ).first()

        if not recipient:
            raise HTTPException(
                status_code=404,
                detail="Notification not found for this traveller"
            )

        recipient.is_read = True
        recipient.read_at = datetime.now(timezone.utc)

        db.commit()

        return {
            "message": "Notification marked as read",
            "notification_id": notification_id,
            "is_read": True
        }


# ==========================================
# MARK ALL NOTIFICATIONS AS READ
# ==========================================

@app.patch(
    "/travellers/{traveller_id}/notifications/read-all"
)
def mark_all_notifications_read(traveller_id: str):

    with SessionLocal() as db:

        recipients = db.query(
            NotificationRecipientRecord
        ).filter(
            NotificationRecipientRecord.traveller_id == traveller_id,
            NotificationRecipientRecord.is_read.is_(False),
            NotificationRecipientRecord.is_dismissed.is_(False)
        ).all()

        current_time = datetime.now(timezone.utc)

        for recipient in recipients:
            recipient.is_read = True
            recipient.read_at = current_time

        db.commit()

        return {
            "message": "All notifications marked as read",
            "updated_count": len(recipients)
        }


# ==========================================
# PIN OR UNPIN NOTIFICATION
# ==========================================

@app.patch(
    "/travellers/{traveller_id}/notifications/{notification_id}/pin"
)
def update_notification_pin(
    traveller_id: str,
    notification_id: str,
    request: NotificationPinUpdate
):

    with SessionLocal() as db:

        recipient = db.query(
            NotificationRecipientRecord
        ).filter_by(
            traveller_id=traveller_id,
            notification_id=notification_id
        ).first()

        if not recipient:
            raise HTTPException(
                status_code=404,
                detail="Notification not found for this traveller"
            )

        recipient.is_pinned = request.is_pinned

        db.commit()

        return {
            "message": "Notification pin status updated",
            "notification_id": notification_id,
            "is_pinned": recipient.is_pinned
        }


# ==========================================
# DISMISS NOTIFICATION
# ==========================================

@app.patch(
    "/travellers/{traveller_id}/notifications/{notification_id}/dismiss"
)
def dismiss_notification(
    traveller_id: str,
    notification_id: str
):

    with SessionLocal() as db:

        recipient = db.query(
            NotificationRecipientRecord
        ).filter_by(
            traveller_id=traveller_id,
            notification_id=notification_id
        ).first()

        if not recipient:
            raise HTTPException(
                status_code=404,
                detail="Notification not found for this traveller"
            )

        recipient.is_dismissed = True

        db.commit()

        return {
            "message": "Notification dismissed successfully",
            "notification_id": notification_id,
            "is_dismissed": True
        }

