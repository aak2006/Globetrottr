
from pydantic import BaseModel
from typing import List, Optional, Literal
from datetime import date


class Location(BaseModel):
    name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class Activity(BaseModel):
    activity_id: str
    name: str
    description: str
    location: Location
    duration: int
    category: str

    is_fixed: bool = False
    is_optional: bool = False

    walking_level: Literal[
        "easy",
        "moderate",
        "strenuous"
    ] = "moderate"

    start_time: Optional[str] = None
    end_time: Optional[str] = None


class Day(BaseModel):
    day_number: int
    activities: List[Activity]


# Request model: data received from the frontend
class TripCreate(BaseModel):
    title: str
    destination: str
    days: List[Day]
    start_date: Optional[date] = None
    group_size: Optional[int] = None


# Saved trip model: includes backend-generated ID
class Trip(BaseModel):
    trip_id: str
    title: str
    destination: str
    days: List[Day]
    start_date: Optional[date] = None
    group_size: Optional[int] = None
