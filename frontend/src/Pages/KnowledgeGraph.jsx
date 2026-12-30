import { useEffect, useMemo, useState } from "react";

import {
  getGraphOverview,
  getGraphClasses,
  getGraphProperties,
  getGraphIndividuals,
  getGraphRelations,
  getGraphVisualization,
} from "@/services/graphService";

import SummaryCard from "@/components/SummaryCard";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Network,
  Layers,
  Filter,
  Sprout,
  RefreshCw,
  AlertCircle,
  Search,
  X,
  ChartNoAxesCombined,
} from "lucide-react";

const GRAPH_WIDTH = 1000;
const GRAPH_HEIGHT = 620;

const EMPTY_OVERVIEW = {
  class_count: 0,
  property_count: 0,
  individual_count: 0,
  relation_count: 0,
  property_types: {},
};

const PROPERTY_TYPE_OPTIONS = [
  { value: "all", label: "All Property Types" },
  { value: "ObjectProperty", label: "Object Property" },
  { value: "DatatypeProperty", label: "Datatype Property" },
  { value: "AnnotationProperty", label: "Annotation Property" },
];

const PROPERTY_TYPE_META = {
  ObjectProperty: {
    label: "Object Property",
    badge: "bg-blue-50 text-blue-800",
  },
  DatatypeProperty: {
    label: "Datatype Property",
    badge: "bg-green-50 text-green-800",
  },
  AnnotationProperty: {
    label: "Annotation Property",
    badge: "bg-amber-50 text-amber-800",
  },
};

const EDGE_STYLES = {
  relation: {
    stroke: "#4B8B3B",
    opacity: 0.42,
    width: 1.4,
    dash: "0",
  },
  subclass: {
    stroke: "#64748B",
    opacity: 0.5,
    width: 1.2,
    dash: "5 4",
  },
  property: {
    stroke: "#2563EB",
    opacity: 0.38,
    width: 1.3,
    dash: "4 4",
  },
  instance_of: {
    stroke: "#D97706",
    opacity: 0.16,
    width: 1,
    dash: "2 3",
  },
};

const INDIVIDUAL_COLOR_PALETTE = [
  "#2F855A",
  "#3B82F6",
  "#7C3AED",
  "#D97706",
  "#0D9488",
  "#BE123C",
  "#4F46E5",
  "#65A30D",
  "#9333EA",
  "#C2410C",
  "#0369A1",
  "#15803D",
];

const VISUALIZATION_TABS = [
  { id: "classes", label: "Classes", icon: Layers },
  { id: "properties", label: "Properties", icon: Filter },
  { id: "individuals", label: "Individuals", icon: Sprout },
  { id: "relations", label: "Relations", icon: Network },
  { id: "visualization", label: "Visualization", icon: ChartNoAxesCombined },
];

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") return "—";

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(number);
};

const formatLabel = (value) => {
  if (value === null || value === undefined || value === "") return "—";

  return String(value).replaceAll("_", " ");
};

const formatDescription = (value) => {
  if (!value) return "";

  return String(value).replaceAll("_", " ");
};

const getPropertyTypeMeta = (propertyType) =>
  PROPERTY_TYPE_META[propertyType] || {
    label: formatLabel(propertyType || "Property"),
    badge: "bg-slate-100 text-slate-700",
  };

const colorForGroup = (group) => {
  if (!group) return "#7BAE45";

  let hash = 0;

  for (let index = 0; index < group.length; index += 1) {
    hash = (hash * 31 + group.charCodeAt(index)) >>> 0;
  }

  return INDIVIDUAL_COLOR_PALETTE[hash % INDIVIDUAL_COLOR_PALETTE.length];
};

const computeGraphLayout = (nodes, edges) => {
  if (!nodes.length) return new Map();

  const count = nodes.length;
  const centerX = GRAPH_WIDTH / 2;
  const centerY = GRAPH_HEIGHT / 2;
  const positions = nodes.map((node, index) => {
    const angle = (2 * Math.PI * index) / count;
    const isClass = node.node_type === "class";
    const baseRadius = isClass
      ? Math.min(GRAPH_WIDTH, GRAPH_HEIGHT) * 0.2
      : Math.min(GRAPH_WIDTH, GRAPH_HEIGHT) * 0.35;
    const ringOffset = (index % 3) * 18;

    return {
      id: node.id,
      x: centerX + Math.cos(angle) * (baseRadius + ringOffset),
      y: centerY + Math.sin(angle) * (baseRadius + ringOffset),
      vx: 0,
      vy: 0,
      node,
    };
  });

  const indexById = new Map(
    positions.map((position, index) => [position.id, index])
  );
  const links = [];

  edges.forEach((edge) => {
    const sourceIndex = indexById.get(edge.source);
    const targetIndex = indexById.get(edge.target);

    if (
      sourceIndex !== undefined &&
      targetIndex !== undefined &&
      sourceIndex !== targetIndex
    ) {
      links.push([sourceIndex, targetIndex]);
    }
  });

  const ideal =
    Math.sqrt((GRAPH_WIDTH * GRAPH_HEIGHT) / Math.max(count, 1)) * 0.78;
  const iterations = count > 150 ? 100 : count > 80 ? 130 : 170;

  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const alpha = 1 - iteration / iterations;

    for (let first = 0; first < count; first += 1) {
      for (let second = first + 1; second < count; second += 1) {
        let dx = positions[first].x - positions[second].x;
        let dy = positions[first].y - positions[second].y;
        let distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < 0.01) {
          dx = (first - second) * 0.01 + 0.1;
          dy = (second - first) * 0.01 + 0.1;
          distanceSquared = dx * dx + dy * dy;
        }

        const distance = Math.sqrt(distanceSquared);

        if (distance > 520) continue;

        const force =
          ((ideal * ideal) / distance) * 0.016 * alpha;
        const forceX = (dx / distance) * force;
        const forceY = (dy / distance) * force;

        positions[first].vx += forceX;
        positions[first].vy += forceY;
        positions[second].vx -= forceX;
        positions[second].vy -= forceY;
      }
    }

    links.forEach(([sourceIndex, targetIndex]) => {
      const source = positions[sourceIndex];
      const target = positions[targetIndex];
      const dx = target.x - source.x;
      const dy = target.y - source.y;
      const distance = Math.sqrt(dx * dx + dy * dy) || 0.1;
      const desired =
        ideal *
        (source.node.node_type === target.node.node_type ? 0.85 : 1.05);
      const displacement = (distance - desired) * 0.012 * alpha;
      const forceX = (dx / distance) * displacement;
      const forceY = (dy / distance) * displacement;

      source.vx += forceX;
      source.vy += forceY;
      target.vx -= forceX;
      target.vy -= forceY;
    });

    positions.forEach((position) => {
      position.vx += (centerX - position.x) * 0.0025 * alpha;
      position.vy += (centerY - position.y) * 0.0025 * alpha;
      position.vx *= 0.82;
      position.vy *= 0.82;
      position.x += position.vx;
      position.y += position.vy;
    });
  }

  const xs = positions.map((position) => position.x);
  const ys = positions.map((position) => position.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);
  const padding = 70;
  const availableWidth = GRAPH_WIDTH - padding * 2;
  const availableHeight = GRAPH_HEIGHT - padding * 2;
  const scale = Math.min(
    availableWidth / spanX,
    availableHeight / spanY,
    2.2
  );
  const layoutCenterX = (minX + maxX) / 2;
  const layoutCenterY = (minY + maxY) / 2;

  positions.forEach((position) => {
    position.x = centerX + (position.x - layoutCenterX) * scale;
    position.y = centerY + (position.y - layoutCenterY) * scale;
  });

  return new Map(
    positions.map((position) => [position.id, position])
  );
};

