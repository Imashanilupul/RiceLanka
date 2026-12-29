from pydantic import BaseModel


class DashboardSummary(BaseModel):
    season: str
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
    sown_extent_ha: float | None = None


class NationalTrend(BaseModel):
    season: str
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None


class DistrictRanking(BaseModel):
    district: str
    production_mt: float | None = None
    average_yield_kg_per_ha: float | None = None
    harvested_extent_ha: float | None = None
