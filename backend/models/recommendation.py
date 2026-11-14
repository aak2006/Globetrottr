
from pydantic import BaseModel, Field
from typing import List, Literal


class RecommendationActivity(BaseModel):
    activity_id: str
    name: str
    category: str


class RecommendationDay(BaseModel):
    day_number: int
    activities: List[RecommendationActivity]


class RecommendationOption(BaseModel):
    option_id: str
    trip_id: str
    style: Literal["relaxed", "balanced", "adventure"]
    status: str
    summary: str
    days: List[RecommendationDay]


class GeneratedData(BaseModel):
    trip_id: str
    options: List[RecommendationOption]


class RecommendationPreferences(BaseModel):
    interests: List[str] = Field(default_factory=list)
    activity_level: str
    preferred_pace: str


class MasterActivity(BaseModel):
    activity_id: str
    category: str
    interest_tags: List[str] = Field(default_factory=list)
    intensity: str


class MasterData(BaseModel):
    activities: List[MasterActivity]


class RecommendationRequest(BaseModel):
    generated_data: GeneratedData
    preferences: RecommendationPreferences
    master_data: MasterData


class ItineraryScores(BaseModel):
    relaxed: float = Field(ge=0, le=100)
    balanced: float = Field(ge=0, le=100)
    adventure: float = Field(ge=0, le=100)


class RecommendationResponse(BaseModel):
    recommended_itinerary_id: str
    recommended_style: Literal["relaxed", "balanced", "adventure"]
    match_score: float = Field(ge=0, le=100)
    explanation: str
    all_scores: ItineraryScores