const fetchAllRelations = async () => {
  const pageSize = 500;
  const maxRows = 2000;
  let offset = 0;
  const allRelations = [];

  while (allRelations.length < maxRows) {
    const page = await getGraphRelations({
      limit: pageSize,
      offset,
    });

    if (!Array.isArray(page) || page.length === 0) break;

    allRelations.push(...page);

    if (page.length < pageSize) break;

    offset += pageSize;
  }

  return allRelations.slice(0, maxRows);
};

const fetchAllGraphData = async () => {
  const results = await Promise.allSettled([
    getGraphOverview(),
    getGraphClasses(),
    getGraphProperties(),
    getGraphIndividuals({ limit: 500 }),
    fetchAllRelations(),
    getGraphVisualization({ mode: "ontology" }),
  ]);

  return {
    overview: results[0],
    classes: results[1],
    properties: results[2],
    individuals: results[3],
    relations: results[4],
    visualization: results[5],
  };
};

export default function KnowledgeGraph() {
  const [activeTab, setActiveTab] = useState("classes");

  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [classes, setClasses] = useState([]);
  const [properties, setProperties] = useState([]);
  const [individuals, setIndividuals] = useState([]);
  const [relations, setRelations] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [classSearch, setClassSearch] = useState("");

  const [propertySearch, setPropertySearch] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("all");

  const [individualSearch, setIndividualSearch] = useState("");
  const [individualClassFilter, setIndividualClassFilter] = useState("all");

  const [relationSearch, setRelationSearch] = useState("");
  const [relationPropertyFilter, setRelationPropertyFilter] = useState("all");
  const [visibleRelationCount, setVisibleRelationCount] = useState(100);

  const [visualization, setVisualization] = useState(null);
  const [vizMode, setVizMode] = useState("ontology");
  const [vizClassId, setVizClassId] = useState("all");
  const [vizPropertyId, setVizPropertyId] = useState("all");
  const [vizLimit, setVizLimit] = useState("80");
  const [vizSearch, setVizSearch] = useState("");
  const [vizLoading, setVizLoading] = useState(false);
  const [vizError, setVizError] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const applyLoadedData = (results) => {
    let hasError = false;

    if (results.overview.status === "fulfilled") {
      setOverview(results.overview.value || EMPTY_OVERVIEW);
    } else {
      setOverview(EMPTY_OVERVIEW);
      hasError = true;
    }

    if (results.classes.status === "fulfilled") {
      setClasses(
        Array.isArray(results.classes.value) ? results.classes.value : []
      );
    } else {
      setClasses([]);
      hasError = true;
    }

    if (results.properties.status === "fulfilled") {
      setProperties(
        Array.isArray(results.properties.value)
          ? results.properties.value
          : []
      );
    } else {
      setProperties([]);
      hasError = true;
    }

    if (results.individuals.status === "fulfilled") {
      setIndividuals(
        Array.isArray(results.individuals.value)
          ? results.individuals.value
          : []
      );
    } else {
      setIndividuals([]);
      hasError = true;
    }

    if (results.relations.status === "fulfilled") {
      setRelations(
        Array.isArray(results.relations.value)
          ? results.relations.value
          : []
      );
    } else {
      setRelations([]);
      hasError = true;
    }

    if (results.visualization.status === "fulfilled") {
      setVisualization(results.visualization.value);
      setVizError("");
    } else {
      setVisualization(null);
      setVizError(
        "Graph visualization could not be loaded. Check your backend connection."
      );
      hasError = true;
    }

    return hasError;
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitialData = async () => {
      const results = await fetchAllGraphData();

      if (cancelled) return;

      const hasError = applyLoadedData(results);
      if (hasError) {
        setError(
          "Some knowledge graph data could not be loaded. Check your backend connection."
        );
      }
      setLoading(false);
    };

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  const buildVisualizationParams = (overrides = {}) => {
    const mode = overrides.mode ?? vizMode;
    const classId = overrides.classId ?? vizClassId;
    const propertyId = overrides.propertyId ?? vizPropertyId;
    const limit = Number(overrides.limit ?? vizLimit);
    const search = (overrides.search ?? vizSearch).trim();
    const params = { mode };

    if (mode !== "ontology") {
      params.limit = limit;

      if (classId && classId !== "all") {
        params.class_id = classId;
      }
    }

    if (propertyId && propertyId !== "all") {
      params.property_id = propertyId;
    }

    if (search) {
      params.search = search;
    }

    return params;
  };

  const loadVisualization = async (overrides = {}) => {
    setVizLoading(true);
    setVizError("");

    try {
      const data = await getGraphVisualization(
        buildVisualizationParams(overrides)
      );

      setVisualization(data);
      setSelectedNodeId(null);
    } catch {
      setVisualization(null);
      setSelectedNodeId(null);
      setVizError(
        "Graph visualization could not be loaded. Check your backend connection."
      );
    } finally {
      setVizLoading(false);
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    setError("");

    const [allDataResult, vizResult] = await Promise.allSettled([
      fetchAllGraphData(),
      getGraphVisualization(buildVisualizationParams()),
    ]);

    let hasError = false;

    if (allDataResult.status === "fulfilled") {
      if (applyLoadedData(allDataResult.value)) {
        hasError = true;
      }
    } else {
      hasError = true;
    }

    if (vizResult.status === "fulfilled") {
      setVisualization(vizResult.value);
      setVizError("");
      setSelectedNodeId(null);
    } else {
      setVizError(
        "Graph visualization could not be loaded. Check your backend connection."
      );
      hasError = true;
    }

    if (hasError) {
      setError(
        "Some knowledge graph data could not be loaded. Check your backend connection."
      );
    }

    setLoading(false);
  };

  const normalizedClassSearch = classSearch.trim().toLowerCase();
  const normalizedPropertySearch = propertySearch.trim().toLowerCase();
  const normalizedIndividualSearch = individualSearch.trim().toLowerCase();
  const normalizedRelationSearch = relationSearch.trim().toLowerCase();

  const filteredClasses = useMemo(() => {
    if (!normalizedClassSearch) return classes;

    return classes.filter((classItem) => {
      const searchableText = [
        classItem.class_id,
        classItem.label,
        classItem.description || "",
        ...(classItem.parent_ids || []),
        ...(classItem.parent_labels || []),
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedClassSearch);
    });
  }, [classes, normalizedClassSearch]);

  const filteredProperties = useMemo(() => {
    return properties.filter((propertyItem) => {
      const matchesType =
        propertyTypeFilter === "all" ||
        propertyItem.property_type === propertyTypeFilter;

      if (!matchesType) return false;
      if (!normalizedPropertySearch) return true;

      const searchableText = [
        propertyItem.property_id,
        propertyItem.label,
        propertyItem.description || "",
        propertyItem.property_type || "",
        ...(propertyItem.domain_ids || []),
        ...(propertyItem.domain_labels || []),
        ...(propertyItem.range_ids || []),
        ...(propertyItem.range_labels || []),
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedPropertySearch);
    });
  }, [
    properties,
    propertyTypeFilter,
    normalizedPropertySearch,
  ]);

  const filteredIndividuals = useMemo(() => {
    return individuals.filter((individual) => {
      const matchesClass =
        individualClassFilter === "all" ||
        (individual.type_ids || []).includes(individualClassFilter);

      if (!matchesClass) return false;
      if (!normalizedIndividualSearch) return true;

      const searchableText = [
        individual.individual_id,
        individual.label,
        individual.description || "",
        individual.primary_type_id || "",
        individual.primary_type || "",
        ...(individual.type_ids || []),
        ...(individual.type_labels || []),
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedIndividualSearch);
    });
  }, [
    individuals,
    individualClassFilter,
    normalizedIndividualSearch,
  ]);

  const filteredRelations = useMemo(() => {
    return relations.filter((relation) => {
      const matchesProperty =
        relationPropertyFilter === "all" ||
        relation.property_id === relationPropertyFilter;

      if (!matchesProperty) return false;
      if (!normalizedRelationSearch) return true;

      const searchableText = [
        relation.source_id,
        relation.source,
        relation.source_type_id || "",
        relation.source_type || "",
        relation.property_id,
        relation.property,
        relation.target_id,
        relation.target,
        relation.target_type_id || "",
        relation.target_type || "",
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(normalizedRelationSearch);
    });
  }, [
    relations,
    relationPropertyFilter,
    normalizedRelationSearch,
  ]);

  const objectPropertyOptions = useMemo(() => {
    const optionMap = new Map();

    properties
      .filter((propertyItem) => propertyItem.property_type === "ObjectProperty")
      .forEach((propertyItem) => {
        optionMap.set(
          propertyItem.property_id,
          formatLabel(propertyItem.label)
        );
      });

    relations.forEach((relation) => {
      if (!optionMap.has(relation.property_id)) {
        optionMap.set(
          relation.property_id,
          formatLabel(relation.property)
        );
      }
    });

    return [...optionMap.entries()].sort((first, second) =>
      first[1].localeCompare(second[1])
    );
  }, [properties, relations]);

  const activeTabMeta =
    VISUALIZATION_TABS.find((tab) => tab.id === activeTab) ||
    VISUALIZATION_TABS[0];

  const propertyTypeCounts = overview.property_types || {};
  const objectPropertyCount = propertyTypeCounts.ObjectProperty || 0;
  const datatypePropertyCount = propertyTypeCounts.DatatypeProperty || 0;

  const summaryCards = [
    {
      title: "Ontology Classes",
      value: formatNumber(overview.class_count),
      unit: "classes",
      description: "Concepts defined in the paddy cultivation ontology",
      icon: Layers,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Properties",
      value: formatNumber(overview.property_count),
      unit: "properties",
      description: `${formatNumber(objectPropertyCount)} object · ${formatNumber(
        datatypePropertyCount
      )} datatype`,
      icon: Filter,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Individuals",
      value: formatNumber(overview.individual_count),
      unit: "entities",
      description: "Named entities stored in the knowledge graph",
      icon: Sprout,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "Relations",
      value: formatNumber(overview.relation_count),
      unit: "links",
      description: "Object-property relationships between individuals",
      icon: Network,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  const vizNodes = useMemo(
    () => visualization?.nodes || [],
    [visualization]
  );
  const vizEdges = useMemo(
    () => visualization?.edges || [],
    [visualization]
  );
  const graphLayout = useMemo(
    () => computeGraphLayout(vizNodes, vizEdges),
    [vizNodes, vizEdges]
  );
  const nodeById = useMemo(
    () => new Map(vizNodes.map((node) => [node.id, node])),
    [vizNodes]
  );

  const edgeGeometry = useMemo(() => {
    return vizEdges
      .map((edge) => {
        const sourcePosition = graphLayout.get(edge.source);
        const targetPosition = graphLayout.get(edge.target);

        if (!sourcePosition || !targetPosition) return null;

        return {
          ...edge,
          x1: sourcePosition.x,
          y1: sourcePosition.y,
          x2: targetPosition.x,
          y2: targetPosition.y,
        };
      })
      .filter(Boolean);
  }, [vizEdges, graphLayout]);

  const selectedNode = selectedNodeId
    ? nodeById.get(selectedNodeId) || null
    : null;

  const selectedConnections = useMemo(() => {
    if (!selectedNodeId) {
      return { edges: [], neighborIds: new Set() };
    }

    const connectedEdges = vizEdges.filter(
      (edge) =>
        edge.source === selectedNodeId || edge.target === selectedNodeId
    );
    const neighborIds = new Set();

    connectedEdges.forEach((edge) => {
      neighborIds.add(
        edge.source === selectedNodeId ? edge.target : edge.source
      );
    });

    return { edges: connectedEdges, neighborIds };
  }, [vizEdges, selectedNodeId]);

  const visibleRelations = filteredRelations.slice(
    0,
    visibleRelationCount
  );

  const handleRelationFilterChange = (setter) => (event) => {
    setter(event.target.value);
    setVisibleRelationCount(100);
  };

  const handleVisualizationModeChange = (event) => {
    const nextMode = event.target.value;

    setVizMode(nextMode);
    loadVisualization({ mode: nextMode });
  };

  const handleVisualizationClassChange = (event) => {
    const nextClassId = event.target.value;

    setVizClassId(nextClassId);
    loadVisualization({ classId: nextClassId });
  };

  const handleVisualizationPropertyChange = (event) => {
    const nextPropertyId = event.target.value;

    setVizPropertyId(nextPropertyId);
    loadVisualization({ propertyId: nextPropertyId });
  };

  const handleVisualizationLimitChange = (event) => {
    const nextLimit = event.target.value;

    setVizLimit(nextLimit);
    loadVisualization({ limit: nextLimit });
  };

  const handleVisualizationSearchSubmit = (event) => {
    event.preventDefault();
    loadVisualization({ search: vizSearch });
  };

  const renderLoadingRows = (rowCount = 6) => (
    <div className="space-y-3 p-4">
      {Array.from({ length: rowCount }).map((_, index) => (
        <Skeleton key={index} className="h-9 w-full rounded-lg" />
      ))}
    </div>
  );

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Knowledge Graph
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Ontology Live
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore ontology classes, properties, individuals, relations, and
            the connected paddy cultivation knowledge graph.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={handleRefresh}
          disabled={loading}
          className="rounded-xl"
        >
          <RefreshCw
            size={16}
            className={`mr-2 ${loading ? "animate-spin" : ""}`}
          />
          Refresh Data
        </Button>
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {/* Hero banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              PADDY CULTIVATION KNOWLEDGE SYSTEM
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              Sri Lankan Paddy Ontology Graph
            </h2>

            <p className="mt-2 max-w-2xl text-sm text-green-100/70">
              Navigate the semantic structure behind RiceLanka: classes and
              properties describe the domain, while individuals and relations
              connect districts, seasons, varieties, irrigation systems, and
              statistical records.
            </p>

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-green-100/80">
              <span>{formatNumber(overview.class_count)} classes</span>
              <span>{formatNumber(overview.property_count)} properties</span>
              <span>{formatNumber(overview.individual_count)} individuals</span>
              <span>{formatNumber(overview.relation_count)} relations</span>
            </div>
          </div>

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <Network size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* Summary cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Graph Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Knowledge graph inventory from the live ontology store
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {loading ? (
            <>
              <Skeleton className="h-36 rounded-2xl" />
              <Skeleton className="h-36 rounded-2xl" />
              <Skeleton className="h-36 rounded-2xl" />
              <Skeleton className="h-36 rounded-2xl" />
            </>
          ) : (
            summaryCards.map((card) => (
              <SummaryCard key={card.title} {...card} />
            ))
          )}
        </div>
      </section>

      {/* Tabs */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-1.5">
            <div className="flex gap-1 overflow-x-auto">
              {VISUALIZATION_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const countMap = {
                  classes: overview.class_count,
                  properties: overview.property_count,
                  individuals: overview.individual_count,
                  relations: overview.relation_count,
                  visualization: visualization?.stats?.node_count,
                };

                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-[#245C3C] text-white shadow-sm"
                        : "text-slate-600 hover:bg-green-50 hover:text-[#245C3C]"
                    }`}
                  >
                    <Icon size={16} />
                    {tab.label}

                    {countMap[tab.id] !== undefined && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[11px] ${
                          isActive
                            ? "bg-white/15 text-green-50"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {formatNumber(countMap[tab.id])}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Active tab content */}
      {activeTab === "classes" && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <activeTabMeta.icon
                      size={18}
                      className="text-[#245C3C]"
                    />
                    Ontology Classes
                  </CardTitle>
                  <CardDescription>
                    Classes define the concepts used by the paddy cultivation
                    knowledge graph.
                  </CardDescription>
                </div>

                <Badge variant="secondary" className="w-fit rounded-lg">
                  {filteredClasses.length} classes
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-5 pt-0">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="relative">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={classSearch}
                    onChange={(event) =>
                      setClassSearch(event.target.value)
                    }
                    placeholder="Search ontology classes by name, parent, or description..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                  />

                  {classSearch && (
                    <button
                      type="button"
                      onClick={() => setClassSearch("")}
                      title="Clear search"
                      className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                renderLoadingRows()
              ) : filteredClasses.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="px-6 py-4 font-semibold">Class</th>
                        <th className="px-6 py-4 font-semibold">
                          Description
                        </th>
                        <th className="px-6 py-4 font-semibold">
                          Parent Class
                        </th>
                        <th className="px-6 py-4 font-semibold">
                          Instances
                        </th>
                        <th className="px-6 py-4 font-semibold">
                          Properties
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredClasses.map((classItem) => (
                        <tr
                          key={classItem.class_id}
                          className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-100 text-[#245C3C]">
                                <Layers size={15} />
                              </span>

                              <div>
                                <p className="font-semibold text-slate-800">
                                  {formatLabel(classItem.label)}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {classItem.class_id}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="max-w-xs px-6 py-4 text-slate-600">
                            {classItem.description ? (
                              <p className="line-clamp-2 text-xs leading-relaxed">
                                {formatDescription(classItem.description)}
                              </p>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4">
                            {classItem.parent_labels?.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {classItem.parent_labels.map(
                                  (parentLabel) => (
                                    <Badge
                                      key={parentLabel}
                                      variant="secondary"
                                      className="rounded-lg bg-slate-100 text-slate-700"
                                    >
                                      {formatLabel(parentLabel)}
                                    </Badge>
                                  )
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Root class
                              </span>
                            )}
                          </td>

                          <td className="px-6 py-4 font-semibold text-[#245C3C]">
                            {formatNumber(classItem.instance_count)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(classItem.property_count)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-muted-foreground">
                  No ontology classes match your search.
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === "properties" && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Filter size={18} className="text-[#245C3C]" />
                    Ontology Properties
                  </CardTitle>
                  <CardDescription>
                    Object, datatype, and annotation properties with their
                    domains and ranges.
                  </CardDescription>
                </div>

                <Badge variant="secondary" className="w-fit rounded-lg">
                  {filteredProperties.length} properties
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-5 pt-0">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="relative">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={propertySearch}
                    onChange={(event) =>
                      setPropertySearch(event.target.value)
                    }
                    placeholder="Search properties by name, domain, range, or type..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                  />

                  {propertySearch && (
                    <button
                      type="button"
                      onClick={() => setPropertySearch("")}
                      title="Clear search"
                      className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <label className="block max-w-xs space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Property Type
                  </span>

                  <select
                    value={propertyTypeFilter}
                    onChange={(event) =>
                      setPropertyTypeFilter(event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                  >
                    {PROPERTY_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {loading ? (
                renderLoadingRows()
              ) : filteredProperties.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="px-6 py-4 font-semibold">Property</th>
                        <th className="px-6 py-4 font-semibold">Type</th>
                        <th className="px-6 py-4 font-semibold">Domain</th>
                        <th className="px-6 py-4 font-semibold">Range</th>
                        <th className="px-6 py-4 font-semibold">
                          Usage Count
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredProperties.map((propertyItem) => {
                        const typeMeta = getPropertyTypeMeta(
                          propertyItem.property_type
                        );

                        return (
                          <tr
                            key={propertyItem.property_id}
                            className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                          >
                            <td className="px-6 py-4">
                              <p className="font-semibold text-slate-800">
                                {formatLabel(propertyItem.label)}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {propertyItem.property_id}
                              </p>
                            </td>

                            <td className="px-6 py-4">
                              <Badge
                                variant="secondary"
                                className={`rounded-lg ${typeMeta.badge}`}
                              >
                                {typeMeta.label}
                              </Badge>
                            </td>

                            <td className="px-6 py-4">
                              {propertyItem.domain_labels?.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {propertyItem.domain_labels.map(
                                    (domainLabel) => (
                                      <Badge
                                        key={domainLabel}
                                        variant="secondary"
                                        className="rounded-lg bg-slate-100 text-slate-700"
                                      >
                                        {formatLabel(domainLabel)}
                                      </Badge>
                                    )
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              {propertyItem.range_labels?.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {propertyItem.range_labels.map(
                                    (rangeLabel) => (
                                      <Badge
                                        key={rangeLabel}
                                        variant="secondary"
                                        className="rounded-lg bg-slate-100 text-slate-700"
                                      >
                                        {formatLabel(rangeLabel)}
                                      </Badge>
                                    )
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  —
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4 font-semibold text-[#245C3C]">
                              {formatNumber(propertyItem.usage_count)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-muted-foreground">
                  No properties match the selected filters.
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === "individuals" && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Sprout size={18} className="text-[#245C3C]" />
                    Knowledge Graph Individuals
                  </CardTitle>
                  <CardDescription>
                    Named instances of ontology classes with their relation
                    counts.
                  </CardDescription>
                </div>

                <Badge variant="secondary" className="w-fit rounded-lg">
                  {filteredIndividuals.length} individuals
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-5 pt-0">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                <div className="relative">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={individualSearch}
                    onChange={(event) =>
                      setIndividualSearch(event.target.value)
                    }
                    placeholder="Search individuals by name or type..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                  />

                  {individualSearch && (
                    <button
                      type="button"
                      onClick={() => setIndividualSearch("")}
                      title="Clear search"
                      className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  value={individualClassFilter}
                  onChange={(event) =>
                    setIndividualClassFilter(event.target.value)
                  }
                  aria-label="Filter individuals by class"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Classes</option>
                  {classes.map((classItem) => (
                    <option
                      key={classItem.class_id}
                      value={classItem.class_id}
                    >
                      {formatLabel(classItem.label)}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                renderLoadingRows()
              ) : filteredIndividuals.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="px-6 py-4 font-semibold">
                          Individual
                        </th>
                        <th className="px-6 py-4 font-semibold">Type</th>
                        <th className="px-6 py-4 font-semibold">
                          Incoming
                        </th>
                        <th className="px-6 py-4 font-semibold">
                          Outgoing
                        </th>
                        <th className="px-6 py-4 font-semibold">
                          Total Relations
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredIndividuals.map((individual) => (
                        <tr
                          key={individual.individual_id}
                          className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: colorForGroup(
                                    individual.primary_type_id
                                  ),
                                }}
                              />

                              <div>
                                <p className="font-semibold text-slate-800">
                                  {formatLabel(individual.label)}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {individual.individual_id}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <Badge
                              variant="secondary"
                              className="rounded-lg bg-green-50 text-green-800"
                            >
                              {formatLabel(
                                individual.primary_type || "Individual"
                              )}
                            </Badge>
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(
                              individual.incoming_relation_count
                            )}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(
                              individual.outgoing_relation_count
                            )}
                          </td>

                          <td className="px-6 py-4 font-semibold text-[#245C3C]">
                            {formatNumber(individual.relation_count)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-muted-foreground">
                  No individuals match the selected filters.
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === "relations" && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Network size={18} className="text-[#245C3C]" />
                    Knowledge Graph Relations
                  </CardTitle>
                  <CardDescription>
                    Object-property links between individuals stored in the
                    ontology.
                  </CardDescription>
                </div>

                <Badge variant="secondary" className="w-fit rounded-lg">
                  {filteredRelations.length} relations
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-5 pt-0">
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                <div className="relative">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={relationSearch}
                    onChange={(event) =>
                      handleRelationFilterChange(setRelationSearch)(event)
                    }
                    placeholder="Search relations by source, target, or property..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                  />

                  {relationSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setRelationSearch("");
                        setVisibleRelationCount(100);
                      }}
                      title="Clear search"
                      className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <select
                  value={relationPropertyFilter}
                  onChange={handleRelationFilterChange(
                    setRelationPropertyFilter
                  )}
                  aria-label="Filter relations by property"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Properties</option>
                  {objectPropertyOptions.map(([propertyId, propertyLabel]) => (
                    <option key={propertyId} value={propertyId}>
                      {propertyLabel}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                renderLoadingRows()
              ) : filteredRelations.length > 0 ? (
                <>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                          <th className="px-6 py-4 font-semibold">Source</th>
                          <th className="px-6 py-4 font-semibold">
                            Relation
                          </th>
                          <th className="px-6 py-4 font-semibold">Target</th>
                        </tr>
                      </thead>

                      <tbody>
                        {visibleRelations.map((relation) => (
                          <tr
                            key={relation.relation_id}
                            className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                          >
                            <td className="px-6 py-4">
                              <p className="font-semibold text-slate-800">
                                {formatLabel(relation.source)}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-muted-foreground">
                                  {relation.source_id}
                                </span>
                                {relation.source_type && (
                                  <span className="rounded-md bg-green-50 px-1.5 py-0.5 text-[10px] text-green-800">
                                    {formatLabel(relation.source_type)}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <Badge
                                variant="secondary"
                                className="rounded-lg bg-blue-50 text-blue-800"
                              >
                                {formatLabel(relation.property)}
                              </Badge>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {relation.property_id}
                              </p>
                            </td>

                            <td className="px-6 py-4">
                              <p className="font-semibold text-slate-800">
                                {formatLabel(relation.target)}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-muted-foreground">
                                  {relation.target_id}
                                </span>
                                {relation.target_type && (
                                  <span className="rounded-md bg-green-50 px-1.5 py-0.5 text-[10px] text-green-800">
                                    {formatLabel(relation.target_type)}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                    <p className="text-xs text-muted-foreground">
                      Showing {visibleRelations.length} of{" "}
                      {filteredRelations.length} matching relations
                    </p>

                    {visibleRelationCount < filteredRelations.length && (
                      <Button
                        variant="outline"
                        onClick={() =>
                          setVisibleRelationCount(
                            (current) => current + 100
                          )
                        }
                        className="rounded-xl"
                      >
                        Show More Relations
                      </Button>
                    )}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-muted-foreground">
                  No relations match the selected filters.
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {activeTab === "visualization" && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ChartNoAxesCombined
                      size={18}
                      className="text-[#245C3C]"
                    />
                    Graph Visualization
                  </CardTitle>
                  <CardDescription>
                    Interactive node-link view of ontology classes and
                    knowledge graph instances.
                  </CardDescription>
                </div>

                <Badge variant="secondary" className="w-fit rounded-lg">
                  {formatNumber(visualization?.stats?.node_count)} nodes ·{" "}
                  {formatNumber(visualization?.stats?.edge_count)} edges
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-5 pt-0">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      View Mode
                    </span>

                    <select
                      value={vizMode}
                      onChange={handleVisualizationModeChange}
                      disabled={vizLoading}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="ontology">Ontology Schema</option>
                      <option value="instances">
                        Individuals &amp; Relations
                      </option>
                      <option value="full">Full Knowledge Graph</option>
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Class Filter
                    </span>

                    <select
                      value={vizClassId}
                      onChange={handleVisualizationClassChange}
                      disabled={vizLoading || vizMode === "ontology"}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="all">All Classes</option>
                      {classes.map((classItem) => (
                        <option
                          key={classItem.class_id}
                          value={classItem.class_id}
                        >
                          {formatLabel(classItem.label)}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Property Filter
                    </span>

                    <select
                      value={vizPropertyId}
                      onChange={handleVisualizationPropertyChange}
                      disabled={vizLoading}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="all">All Properties</option>
                      {objectPropertyOptions.map(
                        ([propertyId, propertyLabel]) => (
                          <option key={propertyId} value={propertyId}>
                            {propertyLabel}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  <label className="space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">
                      Individual Limit
                    </span>

                    <select
                      value={vizLimit}
                      onChange={handleVisualizationLimitChange}
                      disabled={vizLoading || vizMode === "ontology"}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="40">40 individuals</option>
                      <option value="80">80 individuals</option>
                      <option value="120">120 individuals</option>
                      <option value="200">200 individuals</option>
                      <option value="300">300 individuals</option>
                    </select>
                  </label>
                </div>

                <form
                  onSubmit={handleVisualizationSearchSubmit}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <Search
                      size={17}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />

                    <input
                      type="text"
                      value={vizSearch}
                      onChange={(event) =>
                        setVizSearch(event.target.value)
                      }
                      placeholder="Search nodes for visualization..."
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                    />

                    {vizSearch && (
                      <button
                        type="button"
                        onClick={() => setVizSearch("")}
                        title="Clear search"
                        className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      disabled={vizLoading}
                      className="h-11 rounded-xl bg-[#245C3C] px-4 text-white hover:bg-[#1d4a30]"
                    >
                      <Search size={15} className="mr-1.5" />
                      Apply Search
                    </Button>

                    {(vizSearch || vizClassId !== "all" || vizPropertyId !== "all") && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setVizSearch("");
                          setVizClassId("all");
                          setVizPropertyId("all");
                          loadVisualization({
                            classId: "all",
                            propertyId: "all",
                            search: "",
                          });
                        }}
                        disabled={vizLoading}
                        className="h-11 rounded-xl"
                      >
                        <X size={15} className="mr-1.5" />
                        Clear
                      </Button>
                    )}
                  </div>
                </form>
              </div>

              {vizError && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <AlertCircle size={18} />
                  {vizError}
                </div>
              )}

              {loading || vizLoading ? (
                <Skeleton className="h-[540px] w-full rounded-2xl" />
              ) : vizNodes.length > 0 ? (
                <div className="grid gap-4 xl:grid-cols-4">
                  <div className="xl:col-span-3">
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white">
                      <svg
                        viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
                        className="h-[500px] w-full"
                        role="img"
                        aria-label="Knowledge graph node-link visualization"
                      >
                        <defs>
                          <pattern
                            id="knowledgeGraphDots"
                            width="24"
                            height="24"
                            patternUnits="userSpaceOnUse"
                          >
                            <circle
                              cx="2"
                              cy="2"
                              r="1"
                              fill="#CBD5E1"
                              opacity="0.5"
                            />
                          </pattern>
                        </defs>

                        <rect
                          width={GRAPH_WIDTH}
                          height={GRAPH_HEIGHT}
                          fill="url(#knowledgeGraphDots)"
                        />

                        <g>
                          {edgeGeometry.map((edge) => {
                            const edgeStyle =
                              EDGE_STYLES[edge.edge_type] ||
                              EDGE_STYLES.relation;
                            const isConnected = selectedNodeId
                              ? edge.source === selectedNodeId ||
                                edge.target === selectedNodeId
                              : false;
                            const hasSelection = Boolean(selectedNodeId);

                            return (
                              <line
                                key={edge.id}
                                x1={edge.x1}
                                y1={edge.y1}
                                x2={edge.x2}
                                y2={edge.y2}
                                stroke={edgeStyle.stroke}
                                strokeWidth={
                                  isConnected
                                    ? edgeStyle.width + 1
                                    : edgeStyle.width
                                }
                                strokeDasharray={edgeStyle.dash}
                                strokeLinecap="round"
                                opacity={
                                  hasSelection && !isConnected
                                    ? edgeStyle.opacity * 0.18
                                    : isConnected
                                      ? 0.85
                                      : edgeStyle.opacity
                                }
                              />
                            );
                          })}
                        </g>

                        <g>
                          {vizNodes.map((node) => {
                            const position = graphLayout.get(node.id);

                            if (!position) return null;

                            const isClassNode = node.node_type === "class";
                            const isSelected = selectedNodeId === node.id;
                            const isHovered = hoveredNodeId === node.id;
                            const isConnected =
                              selectedConnections.neighborIds.has(node.id);
                            const isDimmed =
                              Boolean(selectedNodeId) &&
                              !isSelected &&
                              !isConnected;
                            const radius = isClassNode
                              ? 10
                              : 6;
                            const nodeFill = isClassNode
                              ? "#173D2B"
                              : colorForGroup(node.group);
                            const showLabel =
                              isClassNode ||
                              isSelected ||
                              isHovered ||
                              vizNodes.length <= 55;

                            return (
                              <g
                                key={node.id}
                                transform={`translate(${position.x}, ${position.y})`}
                                className="cursor-pointer"
                                opacity={isDimmed ? 0.25 : 1}
                                onClick={() =>
                                  setSelectedNodeId((current) =>
                                    current === node.id ? null : node.id
                                  )
                                }
                                onMouseEnter={() =>
                                  setHoveredNodeId(node.id)
                                }
                                onMouseLeave={() =>
                                  setHoveredNodeId(null)
                                }
                              >
                                <title>
                                  {`${formatLabel(node.label)}${
                                    node.group_label
                                      ? ` · ${formatLabel(node.group_label)}`
                                      : ""
                                  }`}
                                </title>

                                {isSelected && (
                                  <circle
                                    r={radius + 5}
                                    fill="none"
                                    stroke="#F59E0B"
                                    strokeWidth="2"
                                  />
                                )}

                                <circle
                                  r={radius}
                                  fill={nodeFill}
                                  stroke={
                                    isSelected
                                      ? "#F59E0B"
                                      : isClassNode
                                        ? "#A5C94D"
                                        : "#FFFFFF"
                                  }
                                  strokeWidth={
                                    isClassNode ? 2 : 1.5
                                  }
                                />

                                {showLabel && (
                                  <text
                                    y={radius + 14}
                                    textAnchor="middle"
                                    fontSize={
                                      isClassNode ? 11 : 10
                                    }
                                    fontWeight={
                                      isClassNode ? 700 : 500
                                    }
                                    fill="#334155"
                                    style={{
                                      paintOrder: "stroke",
                                      stroke: "#FFFFFF",
                                      strokeWidth: 3,
                                      strokeLinejoin: "round",
                                    }}
                                  >
                                    {formatLabel(node.label)}
                                  </text>
                                )}
                              </g>
                            );
                          })}
                        </g>
                      </svg>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <span className="h-3 w-3 rounded-full border-2 border-[#A5C94D] bg-[#173D2B]" />
                        Class
                      </span>

                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#2F855A]" />
                        Individual
                      </span>

                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-5 bg-[#4B8B3B]" />
                        Relation
                      </span>

                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-5 border-t-2 border-dashed border-slate-500" />
                        Subclass
                      </span>

                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-5 border-t-2 border-dashed border-blue-600" />
                        Ontology property
                      </span>

                      <span className="flex items-center gap-1.5">
                        <span className="h-0.5 w-5 border-t-2 border-dotted border-amber-600" />
                        Instance of
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-800">
                          Node Inspector
                        </h3>

                        {selectedNode && (
                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(null)}
                            title="Clear selected node"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      {selectedNode ? (
                        <div className="mt-4 space-y-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="secondary"
                                className={`rounded-lg ${
                                  selectedNode.node_type === "class"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-orange-50 text-orange-800"
                                }`}
                              >
                                {selectedNode.node_type === "class"
                                  ? "Class"
                                  : "Individual"}
                              </Badge>

                              {selectedNode.group_label && (
                                <Badge
                                  variant="secondary"
                                  className="rounded-lg bg-slate-100 text-slate-700"
                                >
                                  {formatLabel(selectedNode.group_label)}
                                </Badge>
                              )}
                            </div>

                            <h4 className="mt-2 break-words text-base font-bold text-slate-900">
                              {formatLabel(selectedNode.label)}
                            </h4>

                            <p className="mt-0.5 break-all text-xs text-muted-foreground">
                              {selectedNode.id}
                            </p>

                            {selectedNode.description && (
                              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                                {formatDescription(
                                  selectedNode.description
                                )}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2 border-t pt-3 text-xs">
                            {selectedNode.instance_count !== null &&
                              selectedNode.instance_count !== undefined && (
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-muted-foreground">
                                    Instances
                                  </span>
                                  <span className="font-semibold text-slate-700">
                                    {formatNumber(
                                      selectedNode.instance_count
                                    )}
                                  </span>
                                </div>
                              )}

                            <div className="flex items-center justify-between gap-2">
                              <span className="text-muted-foreground">
                                Connections
                              </span>
                              <span className="font-semibold text-slate-700">
                                {formatNumber(
                                  selectedConnections.edges.length
                                )}
                              </span>
                            </div>

                            <div>
                              <span className="text-muted-foreground">
                                URI
                              </span>
                              <p className="mt-1 break-all rounded-lg bg-slate-50 p-2 font-mono text-[10px] leading-relaxed text-slate-600">
                                {selectedNode.uri}
                              </p>
                            </div>
                          </div>

                          {selectedConnections.edges.length > 0 && (
                            <div className="border-t pt-3">
                              <p className="text-xs font-medium text-slate-700">
                                Connected via
                              </p>

                              <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
                                {selectedConnections.edges
                                  .slice(0, 10)
                                  .map((edge) => {
                                    const outgoing =
                                      edge.source === selectedNode.id;
                                    const otherId = outgoing
                                      ? edge.target
                                      : edge.source;
                                    const otherNode =
                                      nodeById.get(otherId);

                                    return (
                                      <div
                                        key={edge.id}
                                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                                      >
                                        <span className="truncate text-slate-500">
                                          {outgoing ? "→" : "←"}{" "}
                                          {formatLabel(edge.label)}
                                        </span>
                                        <span className="truncate font-medium text-slate-700">
                                          {formatLabel(
                                            otherNode?.label || otherId
                                          )}
                                        </span>
                                      </div>
                                    );
                                  })}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                          Click any node in the graph to inspect its
                          ontology type, metadata, and connected
                          relationships.
                        </p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-sm font-semibold text-slate-800">
                        Graph Summary
                      </h3>

                      <div className="mt-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            View Mode
                          </span>
                          <span className="font-medium text-slate-700">
                            {vizMode === "ontology"
                              ? "Ontology Schema"
                              : vizMode === "instances"
                                ? "Individuals & Relations"
                                : "Full Knowledge Graph"}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            Classes
                          </span>
                          <span className="font-medium text-slate-700">
                            {formatNumber(
                              visualization?.stats?.class_count
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            Individuals
                          </span>
                          <span className="font-medium text-slate-700">
                            {formatNumber(
                              visualization?.stats?.individual_count
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            Relation Edges
                          </span>
                          <span className="font-medium text-slate-700">
                            {formatNumber(
                              visualization?.stats?.relation_count
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-muted-foreground">
                  No graph nodes match the selected visualization filters.
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      )}

      {/* Footer */}
      <div className="border-t pt-5 text-center text-xs text-muted-foreground">
        RiceLanka · Sri Lankan Paddy Cultivation Knowledge System
      </div>
    </div>
  );
}
