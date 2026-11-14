from pydantic import BaseModel
from typing import List
from models.trip import Day


class GeneratedOption(BaseModel):
    option_id: str
    trip_id: str
    style: str
    status: str = "pending_approval"
    summary: str
    days: List[Day]