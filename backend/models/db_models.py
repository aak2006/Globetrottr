from sqlalchemy import (
    Column, String, ForeignKey, Date, Integer,
    DateTime, Boolean, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from database import Base


class TripRecord(Base):
    __tablename__ = "trips"

    trip_id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    days = Column(JSONB, nullable=False)

    start_date = Column(Date, nullable=True)
    group_size = Column(Integer, nullable=True)


class GeneratedOptionRecord(Base):
    __tablename__ = "generated_options"

    option_id = Column(String, primary_key=True, index=True)
    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False
    )
    style = Column(String, nullable=False)
    status = Column(String, default="pending_approval")
    summary = Column(String, nullable=False)
    days = Column(JSONB, nullable=False)


class TravellerPreferenceRecord(Base):
    __tablename__ = "traveller_preferences"

    traveller_id = Column(String, primary_key=True, index=True)
    interests = Column(JSONB, nullable=False, default=list)
    preferred_pace = Column(String, nullable=False, default="balanced")
    budget = Column(String, nullable=True)
    walking_preference = Column(String, nullable=True)
    rest_preference = Column(String, nullable=True)
    motion_sickness_sensitivity = Column(String, nullable=True)


class NotificationRecord(Base):
    __tablename__ = "notifications"

    notification_id = Column(String, primary_key=True, index=True)

    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False
    )

    title = Column(String, nullable=False)
    message = Column(String, nullable=False)
    category = Column(String, nullable=False)
    priority = Column(String, nullable=False, default="normal")

    created_by = Column(String, nullable=True)

    related_entity_id = Column(String, nullable=True)
    related_entity_type = Column(String, nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )


class NotificationRecipientRecord(Base):
    __tablename__ = "notification_recipients"

    __table_args__ = (
        UniqueConstraint(
            "notification_id",
            "traveller_id",
            name="unique_notification_recipient"
        ),
    )

    recipient_id = Column(String, primary_key=True, index=True)

    notification_id = Column(
        String,
        ForeignKey("notifications.notification_id", ondelete="CASCADE"),
        nullable=False
    )

    traveller_id = Column(String, nullable=False, index=True)

    is_read = Column(Boolean, default=False, nullable=False)
    is_pinned = Column(Boolean, default=False, nullable=False)
    is_dismissed = Column(Boolean, default=False, nullable=False)

    read_at = Column(DateTime(timezone=True), nullable=True)