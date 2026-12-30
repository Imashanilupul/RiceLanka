from pydantic import BaseModel


class IrrigationRecord(BaseModel):
    record_id: str
    record: str
    district_id: str
    district: str
    season_id: str
    season: str
    irrigation_system_id: str
    irrigation_system: str
    average_yield_kg_per_ha: float | None = None
    average_yield_bu_per_acre: float | None = None
    harvested_extent_ha: float | None = None
    harvested_extent_acres: int | None = None
    sown_extent_ha: float | None = None
    sown_extent_acres: int | None = None
    district_record_id: str | None = None
    source_id: str | None = None
    source: str | None = None
    source_url: str | None = None


class IrrigationType(BaseModel):
    irrigation_system_id: str
    irrigation_system: str
    record_count: int = 0
    district_count: int = 0
    season_count: int = 0
    average_yield_kg_per_ha: float | None = None
    average_yield_bu_per_acre: float | None = None
    harvested_extent_ha: float | None = None
    harvested_extent_acres: int | None = None
    sown_extent_ha: float | None = None
    sown_extent_acres: int | None = None


class IrrigationTypeComparison(IrrigationType):
    pass
