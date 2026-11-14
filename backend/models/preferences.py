
from pydantic import BaseModel
from typing import List, Optional


class TravellerPreferences(BaseModel):
    traveller_id: str
    interests: List[str] = []
    preferred_pace: str = "balanced"
    budget: Optional[str] = None
    walking_preference: Optional[str] = None
    rest_preference: Optional[str] = None
    motion_sickness_sensitivity: Optional[str] = None
