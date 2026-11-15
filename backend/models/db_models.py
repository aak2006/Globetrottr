
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import (
    Column,
    String,
    ForeignKey,
    Date,
    Integer,
    DateTime,
    Boolean,
    Float,
    UniqueConstraint,
    JSON
)

from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base

JSON_TYPE = JSON().with_variant(JSONB(), "postgresql")


class TripRecord(Base):
    __tablename__ = "trips"

    trip_id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    days = Column(JSON_TYPE, nullable=False)
    start_date = Column(Date, nullable=True)
    group_size = Column(Integer, nullable=True)

    options = relationship(
        "GeneratedOptionRecord",
        back_populates="trip",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    trip_travellers = relationship(
        "TripTravellerRecord",
        back_populates="trip",
        cascade="all, delete-orphan",
        passive_deletes=True
    )

    notifications = relationship(
        "NotificationRecord",
        back_populates="trip",
        cascade="all, delete-orphan",
        passive_deletes=True
    )


class GeneratedOptionRecord(Base):
    __tablename__ = "generated_options"

    __table_args__ = (
        UniqueConstraint(
            "trip_id",
            "style",
            name="unique_trip_option_style"
        ),
    )

    option_id = Column(String, primary_key=True, index=True)

    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    style = Column(String, nullable=False)
    status = Column(
        String,
        nullable=False,
        default="pending_approval",
        server_default="pending_approval"
    )
    summary = Column(String, nullable=False)
    days = Column(JSON_TYPE, nullable=False)

    trip = relationship("TripRecord", back_populates="options")


class TravellerPreferenceRecord(Base):
    __tablename__ = "traveller_preferences"

    traveller_id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=True)
    email = Column(String, nullable=True)

    interests = Column(JSON_TYPE, nullable=False, default=list)

    preferred_pace = Column(
        String,
        nullable=False,
        default="moderate",
        server_default="moderate"
    )

    activity_level = Column(
        String,
        nullable=False,
        default="medium",
        server_default="medium"
    )

    budget = Column(String, nullable=True)
    walking_preference = Column(String, nullable=True)
    rest_preference = Column(String, nullable=True)
    motion_sickness_sensitivity = Column(String, nullable=True)

    trip_associations = relationship(
        "TripTravellerRecord",
        back_populates="traveller",
        cascade="all, delete-orphan",
        passive_deletes=True
    )


class TripTravellerRecord(Base):
    __tablename__ = "trip_travellers"

    __table_args__ = (
        UniqueConstraint(
            "trip_id",
            "traveller_id",
            name="unique_trip_traveller"
        ),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)

    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    traveller_id = Column(
        String,
        ForeignKey("traveller_preferences.traveller_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    joined_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    trip = relationship("TripRecord", back_populates="trip_travellers")
    traveller = relationship(
        "TravellerPreferenceRecord",
        back_populates="trip_associations"
    )


class NotificationRecord(Base):
    __tablename__ = "notifications"

    notification_id = Column(String, primary_key=True, index=True)

    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False,
        index=True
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

    trip = relationship("TripRecord", back_populates="notifications")
    recipients = relationship(
        "NotificationRecipientRecord",
        back_populates="notification",
        cascade="all, delete-orphan",
        passive_deletes=True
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
        nullable=False,
        index=True
    )

    traveller_id = Column(String, nullable=False, index=True)

    is_read = Column(Boolean, default=False, nullable=False)
    is_pinned = Column(Boolean, default=False, nullable=False)
    is_dismissed = Column(Boolean, default=False, nullable=False)

    read_at = Column(DateTime(timezone=True), nullable=True)

    notification = relationship("NotificationRecord", back_populates="recipients")


class DivergenceSubgroupRecord(Base):
    __tablename__ = "divergence_subgroups"

    subgroup_id = Column(String, primary_key=True, index=True)
    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name = Column(String, nullable=False)
    category = Column(String, nullable=True)

    leader_name = Column(String, nullable=True)
    leader_role = Column(String, nullable=True)
    leader_phone = Column(String, nullable=True)

    activity_name = Column(String, nullable=True)
    activity_description = Column(String, nullable=True)
    activity_intensity = Column(String, nullable=True)

    location_name = Column(String, nullable=True)
    location_address = Column(String, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    start_time = Column(String, nullable=True)
    expected_completion_time = Column(String, nullable=True)
    planned_return_time = Column(String, nullable=True)
    status = Column(String, nullable=False, default="Diverged", server_default="Diverged")

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    assignments = relationship(
        "DivergenceAssignmentRecord",
        back_populates="subgroup",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class DivergenceAssignmentRecord(Base):
    __tablename__ = "divergence_assignments"

    __table_args__ = (
        UniqueConstraint(
            "trip_id",
            "traveller_id",
            name="unique_divergence_trip_traveller",
        ),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    trip_id = Column(
        String,
        ForeignKey("trips.trip_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    traveller_id = Column(
        String,
        ForeignKey("traveller_preferences.traveller_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    subgroup_id = Column(
        String,
        ForeignKey("divergence_subgroups.subgroup_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    subgroup = relationship("DivergenceSubgroupRecord", back_populates="assignments")
