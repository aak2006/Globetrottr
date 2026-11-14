from pydantic import BaseModel, Field
from typing import List, Literal


class NotificationCreate(BaseModel):
    title: str
    message: str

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

    # Explicit recipients for now
    target_traveller_ids: List[str] = Field(min_length=1)

    related_entity_id: str | None = None
    related_entity_type: str | None = None