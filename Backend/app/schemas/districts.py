from pydantic import BaseModel, Field

from app.schemas.irrigation import IrrigationRecord
from app.schemas.records import DistrictRecord
from app.schemas.varieties import Variety


class DistrictSummary(BaseModel):
    district_id: str
    district: str
    province_id: str | None = None
    province: str | None = None
    record_count: int = 0
    latest_season: str | None = None
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
    sown_extent_ha: float | None = None
    dominant_irrigation: str | None = None


class DistrictDetail(DistrictSummary):
    records: list[DistrictRecord] = Field(default_factory=list)
    irrigation_records: list[IrrigationRecord] = Field(default_factory=list)
    varieties: list[Variety] = Field(default_factory=list)
