from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class NotificationCreate(BaseModel):
    title: str = Field(min_length=1)
    message: str = Field(min_length=1)

    category: Literal[
        "trip_announcement",
        "itinerary_update",
        "group_update",
        "divergence_alert",
        "travel_alert"
    ]

    priority: Literal[
        "normal",
        "important",
        "urgent"
    ] = "normal"

    # Explicit recipients; if omitted, defaults to all travellers associated with the trip
    target_traveller_ids: Optional[List[str]] = None

    related_entity_id: Optional[str] = None
    related_entity_type: Optional[str] = None