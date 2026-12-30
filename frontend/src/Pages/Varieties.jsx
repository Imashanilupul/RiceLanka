import { useEffect, useState } from "react";

import {
  getVarieties,
  getVarietyById,
  getVarietyFilters,
  compareVarieties,
} from "@/services/varietyService";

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
  Sprout,
  Wheat,
  TrendingUp,
  Clock,
  RefreshCw,
  AlertCircle,
  Search,
  Filter,
  Check,
  X,
  MapPin,
  ExternalLink,
  Layers,
} from "lucide-react";

const MAX_COMPARE = 4;

const emptyFilters = {
  districts: [],
  grain_shapes: [],
  pericarp_colours: [],
  recommended_for: [],
  maturity_days: { min: null, max: null },
  release_years: { min: null, max: null },
  reported_yield_t_per_ha: { min: null, max: null },
};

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

const deriveFiltersFromVarieties = (list) => {
  const districts = new Map();
  const grainShapes = new Map();
  const pericarpColours = new Map();
  const recommended = new Set();

  list.forEach((variety) => {
    if (variety.grain_shape_id) {
      grainShapes.set(
        variety.grain_shape_id,
        variety.grain_shape || variety.grain_shape_id
      );
    }

    if (variety.pericarp_colour_id) {
      pericarpColours.set(
        variety.pericarp_colour_id,
        variety.pericarp_colour || variety.pericarp_colour_id
      );
    }

    (variety.widely_cultivated_in_ids || []).forEach((districtId, index) => {
      districts.set(
        districtId,
        variety.widely_cultivated_in?.[index] || districtId
      );
    });

    if (variety.recommended_for) {
      recommended.add(variety.recommended_for);
    }
  });

  const toOptions = (map) =>
    [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => formatLabel(a.name).localeCompare(formatLabel(b.name)));

  return {
    ...emptyFilters,
    districts: toOptions(districts),
    grain_shapes: toOptions(grainShapes),
    pericarp_colours: toOptions(pericarpColours),
    recommended_for: [...recommended].sort(),
  };
};

