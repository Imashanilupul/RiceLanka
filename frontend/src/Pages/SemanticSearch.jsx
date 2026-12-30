import { useEffect, useMemo, useState } from "react";

import {
  searchOntology,
  getSemanticSuggestions,
  getOntologySchema,
  getSemanticDiscovery,
} from "@/services/semanticSearchService";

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
  Search,
  Network,
  RefreshCw,
  AlertCircle,
  Layers,
  MapPinned,
  Sprout,
  Droplets,
  Wheat,
  X,
  ChevronRight,
  BookOpen,
} from "lucide-react";

const ENTITY_TYPE_META = {
  district: {
    label: "District",
    icon: MapPinned,
    badge: "bg-green-50 text-green-800",
  },
  province: {
    label: "Province",
    icon: MapPinned,
    badge: "bg-emerald-50 text-emerald-800",
  },
  country: {
    label: "Country",
    icon: Wheat,
    badge: "bg-lime-50 text-lime-800",
  },
  season: {
    label: "Season",
    icon: Layers,
    badge: "bg-amber-50 text-amber-800",
  },
  variety: {
    label: "Variety",
    icon: Sprout,
    badge: "bg-orange-50 text-orange-800",
  },
  irrigation_system: {
    label: "Irrigation System",
    icon: Droplets,
    badge: "bg-blue-50 text-blue-800",
  },
  grain_shape: {
    label: "Grain Shape",
    icon: Wheat,
    badge: "bg-yellow-50 text-yellow-800",
  },
  pericarp_colour: {
    label: "Pericarp Colour",
    icon: Layers,
    badge: "bg-rose-50 text-rose-800",
  },
  data_source: {
    label: "Data Source",
    icon: BookOpen,
    badge: "bg-slate-100 text-slate-700",
  },
  farming_activity: {
    label: "Farming Activity",
    icon: Sprout,
    badge: "bg-teal-50 text-teal-800",
  },
  farmer: {
    label: "Farmer",
    icon: MapPinned,
    badge: "bg-cyan-50 text-cyan-800",
  },
};

const QUICK_SEARCHES = [
  "Irrigation",
  "Maha",
  "Ampara",
  "Bg 252",
  "MajorScheme",
];

const formatLabel = (value) => {
  if (value === null || value === undefined || value === "") return "—";

  return String(value).replaceAll("_", " ");
};

const formatScore = (score) => {
  const number = Number(score);

  if (!Number.isFinite(number)) return "0%";

  return `${Math.round(number * 100)}%`;
};

const getTypeMeta = (entityType) =>
  ENTITY_TYPE_META[entityType] || {
    label: formatLabel(entityType || "entity"),
    icon: Network,
    badge: "bg-slate-100 text-slate-700",
  };

