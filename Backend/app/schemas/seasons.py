from pydantic import BaseModel, Field

from app.schemas.statistics import DistrictStatistic, NationalStatistic


class SeasonSummary(BaseModel):
    season_id: str
    season: str
    season_type: str | None = None
    cultivation_year: str | None = None
    national_record_count: int = 0
    district_record_count: int = 0
    district_count: int = 0
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
    sown_extent_ha: float | None = None


class SeasonDetail(SeasonSummary):
    national_statistics: NationalStatistic | None = None
    district_statistics: list[DistrictStatistic] = Field(default_factory=list)
