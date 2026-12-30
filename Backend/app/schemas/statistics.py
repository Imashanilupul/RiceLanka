from pydantic import BaseModel, Field


class NationalStatistic(BaseModel):
    record_id: str
    record: str
    season_id: str
    season: str
    season_type: str | None = None
    cultivation_year: str | None = None
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
    net_harvested_extent_ha: float | None = None
    sown_extent_ha: float | None = None
    source_id: str | None = None
    source: str | None = None
    source_url: str | None = None


class DistrictStatistic(BaseModel):
    record_id: str
    record: str
    district_id: str
    district: str
    province_id: str | None = None
    province: str | None = None
    season_id: str
    season: str
    season_type: str | None = None
    cultivation_year: str | None = None
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    average_yield_bu_per_acre: float | None = None
    harvested_extent_ha: float | None = None
    harvested_extent_acres: int | None = None
    net_harvested_extent_ha: float | None = None
    net_harvested_extent_acres: int | None = None
    sown_extent_ha: float | None = None
    sown_extent_acres: int | None = None
    production_thousand_bushels: int | None = None
    dominant_irrigation_id: str | None = None
    dominant_irrigation: str | None = None
    source_id: str | None = None
    source: str | None = None
    source_url: str | None = None


class StatisticsOverview(BaseModel):
    national: list[NationalStatistic] = Field(default_factory=list)
    districts: list[DistrictStatistic] = Field(default_factory=list)
