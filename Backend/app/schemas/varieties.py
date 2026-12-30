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


class FilterOption(BaseModel):
    id: str
    name: str


class NumericRange(BaseModel):
    min: float | None = None
    max: float | None = None


class VarietyFilters(BaseModel):
    districts: list[FilterOption] = Field(default_factory=list)
    grain_shapes: list[FilterOption] = Field(default_factory=list)
    pericarp_colours: list[FilterOption] = Field(default_factory=list)
    recommended_for: list[str] = Field(default_factory=list)
    maturity_days: NumericRange = Field(default_factory=NumericRange)
    release_years: NumericRange = Field(default_factory=NumericRange)
    reported_yield_t_per_ha: NumericRange = Field(default_factory=NumericRange)