export default function Varieties() {
  const [varieties, setVarieties] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);

  const [selectedVarietyId, setSelectedVarietyId] = useState(null);
  const [varietyDetail, setVarietyDetail] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [grainShapeFilter, setGrainShapeFilter] = useState("all");
  const [pericarpFilter, setPericarpFilter] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [recommendedFilter, setRecommendedFilter] = useState("all");

  const [compareIds, setCompareIds] = useState([]);
  const [comparison, setComparison] = useState([]);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState("");

  const fetchVarietyDetail = async (varietyId) => {
    setSelectedVarietyId(varietyId);
    setDetailLoading(true);
    setDetailError("");

    try {
      const data = await getVarietyById(varietyId);
      setVarietyDetail(data);
    } catch {
      setVarietyDetail(null);
      setDetailError(
        "Variety details could not be loaded. Check your backend connection."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const fetchVarieties = async () => {
    setLoading(true);
    setError("");

    const [varietiesResult, filtersResult] = await Promise.allSettled([
      getVarieties(),
      getVarietyFilters(),
    ]);

    let list = [];

    if (varietiesResult.status === "fulfilled") {
      list = Array.isArray(varietiesResult.value)
        ? varietiesResult.value
        : [];
      setVarieties(list);
    } else {
      setVarieties([]);
      setError("Varieties could not be loaded. Check your backend connection.");
    }

    if (filtersResult.status === "fulfilled") {
      const data = filtersResult.value || {};
      setFilters({
        ...emptyFilters,
        ...data,
        districts: Array.isArray(data.districts) ? data.districts : [],
        grain_shapes: Array.isArray(data.grain_shapes)
          ? data.grain_shapes
          : [],
        pericarp_colours: Array.isArray(data.pericarp_colours)
          ? data.pericarp_colours
          : [],
        recommended_for: Array.isArray(data.recommended_for)
          ? data.recommended_for
          : [],
      });
    } else {
      setFilters(deriveFiltersFromVarieties(list));
    }

    if (varietiesResult.status === "fulfilled") {
      if (list.length > 0) {
        const nextSelected =
          list.find((variety) => variety.variety_id === selectedVarietyId) ||
          list[0];

        fetchVarietyDetail(nextSelected.variety_id);
      } else {
        setSelectedVarietyId(null);
        setVarietyDetail(null);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchVarieties();
  }, []);

  useEffect(() => {
    if (compareIds.length < 2) return;

    let cancelled = false;

    const loadComparison = async () => {
      setComparisonLoading(true);
      setComparisonError("");

      try {
        const data = await compareVarieties(compareIds);

        if (!cancelled) {
          setComparison(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setComparison([]);
          setComparisonError(
            "Variety comparison could not be loaded. Check your backend connection."
          );
        }
      } finally {
        if (!cancelled) {
          setComparisonLoading(false);
        }
      }
    };

    loadComparison();

    return () => {
      cancelled = true;
    };
  }, [compareIds]);

  const toggleCompare = (varietyId) => {
    let nextIds = compareIds;

    if (compareIds.includes(varietyId)) {
      nextIds = compareIds.filter((id) => id !== varietyId);
    } else if (compareIds.length < MAX_COMPARE) {
      nextIds = [...compareIds, varietyId];
    }

    setCompareIds(nextIds);

    if (nextIds.length < 2) {
      setComparison([]);
      setComparisonError("");
      setComparisonLoading(false);
    }
  };

  const clearComparison = () => {
    setCompareIds([]);
    setComparison([]);
    setComparisonError("");
    setComparisonLoading(false);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setGrainShapeFilter("all");
    setPericarpFilter("all");
    setDistrictFilter("all");
    setRecommendedFilter("all");
  };

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredVarieties = varieties.filter((variety) => {
    const matchesGrainShape =
      grainShapeFilter === "all" ||
      variety.grain_shape_id === grainShapeFilter;

    const matchesPericarp =
      pericarpFilter === "all" ||
      variety.pericarp_colour_id === pericarpFilter;

    const matchesDistrict =
      districtFilter === "all" ||
      (variety.widely_cultivated_in_ids || []).includes(districtFilter);

    const matchesRecommended =
      recommendedFilter === "all" ||
      variety.recommended_for === recommendedFilter;

    const searchableText = [
      variety.variety,
      variety.variety_id,
      variety.grain_shape,
      variety.grain_shape_id,
      variety.pericarp_colour,
      variety.pericarp_colour_id,
      variety.recommended_for,
      ...(variety.widely_cultivated_in || []),
      ...(variety.sources || []),
    ]
      .filter(Boolean)
      .map((value) => `${value} ${formatLabel(value)}`)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    return (
      matchesGrainShape &&
      matchesPericarp &&
      matchesDistrict &&
      matchesRecommended &&
      matchesSearch
    );
  });

  const varietyCount = varieties.length;

  const maturityValues = varieties
    .map((variety) => Number(variety.maturity_days))
    .filter((value) => Number.isFinite(value) && value > 0);

  const averageMaturity =
    maturityValues.length > 0
      ? maturityValues.reduce((sum, value) => sum + value, 0) /
        maturityValues.length
      : null;

  const yieldValues = varieties
    .map((variety) => Number(variety.reported_yield_t_per_ha))
    .filter((value) => Number.isFinite(value));

  const highestYield = yieldValues.length > 0 ? Math.max(...yieldValues) : null;

  const newestVariety = varieties.reduce((newest, variety) => {
    if (variety.release_year === null || variety.release_year === undefined) {
      return newest;
    }

    if (
      !newest ||
      Number(variety.release_year) > Number(newest.release_year)
    ) {
      return variety;
    }

    return newest;
  }, null);

  const grainShapeCount = filters.grain_shapes.length;

  const summaryCards = [
    {
      title: "Paddy Varieties",
      value: formatNumber(varietyCount),
      unit: "varieties",
      description: "Improved varieties in the knowledge graph",
      icon: Sprout,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Average Maturity",
      value: formatNumber(averageMaturity),
      unit: "days",
      description: "Mean maturity period across varieties",
      icon: Clock,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Highest Yield",
      value: formatNumber(highestYield),
      unit: "t / ha",
      description: "Best reported average yield",
      icon: TrendingUp,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "Newest Release",
      value: newestVariety
        ? formatNumber(newestVariety.release_year)
        : "—",
      description: newestVariety
        ? `${formatLabel(newestVariety.variety)} · ${grainShapeCount} grain shape${
            grainShapeCount === 1 ? "" : "s"
          }`
        : "No release year recorded",
      icon: Layers,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    grainShapeFilter !== "all" ||
    pericarpFilter !== "all" ||
    districtFilter !== "all" ||
    recommendedFilter !== "all";

  const comparisonRows = [
    {
      label: "Grain Shape",
      render: (variety) => formatLabel(variety.grain_shape),
    },
    {
      label: "Pericarp Colour",
      render: (variety) => formatLabel(variety.pericarp_colour),
    },
    {
      label: "Maturity",
      render: (variety) =>
        variety.maturity_days !== null &&
        variety.maturity_days !== undefined
          ? `${formatNumber(variety.maturity_days)} days`
          : "—",
    },
    {
      label: "Release Year",
      render: (variety) => formatNumber(variety.release_year),
    },
    {
      label: "Reported Yield",
      render: (variety) =>
        variety.reported_yield_t_per_ha !== null &&
        variety.reported_yield_t_per_ha !== undefined
          ? `${formatNumber(variety.reported_yield_t_per_ha)} t/ha`
          : "—",
    },
    {
      label: "Recommended For",
      render: (variety) => formatLabel(variety.recommended_for),
    },
    {
      label: "Widely Cultivated In",
      render: (variety) =>
        variety.widely_cultivated_in?.length > 0
          ? variety.widely_cultivated_in.map(formatLabel).join(", ")
          : "—",
    },
    {
      label: "Sources",
      render: (variety) =>
        variety.sources?.length > 0
          ? variety.sources.map(formatLabel).join(", ")
          : "—",
    },
  ];

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Rice Varieties
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Live Data
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore Sri Lankan paddy varieties, their traits, yields and
            recommended cultivation areas.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchVarieties}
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

      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              PADDY VARIETY CATALOGUE
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {loading
                ? "Loading..."
                : `${formatNumber(varietyCount)} Paddy Variet${
                    varietyCount === 1 ? "y" : "ies"
                  }`}
            </h2>

            <p className="mt-2 max-w-lg text-sm text-green-100/70">
              Compare grain characteristics, maturity periods, reported yields
              and cultivation recommendations from the knowledge graph.
            </p>
          </div>

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <Sprout size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* KPI cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Variety Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Key indicators across all recorded paddy varieties
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <SummaryCard key={card.title} {...card} />
          ))}
        </div>
      </section>

      {/* Filters */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="space-y-4 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Search varieties, traits or sources..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
                />
              </div>

              {hasActiveFilters && (
                <Button
                  variant="outline"
                  onClick={clearFilters}
                  className="h-11 rounded-xl"
                >
                  <X size={16} className="mr-2" />
                  Clear Filters
                </Button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Filter size={12} />
                  Grain Shape
                </span>

                <select
                  value={grainShapeFilter}
                  onChange={(event) => setGrainShapeFilter(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Grain Shapes</option>

                  {filters.grain_shapes.map((option) => (
                    <option key={option.id} value={option.id}>
                      {formatLabel(option.name)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Filter size={12} />
                  Pericarp Colour
                </span>

                <select
                  value={pericarpFilter}
                  onChange={(event) => setPericarpFilter(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Pericarp Colours</option>

                  {filters.pericarp_colours.map((option) => (
                    <option key={option.id} value={option.id}>
                      {formatLabel(option.name)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <MapPin size={12} />
                  Cultivation District
                </span>

                <select
                  value={districtFilter}
                  onChange={(event) => setDistrictFilter(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Districts</option>

                  {filters.districts.map((option) => (
                    <option key={option.id} value={option.id}>
                      {formatLabel(option.name)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Wheat size={12} />
                  Recommended For
                </span>

                <select
                  value={recommendedFilter}
                  onChange={(event) => setRecommendedFilter(event.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                >
                  <option value="all">All Recommendations</option>

                  {filters.recommended_for.map((option) => (
                    <option key={option} value={option}>
                      {formatLabel(option)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Variety list and detail */}
      <section className="grid gap-5 xl:grid-cols-5">
        {/* Variety list */}
        <Card className="rounded-2xl shadow-sm xl:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">All Varieties</CardTitle>
                <CardDescription>
                  Select a variety to view its detailed profile or add it to a
                  comparison
                </CardDescription>
              </div>

              <Badge variant="secondary" className="rounded-lg">
                {filteredVarieties.length} shown
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-4 p-6">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : filteredVarieties.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">Variety</th>
                      <th className="px-6 py-4 font-semibold">Grain Shape</th>
                      <th className="px-6 py-4 font-semibold">Pericarp</th>
                      <th className="px-6 py-4 font-semibold">Maturity</th>
                      <th className="px-6 py-4 font-semibold">Yield (t/ha)</th>
                      <th className="px-6 py-4 font-semibold">Compare</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredVarieties.map((variety) => {
                      const isSelected =
                        variety.variety_id === selectedVarietyId;
                      const isCompared = compareIds.includes(variety.variety_id);

                      return (
                        <tr
                          key={variety.variety_id}
                          onClick={() =>
                            fetchVarietyDetail(variety.variety_id)
                          }
                          className={`cursor-pointer border-b last:border-0 transition-colors ${
                            isSelected
                              ? "bg-green-50"
                              : "hover:bg-green-50/50"
                          }`}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  isSelected
                                    ? "bg-[#245C3C]"
                                    : "bg-slate-300"
                                }`}
                              />

                              <div>
                                <span className="font-medium text-slate-800">
                                  {formatLabel(variety.variety)}
                                </span>
                                {variety.release_year && (
                                  <p className="text-xs text-muted-foreground">
                                    Released {variety.release_year}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatLabel(variety.grain_shape)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatLabel(variety.pericarp_colour)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {variety.maturity_days
                              ? `${formatNumber(variety.maturity_days)} days`
                              : "—"}
                          </td>

                          <td className="px-6 py-4 font-semibold text-green-700">
                            {formatNumber(variety.reported_yield_t_per_ha)}
                          </td>

                          <td className="px-6 py-4">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleCompare(variety.variety_id);
                              }}
                              disabled={
                                !isCompared &&
                                compareIds.length >= MAX_COMPARE
                              }
                              title={
                                isCompared
                                  ? "Remove from comparison"
                                  : "Add to comparison"
                              }
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                                isCompared
                                  ? "border-[#245C3C] bg-[#245C3C] text-white"
                                  : "border-slate-200 bg-white text-slate-500 hover:border-[#245C3C] hover:text-[#245C3C]"
                              }`}
                            >
                              {isCompared ? (
                                <Check size={15} />
                              ) : (
                                <span className="text-base leading-none">+</span>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No varieties match your filters.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Variety detail */}
        <Card className="rounded-2xl shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Variety Profile</CardTitle>
            <CardDescription>
              Detailed traits and sources for the selected variety
            </CardDescription>
          </CardHeader>

          <CardContent>
            {detailLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-2/3" />
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-28 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : detailError ? (
              <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <AlertCircle size={18} />
                {detailError}
              </div>
            ) : varietyDetail ? (
              <div className="space-y-6">
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {formatLabel(varietyDetail.variety)}
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge
                          variant="secondary"
                          className="rounded-lg bg-green-100 text-green-800"
                        >
                          <Wheat size={12} className="mr-1" />
                          {formatLabel(varietyDetail.grain_shape)}
                        </Badge>

                        <Badge variant="outline" className="rounded-lg">
                          {formatLabel(varietyDetail.pericarp_colour)}
                        </Badge>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleCompare(varietyDetail.variety_id)}
                      disabled={
                        !compareIds.includes(varietyDetail.variety_id) &&
                        compareIds.length >= MAX_COMPARE
                      }
                      className="rounded-xl"
                    >
                      {compareIds.includes(varietyDetail.variety_id) ? (
                        <>
                          <Check size={14} className="mr-1.5" />
                          Added
                        </>
                      ) : (
                        <>
                          <span className="mr-1.5 text-base leading-none">+</span>
                          Compare
                        </>
                      )}
                    </Button>
                  </div>

                  <p className="mt-3 text-xs text-muted-foreground">
                    Identifier:{" "}
                    <span className="font-medium text-slate-600">
                      {varietyDetail.variety_id}
                    </span>
                  </p>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">Maturity</p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {formatNumber(varietyDetail.maturity_days)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        days
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">
                      Reported Yield
                    </p>
                    <p className="mt-1 text-lg font-bold text-green-700">
                      {formatNumber(varietyDetail.reported_yield_t_per_ha)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        t/ha
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">
                      Release Year
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {formatNumber(varietyDetail.release_year)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">
                      Cultivation Districts
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {varietyDetail.widely_cultivated_in?.length ?? 0}
                    </p>
                  </div>
                </div>

                {/* Traits */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Sprout size={16} className="text-[#245C3C]" />
                    Agronomic Traits
                  </h3>

                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
                      <span className="text-xs text-muted-foreground">
                        Grain Shape
                      </span>
                      <span className="text-right text-sm font-medium text-slate-800">
                        {formatLabel(varietyDetail.grain_shape)}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
                      <span className="text-xs text-muted-foreground">
                        Pericarp Colour
                      </span>
                      <span className="text-right text-sm font-medium text-slate-800">
                        {formatLabel(varietyDetail.pericarp_colour)}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
                      <span className="text-xs text-muted-foreground">
                        Recommended For
                      </span>
                      <span className="text-right text-sm font-medium text-slate-800">
                        {formatLabel(varietyDetail.recommended_for)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Districts */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <MapPin size={16} className="text-[#7BAE45]" />
                    Widely Cultivated In
                  </h3>

                  {varietyDetail.widely_cultivated_in?.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {varietyDetail.widely_cultivated_in.map((district) => (
                        <Badge
                          key={district}
                          variant="secondary"
                          className="rounded-lg bg-green-50 text-green-800"
                        >
                          {formatLabel(district)}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No districts recorded for this variety.
                    </p>
                  )}
                </div>

                {/* Sources */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Layers size={16} className="text-blue-600" />
                    Data Sources
                  </h3>

                  {varietyDetail.sources?.length > 0 ? (
                    <div className="space-y-2">
                      {varietyDetail.sources.map((source, index) => {
                        const url = varietyDetail.source_urls?.[index];

                        return (
                          <div
                            key={`${source}-${index}`}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                          >
                            <span className="text-sm font-medium text-slate-700">
                              {formatLabel(source)}
                            </span>

                            {url && (
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 text-xs font-medium text-[#245C3C] hover:underline"
                              >
                                View
                                <ExternalLink size={12} />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No sources recorded for this variety.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                Select a variety to view its profile.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Comparison */}
      {compareIds.length > 0 && (
        <section>
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Layers size={18} className="text-[#245C3C]" />
                    Variety Comparison
                  </CardTitle>
                  <CardDescription>
                    Compare traits side by side for selected paddy varieties
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="rounded-lg">
                    {compareIds.length} / {MAX_COMPARE} selected
                  </Badge>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearComparison}
                    className="rounded-xl"
                  >
                    <X size={14} className="mr-1.5" />
                    Clear
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {compareIds.length < 2 ? (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  Select at least two varieties to compare their traits.
                </div>
              ) : comparisonLoading ? (
                <div className="space-y-3 p-6">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : comparisonError ? (
                <div className="p-6">
                  <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <AlertCircle size={18} />
                    {comparisonError}
                  </div>
                </div>
              ) : comparison.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                        <th className="w-44 px-6 py-4 font-semibold">Trait</th>

                        {comparison.map((variety) => (
                          <th
                            key={variety.variety_id}
                            className="min-w-40 px-6 py-4 font-semibold"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold normal-case text-slate-800">
                                {formatLabel(variety.variety)}
                              </span>

                              <button
                                type="button"
                                onClick={() => toggleCompare(variety.variety_id)}
                                title="Remove from comparison"
                                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {comparisonRows.map((row) => (
                        <tr
                          key={row.label}
                          className="border-b last:border-0"
                        >
                          <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                            {row.label}
                          </td>

                          {comparison.map((variety) => (
                            <td
                              key={`${row.label}-${variety.variety_id}`}
                              className="px-6 py-4 text-slate-700"
                            >
                              {row.render(variety)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-10 text-center text-sm text-muted-foreground">
                  No comparison data available for the selected varieties.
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
