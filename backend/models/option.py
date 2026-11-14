import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from pydantic import BaseModel, Field
from typing import List, Optional
from models.trip import Day


class GeneratedOption(BaseModel):
    option_id: str
    trip_id: str
    style: str
    status: str = "pending_approval"
    summary: str
    days: List[Day]


class OptionUpdate(BaseModel):
    summary: Optional[str] = Field(default=None, min_length=1)
    days: Optional[List[Day]] = Field(default=None, min_length=1)