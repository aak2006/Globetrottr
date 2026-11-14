from database import Base, engine

from models.db_models import (
    TripRecord,
    GeneratedOptionRecord,
    TravellerPreferenceRecord,
    NotificationRecord,
    NotificationRecipientRecord
)

Base.metadata.create_all(bind=engine)

print("Database tables created successfully!")