
from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class TravellerPreferences(BaseModel):
    traveller_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    trip_id: Optional[str] = None

    interests: List[str] = Field(default_factory=list)

    preferred_pace: Literal[
        "slow",
        "relaxed",
        "moderate",
        "balanced",
        "fast",
        "adventure"
    ] = "moderate"

    activity_level: Literal[
        "low",
        "moderate",
        "medium",
        "high"
    ] = "medium"

    budget: Optional[str] = None
    walking_preference: Optional[str] = None
    rest_preference: Optional[str] = None
    motion_sickness_sensitivity: Optional[str] = None


class TravellerCreate(BaseModel):
    traveller_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    trip_id: Optional[str] = None
    interests: List[str] = Field(default_factory=list)
    preferred_pace: Literal[
        "slow",
        "relaxed",
        "moderate",
        "balanced",
        "fast",
        "adventure"
    ] = "moderate"
    activity_level: Literal[
        "low",
        "moderate",
        "medium",
        "high"
    ] = "medium"
    budget: Optional[str] = None
    walking_preference: Optional[str] = None
    rest_preference: Optional[str] = None
    motion_sickness_sensitivity: Optional[str] = None


class TripTravellerAssociate(BaseModel):
    traveller_id: str = Field(min_length=1)
    name: Optional[str] = None
    email: Optional[str] = None
    interests: Optional[List[str]] = None
    preferred_pace: Optional[Literal[
        "slow",
        "relaxed",
        "moderate",
        "balanced",
        "fast",
        "adventure"
    ]] = None
    activity_level: Optional[Literal[
        "low",
        "moderate",
        "medium",
        "high"
    ]] = None
    budget: Optional[str] = None
    walking_preference: Optional[str] = None
    rest_preference: Optional[str] = None
    motion_sickness_sensitivity: Optional[str] = None
