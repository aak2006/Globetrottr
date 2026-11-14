from pydantic import BaseModel, Field
from typing import List, Optional, Literal, Union


class RoutePointInput(BaseModel):
    name: str = ""
    query: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class RoutePairRequest(BaseModel):
    origin: RoutePointInput
    destination: RoutePointInput
    sensitivity: Literal["low", "medium", "high"] = "medium"


class MultiStopRouteRequest(BaseModel):
    locations: List[RoutePointInput] = Field(min_length=2)
    optimize: bool = False
    sensitivity: Literal["low", "medium", "high"] = "medium"


class ScheduleIntegrationRequest(BaseModel):
    day_start_time: str = "09:00"
    buffer_minutes: int = Field(default=15, ge=0, le=180)
    optimize_order: bool = False
    apply_changes: bool = False


class RouteComfortRequest(BaseModel):
    origin: Union[str, RoutePointInput]
    destination: Union[str, RoutePointInput]
    sensitivity: Literal["low", "medium", "high"] = "medium"
    provider: Literal["osrm", "google"] = "osrm"
    elevation_provider: Optional[Literal["opentopo", "google"]] = None
    use_cache: bool = True


class ConfirmPlaceCoordinatesRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_name: Optional[str] = None
    place_id: Optional[str] = None
    address: Optional[str] = None
