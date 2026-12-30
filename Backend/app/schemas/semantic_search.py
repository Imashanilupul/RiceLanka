from pydantic import BaseModel, Field


class SemanticSearchResult(BaseModel):
    entity_id: str
    label: str
    entity_type: str
    ontology_type: str | None = None
    type_label: str | None = None
    description: str | None = None
    uri: str
    matched_on: list[str] = Field(default_factory=list)
    score: float = 0.0


class SemanticSearchResponse(BaseModel):
    query: str
    entity_type: str | None = None
    total: int = 0
    facets: dict[str, int] = Field(default_factory=dict)
    results: list[SemanticSearchResult] = Field(default_factory=list)


class SemanticSearchSuggestion(BaseModel):
    entity_id: str
    label: str
    entity_type: str
    ontology_type: str | None = None
    uri: str


class DiscoveredValue(BaseModel):
    value: str
    label: str | None = None
    value_id: str | None = None
    is_resource: bool = False
    ontology_type: str | None = None
    ontology_type_label: str | None = None


class DiscoveredProperty(BaseModel):
    property_id: str
    property: str
    direction: str
    values: list[DiscoveredValue] = Field(default_factory=list)


class SemanticDiscovery(BaseModel):
    entity_id: str
    label: str
    entity_type: str | None = None
    ontology_types: list[str] = Field(default_factory=list)
    type_labels: list[str] = Field(default_factory=list)
    description: str | None = None
    uri: str
    properties: list[DiscoveredProperty] = Field(default_factory=list)


class OntologyClassInfo(BaseModel):
    class_id: str
    label: str
    description: str | None = None
    parent_ids: list[str] = Field(default_factory=list)
    parent_labels: list[str] = Field(default_factory=list)


class OntologyPropertyInfo(BaseModel):
    property_id: str
    label: str
    description: str | None = None
    property_type: str | None = None
    domain_ids: list[str] = Field(default_factory=list)
    domain_labels: list[str] = Field(default_factory=list)
    range_ids: list[str] = Field(default_factory=list)
    range_labels: list[str] = Field(default_factory=list)


class OntologySchema(BaseModel):
    classes: list[OntologyClassInfo] = Field(default_factory=list)
    properties: list[OntologyPropertyInfo] = Field(default_factory=list)