export default function SemanticSearch() {
  const [searchTerm, setSearchTerm] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [entityType, setEntityType] = useState("");

  const [results, setResults] = useState([]);
  const [facets, setFacets] = useState({});
  const [total, setTotal] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);

  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [selectedEntityId, setSelectedEntityId] = useState(null);
  const [discovery, setDiscovery] = useState(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState("");

  const [schema, setSchema] = useState({ classes: [], properties: [] });
  const [schemaLoading, setSchemaLoading] = useState(true);
  const [schemaError, setSchemaError] = useState("");
  const [schemaSearchTerm, setSchemaSearchTerm] = useState("");
  const [schemaTab, setSchemaTab] = useState("classes");

  const loadSchema = async (term = "") => {
    setSchemaLoading(true);
    setSchemaError("");

    try {
      const data = await getOntologySchema(
        term.trim() ? { search: term.trim() } : {}
      );

      setSchema({
        classes: Array.isArray(data?.classes) ? data.classes : [],
        properties: Array.isArray(data?.properties) ? data.properties : [],
      });
    } catch {
      setSchema({ classes: [], properties: [] });
      setSchemaError(
        "Ontology schema could not be loaded. Check your backend connection."
      );
    } finally {
      setSchemaLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    getOntologySchema()
      .then((data) => {
        if (cancelled) return;

        setSchema({
          classes: Array.isArray(data?.classes) ? data.classes : [],
          properties: Array.isArray(data?.properties) ? data.properties : [],
        });
      })
      .catch(() => {
        if (cancelled) return;

        setSchema({ classes: [], properties: [] });
        setSchemaError(
          "Ontology schema could not be loaded. Check your backend connection."
        );
      })
      .finally(() => {
        if (cancelled) return;

        setSchemaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const trimmed = searchTerm.trim();

    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      setSuggestionsLoading(true);

      try {
        const data = await getSemanticSuggestions(trimmed, { limit: 8 });

        if (!cancelled) {
          setSuggestions(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setSuggestionsLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const performSearch = async (queryValue, typeValue = entityType) => {
    const cleanedQuery = queryValue.trim();

    if (!cleanedQuery) {
      setSearchError("Enter a search term to explore the ontology.");
      return;
    }

    setSubmittedQuery(cleanedQuery);
    setHasSearched(true);
    setSearchLoading(true);
    setSearchError("");
    setShowSuggestions(false);

    try {
      const data = await searchOntology({
        q: cleanedQuery,
        entity_type: typeValue || undefined,
        limit: 50,
      });

      setResults(Array.isArray(data?.results) ? data.results : []);
      setFacets(data?.facets && typeof data.facets === "object" ? data.facets : {});
      setTotal(Number(data?.total) || 0);
    } catch {
      setResults([]);
      setFacets({});
      setTotal(0);
      setSearchError(
        "Semantic search could not be completed. Check your backend connection."
      );
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    performSearch(searchTerm);
  };

  const handleSuggestionClick = (suggestion) => {
    setSearchTerm(suggestion.label);
    setEntityType("");
    setSuggestions([]);
    setShowSuggestions(false);
    performSearch(suggestion.label, "");
  };

  const handleQuickSearch = (term) => {
    setSearchTerm(term);
    setEntityType("");
    performSearch(term, "");
  };

  const handleFacetChange = (nextType) => {
    setEntityType(nextType);

    if (submittedQuery) {
      performSearch(submittedQuery, nextType);
    }
  };

  const loadDiscovery = async (entityId) => {
    setSelectedEntityId(entityId);
    setDiscoveryLoading(true);
    setDiscoveryError("");

    try {
      const data = await getSemanticDiscovery(entityId);
      setDiscovery(data);
    } catch {
      setDiscovery(null);
      setDiscoveryError(
        "Entity relationships could not be loaded. Check your backend connection."
      );
    } finally {
      setDiscoveryLoading(false);
    }
  };

  const handleRefresh = () => {
    if (submittedQuery) {
      performSearch(submittedQuery, entityType);
    }

    if (selectedEntityId) {
      loadDiscovery(selectedEntityId);
    }

    loadSchema(schemaSearchTerm);
  };

  const handleSchemaSubmit = (event) => {
    event.preventDefault();
    loadSchema(schemaSearchTerm);
  };

  const handleSchemaClear = () => {
    setSchemaSearchTerm("");
    loadSchema("");
  };

  const facetEntries = useMemo(
    () =>
      Object.entries(facets).sort((a, b) => b[1] - a[1]),
    [facets]
  );

  const schemaClasses = schema.classes || [];
  const schemaProperties = schema.properties || [];

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Semantic Search
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Knowledge Graph
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Query the paddy cultivation ontology and discover connected
            entities, concepts, and relationships.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={handleRefresh}
          disabled={searchLoading || schemaLoading}
          className="rounded-xl"
        >
          <RefreshCw
            size={16}
            className={`mr-2 ${
              searchLoading || schemaLoading ? "animate-spin" : ""
            }`}
          />
          Refresh Data
        </Button>
      </div>

      {/* Search error */}
      {searchError && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle size={18} />
          {searchError}
        </div>
      )}

      {/* Hero banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              ONTOLOGY-POWERED DISCOVERY
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              Explore Sri Lankan Paddy Knowledge
            </h2>

            <p className="mt-2 max-w-2xl text-sm text-green-100/70">
              Search districts, seasons, rice varieties, irrigation systems,
              and ontology concepts. Select a result to inspect its semantic
              relationships.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => handleQuickSearch(term)}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-green-100 transition-colors hover:bg-white/20"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>

          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <Network size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* Search box */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5">
          <form onSubmit={handleSearchSubmit} className="relative">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  size={20}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => {
                    const nextValue = event.target.value;

                    setSearchTerm(nextValue);
                    setShowSuggestions(true);

                    if (nextValue.trim().length < 2) {
                      setSuggestions([]);
                      setSuggestionsLoading(false);
                    }
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() =>
                    setTimeout(() => setShowSuggestions(false), 150)
                  }
                  placeholder="Search entities, varieties, districts, seasons or concepts..."
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-10 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                />

                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm("");
                      setSuggestions([]);
                      setSuggestionsLoading(false);
                    }}
                    title="Clear search"
                    className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X size={15} />
                  </button>
                )}

                {showSuggestions &&
                  (suggestionsLoading || suggestions.length > 0) && (
                    <div className="absolute left-0 right-0 top-14 z-30 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                      {suggestionsLoading ? (
                        <div className="space-y-2 p-3">
                          <Skeleton className="h-9 w-full rounded-lg" />
                          <Skeleton className="h-9 w-full rounded-lg" />
                        </div>
                      ) : (
                        <div className="max-h-80 overflow-y-auto py-1">
                          {suggestions.map((suggestion) => {
                            const meta = getTypeMeta(suggestion.entity_type);
                            const Icon = meta.icon;

                            return (
                              <button
                                key={`${suggestion.entity_type}-${suggestion.entity_id}`}
                                type="button"
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() =>
                                  handleSuggestionClick(suggestion)
                                }
                                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-green-50"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                  <Icon size={15} />
                                </span>

                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-slate-800">
                                    {formatLabel(suggestion.label)}
                                  </span>
                                  <span className="block truncate text-xs text-muted-foreground">
                                    {meta.label} · {suggestion.entity_id}
                                  </span>
                                </span>

                                <ChevronRight
                                  size={15}
                                  className="shrink-0 text-slate-400"
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
              </div>

              <Button
                type="submit"
                disabled={searchLoading}
                className="h-12 rounded-xl bg-[#245C3C] px-6 text-white hover:bg-[#1d4a30]"
              >
                <Search size={17} className="mr-2" />
                {searchLoading ? "Searching..." : "Search"}
              </Button>
            </div>
          </form>

          {hasSearched && !searchLoading && Object.keys(facets).length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t pt-4">
              <span className="mr-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Filter by type
              </span>

              <button
                type="button"
                onClick={() => handleFacetChange("")}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  entityType === ""
                    ? "bg-[#245C3C] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All ({Object.values(facets).reduce((sum, count) => sum + count, 0)})
              </button>

              {facetEntries.map(([type, count]) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleFacetChange(type)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    entityType === type
                      ? "bg-[#245C3C] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {getTypeMeta(type).label} ({count})
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Results and discovery */}
      {!hasSearched ? (
        <Card className="rounded-2xl border-dashed shadow-sm">
          <CardContent className="p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-100 text-[#245C3C]">
              <Search size={24} />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-slate-800">
              Start exploring the knowledge graph
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Search for a district, rice variety, cultivation season,
              irrigation system, or ontology concept to discover connected
              entities.
            </p>
          </CardContent>
        </Card>
      ) : (
        <section className="grid gap-5 xl:grid-cols-5">
          {/* Search results */}
          <div className="space-y-4 xl:col-span-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">
                  Search Results
                </h2>
                <p className="text-sm text-muted-foreground">
                  {searchLoading
                    ? `Searching for "${submittedQuery}"...`
                    : `${total} result${total === 1 ? "" : "s"} for "${submittedQuery}"`}
                </p>
              </div>
            </div>

            {searchLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-36 w-full rounded-2xl" />
                <Skeleton className="h-36 w-full rounded-2xl" />
                <Skeleton className="h-36 w-full rounded-2xl" />
              </div>
            ) : results.length > 0 ? (
              <div className="space-y-4">
                {results.map((result) => {
                  const meta = getTypeMeta(result.entity_type);
                  const Icon = meta.icon;
                  const isSelected = selectedEntityId === result.entity_id;

                  return (
                    <Card
                      key={`${result.entity_type}-${result.entity_id}`}
                      className={`rounded-2xl shadow-sm transition-all ${
                        isSelected
                          ? "border-[#245C3C] ring-1 ring-[#245C3C]/20"
                          : "border-slate-200"
                      }`}
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex min-w-0 gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-100 text-[#245C3C]">
                              <Icon size={20} />
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="truncate text-base font-bold text-slate-900">
                                  {formatLabel(result.label)}
                                </h3>

                                <Badge
                                  variant="secondary"
                                  className={`rounded-lg ${meta.badge}`}
                                >
                                  {meta.label}
                                </Badge>
                              </div>

                              <p className="mt-1 text-xs text-muted-foreground">
                                {result.entity_id}
                                {result.ontology_type
                                  ? ` · ${result.ontology_type}`
                                  : ""}
                              </p>

                              {result.description && (
                                <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                                  {result.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="block text-xs text-muted-foreground">
                              Relevance
                            </span>
                            <span className="mt-0.5 block text-sm font-bold text-[#245C3C]">
                              {formatScore(result.score)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="mr-1 text-xs text-muted-foreground">
                              Matched:
                            </span>

                            {(result.matched_on || []).map((field) => (
                              <span
                                key={field}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                              >
                                {formatLabel(field)}
                              </span>
                            ))}
                          </div>

                          <Button
                            variant={isSelected ? "default" : "outline"}
                            size="sm"
                            onClick={() => loadDiscovery(result.entity_id)}
                            disabled={
                              isSelected && discoveryLoading
                            }
                            className={`rounded-xl ${
                              isSelected
                                ? "bg-[#245C3C] text-white hover:bg-[#1d4a30]"
                                : ""
                            }`}
                          >
                            <Network size={14} className="mr-1.5" />
                            {isSelected && discoveryLoading
                              ? "Inspecting..."
                              : "Discover"}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card className="rounded-2xl shadow-sm">
                <CardContent className="p-10 text-center text-sm text-muted-foreground">
                  No ontological entities matched your search.
                </CardContent>
              </Card>
            )}
          </div>

          {/* Semantic discovery */}
          <div id="discovery-panel" className="xl:col-span-2">
            <Card className="sticky top-6 rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Network size={18} className="text-[#245C3C]" />
                  Semantic Discovery
                </CardTitle>
                <CardDescription>
                  Ontology relationships for the selected entity
                </CardDescription>
              </CardHeader>

              <CardContent>
                {!selectedEntityId ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm">
                      <Network size={20} />
                    </div>

                    <p className="mt-3 text-sm font-medium text-slate-700">
                      Select an entity
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      Choose a search result and click Discover to inspect its
                      properties and semantic connections.
                    </p>
                  </div>
                ) : discoveryLoading ? (
                  <div className="space-y-3">
                    <Skeleton className="h-20 w-full rounded-xl" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                    <Skeleton className="h-24 w-full rounded-xl" />
                  </div>
                ) : discoveryError ? (
                  <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {discoveryError}
                  </div>
                ) : discovery ? (
                  <div className="space-y-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">
                          {formatLabel(discovery.label)}
                        </h3>

                        {discovery.entity_type && (
                          <Badge
                            variant="secondary"
                            className={`rounded-lg ${
                              getTypeMeta(discovery.entity_type).badge
                            }`}
                          >
                            {getTypeMeta(discovery.entity_type).label}
                          </Badge>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {discovery.entity_id}
                      </p>

                      {discovery.description && (
                        <p className="mt-2 text-sm text-slate-600">
                          {discovery.description}
                        </p>
                      )}

                      {discovery.type_labels?.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {discovery.type_labels.map((typeLabel) => (
                            <span
                              key={typeLabel}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                            >
                              {formatLabel(typeLabel)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border-t pt-4">
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-800">
                          Relationships
                        </h4>
                        <Badge variant="secondary" className="rounded-lg">
                          {discovery.properties?.length || 0}
                        </Badge>
                      </div>

                      {discovery.properties?.length > 0 ? (
                        <div className="space-y-3">
                          {discovery.properties.map((property) => (
                            <div
                              key={`${property.direction}-${property.property_id}`}
                              className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-700">
                                  {formatLabel(property.property)}
                                </span>

                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                                    property.direction === "outgoing"
                                      ? "bg-green-100 text-green-800"
                                      : "bg-blue-100 text-blue-800"
                                  }`}
                                >
                                  {property.direction}
                                </span>
                              </div>

                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {(property.values || []).map((value) => {
                                  const canDiscover =
                                    value.is_resource && value.value_id;

                                  if (canDiscover) {
                                    return (
                                      <button
                                        key={`${value.value_id}-${value.value}`}
                                        type="button"
                                        onClick={() =>
                                          loadDiscovery(value.value_id)
                                        }
                                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-left text-xs text-slate-700 transition-colors hover:border-[#245C3C] hover:text-[#245C3C]"
                                      >
                                        {formatLabel(value.label || value.value)}
                                      </button>
                                    );
                                  }

                                  return (
                                    <span
                                      key={`${value.value}-${value.ontology_type}`}
                                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
                                    >
                                      {formatLabel(value.label || value.value)}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-muted-foreground">
                          No ontology relationships recorded for this entity.
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* Ontology schema */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers size={18} className="text-[#245C3C]" />
                  Ontology Schema Explorer
                </CardTitle>
                <CardDescription>
                  Browse classes and properties defined in the paddy
                  cultivation ontology
                </CardDescription>
              </div>

              <Badge variant="secondary" className="w-fit rounded-lg">
                {schemaClasses.length} classes · {schemaProperties.length}{" "}
                properties
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-5 pt-0">
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <form
                onSubmit={handleSchemaSubmit}
                className="flex flex-col gap-3 sm:flex-row"
              >
                <div className="relative flex-1">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={schemaSearchTerm}
                    onChange={(event) =>
                      setSchemaSearchTerm(event.target.value)
                    }
                    placeholder="Filter ontology classes and properties..."
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    type="submit"
                    disabled={schemaLoading}
                    className="h-11 rounded-xl bg-[#245C3C] px-4 text-white hover:bg-[#1d4a30]"
                  >
                    <Search size={15} className="mr-1.5" />
                    Filter
                  </Button>

                  {schemaSearchTerm && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSchemaClear}
                      className="h-11 rounded-xl"
                    >
                      <X size={15} className="mr-1.5" />
                      Clear
                    </Button>
                  )}
                </div>
              </form>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSchemaTab("classes")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    schemaTab === "classes"
                      ? "bg-[#245C3C] text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Classes ({schemaClasses.length})
                </button>

                <button
                  type="button"
                  onClick={() => setSchemaTab("properties")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    schemaTab === "properties"
                      ? "bg-[#245C3C] text-white"
                      : "bg-white text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Properties ({schemaProperties.length})
                </button>
              </div>
            </div>

            {schemaError ? (
              <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertCircle size={18} />
                {schemaError}
              </div>
            ) : schemaLoading ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
              </div>
            ) : schemaTab === "classes" ? (
              schemaClasses.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {schemaClasses.map((ontologyClass) => (
                    <div
                      key={ontologyClass.class_id}
                      className="rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-slate-800">
                            {formatLabel(ontologyClass.label)}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {ontologyClass.class_id}
                          </p>
                        </div>

                        <Badge
                          variant="secondary"
                          className="rounded-lg bg-green-50 text-green-800"
                        >
                          Class
                        </Badge>
                      </div>

                      {ontologyClass.description && (
                        <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                          {ontologyClass.description}
                        </p>
                      )}

                      {ontologyClass.parent_labels?.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            Parent:
                          </span>

                          {ontologyClass.parent_labels.map((parentLabel) => (
                            <span
                              key={parentLabel}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                            >
                              {formatLabel(parentLabel)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-muted-foreground">
                  No ontology classes match your filter.
                </div>
              )
            ) : schemaProperties.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {schemaProperties.map((property) => (
                  <div
                    key={property.property_id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-800">
                          {formatLabel(property.label)}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {property.property_id}
                        </p>
                      </div>

                      {property.property_type && (
                        <Badge
                          variant="secondary"
                          className="rounded-lg bg-blue-50 text-blue-800"
                        >
                          {formatLabel(property.property_type)}
                        </Badge>
                      )}
                    </div>

                    {property.description && (
                      <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                        {property.description}
                      </p>
                    )}

                    <div className="mt-3 space-y-1.5 text-[11px] text-slate-600">
                      {property.domain_labels?.length > 0 && (
                        <p>
                          <span className="text-muted-foreground">
                            Domain:{" "}
                          </span>
                          {property.domain_labels
                            .map(formatLabel)
                            .join(", ")}
                        </p>
                      )}

                      {property.range_labels?.length > 0 && (
                        <p>
                          <span className="text-muted-foreground">Range: </span>
                          {property.range_labels.map(formatLabel).join(", ")}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-muted-foreground">
                No ontology properties match your filter.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <div className="border-t pt-5 text-center text-xs text-muted-foreground">
        RiceLanka · Sri Lankan Paddy Cultivation Knowledge System
      </div>
    </div>
  );
}
