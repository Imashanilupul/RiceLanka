from pydantic import BaseModel, Field


class GraphOverview(BaseModel):
    class_count: int = 0
    property_count: int = 0
    individual_count: int = 0
    relation_count: int = 0
    property_types: dict[str, int] = Field(default_factory=dict)


class GraphClass(BaseModel):
    class_id: str
    label: str
    description: str | None = None
    uri: str
    parent_ids: list[str] = Field(default_factory=list)
    parent_labels: list[str] = Field(default_factory=list)
    instance_count: int = 0
    property_count: int = 0


class GraphProperty(BaseModel):
    property_id: str
    label: str
    description: str | None = None
    uri: str
    property_type: str | None = None
    domain_ids: list[str] = Field(default_factory=list)
    domain_labels: list[str] = Field(default_factory=list)
    range_ids: list[str] = Field(default_factory=list)
    range_labels: list[str] = Field(default_factory=list)
    usage_count: int = 0


class GraphIndividual(BaseModel):
    individual_id: str
    label: str
    description: str | None = None
    uri: str
    type_ids: list[str] = Field(default_factory=list)
    type_labels: list[str] = Field(default_factory=list)
    primary_type_id: str | None = None
    primary_type: str | None = None
    outgoing_relation_count: int = 0
    incoming_relation_count: int = 0
    relation_count: int = 0


class GraphRelation(BaseModel):
    relation_id: str
    source_id: str
    source: str
    source_type_id: str | None = None
    source_type: str | None = None
    property_id: str
    property: str
    target_id: str
    target: str
    target_type_id: str | None = None
    target_type: str | None = None


class GraphVisualizationNode(BaseModel):
    id: str
    label: str
    node_type: str
    group: str
    group_label: str | None = None
    uri: str
    description: str | None = None
    instance_count: int | None = None


class GraphVisualizationEdge(BaseModel):
    id: str
    source: str
    target: str
    label: str
    property_id: str
    edge_type: str


class GraphVisualizationStats(BaseModel):
    node_count: int = 0
    edge_count: int = 0
    class_count: int = 0
    individual_count: int = 0
    relation_count: int = 0


class GraphVisualization(BaseModel):
    mode: str = "full"
    nodes: list[GraphVisualizationNode] = Field(default_factory=list)
    edges: list[GraphVisualizationEdge] = Field(default_factory=list)
    stats: GraphVisualizationStats = Field(
        default_factory=GraphVisualizationStats
    )
