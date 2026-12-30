from pydantic import BaseModel, Field

from app.schemas.irrigation import IrrigationRecord


class DistrictRecord(BaseModel):
    record_id: str
    record: str
    district_id: str
    district: str
    season_id: str
    season: str
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
    sown_extent_ha: float | None = None
    net_harvested_extent_ha: float | None = None
    average_yield_bu_per_acre: float | None = None
    production_thousand_bushels: int | None = None
    dominant_irrigation_id: str | None = None
    dominant_irrigation: str | None = None
    source_id: str | None = None
    source: str | None = None
    source_url: str | None = None


class DistrictRecordDetail(DistrictRecord):
    irrigation_records: list[IrrigationRecord] = Field(default_factory=list)
