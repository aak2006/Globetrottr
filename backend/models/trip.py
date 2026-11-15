
from pydantic import BaseModel, Field, model_validator
from typing import List, Optional, Literal
from datetime import date


class Location(BaseModel):
    name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class Activity(BaseModel):
    activity_id: str = Field(min_length=1)
    name: str = Field(min_length=1)
    description: str = ""
    location: Optional[Location] = None
    duration: Optional[int] = Field(default=None, gt=0)
    category: str = Field(default="sightseeing", min_length=1)

    interest_tags: List[str] = Field(default_factory=list)

    is_fixed: bool = False
    is_optional: bool = False

    walking_level: Literal[
        "easy",
        "moderate",
        "strenuous"
    ] = "moderate"

    start_time: Optional[str] = None
    end_time: Optional[str] = None

    @model_validator(mode="after")
    def validate_fixed_not_optional(self):
        if self.is_fixed and self.is_optional:
            self.is_optional = False
        return self


class Day(BaseModel):
    day_number: int = Field(ge=1)
    activities: List[Activity]


class TripCreate(BaseModel):
    title: str = Field(min_length=1)
    destination: str = Field(min_length=1)
    days: List[Day] = Field(min_length=1)
    start_date: Optional[date] = None
    group_size: Optional[int] = Field(default=None, ge=1)
    duration_days: Optional[int] = Field(default=None, ge=1)
    overview: Optional[str] = None
    notes: List[str] = Field(default_factory=list)
    preferences: List[str] = Field(default_factory=list)
    accommodation: List[str] = Field(default_factory=list)
    transport: List[str] = Field(default_factory=list)


class TripUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1)
    destination: Optional[str] = Field(default=None, min_length=1)
    days: Optional[List[Day]] = Field(default=None, min_length=1)
    start_date: Optional[date] = None
    group_size: Optional[int] = Field(default=None, ge=1)
    duration_days: Optional[int] = Field(default=None, ge=1)
    overview: Optional[str] = None
    notes: Optional[List[str]] = None
    preferences: Optional[List[str]] = None
    accommodation: Optional[List[str]] = None
    transport: Optional[List[str]] = None


class Trip(BaseModel):
    trip_id: str
    title: str
    destination: str
    days: List[Day]
    start_date: Optional[date] = None
    group_size: Optional[int] = None
    duration_days: Optional[int] = None
    overview: Optional[str] = None
    notes: List[str] = Field(default_factory=list)
    preferences: List[str] = Field(default_factory=list)
    accommodation: List[str] = Field(default_factory=list)
    transport: List[str] = Field(default_factory=list)
