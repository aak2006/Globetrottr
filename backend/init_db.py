import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from database import Base, engine

from models.db_models import (
    TripRecord,
    GeneratedOptionRecord,
    TravellerPreferenceRecord,
    TripTravellerRecord,
    NotificationRecord,
    NotificationRecipientRecord
)

Base.metadata.create_all(bind=engine)

print("Database tables created successfully!")