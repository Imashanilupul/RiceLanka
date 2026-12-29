from pydantic import BaseModel, Field


class Variety(BaseModel):
    variety_id: str
    variety: str
    grain_shape_id: str | None = None
    grain_shape: str | None = None
    pericarp_colour_id: str | None = None
    pericarp_colour: str | None = None
    maturity_days: int | None = None
    release_year: int | None = None
    reported_yield_t_per_ha: float | None = None
    recommended_for: str | None = None
    widely_cultivated_in: list[str] = Field(default_factory=list)
    widely_cultivated_in_ids: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    source_urls: list[str] = Field(default_factory=list)
