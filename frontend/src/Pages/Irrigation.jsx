import { useEffect, useState } from "react";

import {
  getIrrigationRecords,
  getIrrigationTypes,
  compareIrrigationTypes,
} from "@/services/irrigationService";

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
  Droplets,
  Layers,
  Wheat,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  Search,
  MapPin,
  Filter,
  Check,
  X,
} from "lucide-react";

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

export default function Irrigation() {
  const [types, setTypes] = useState([]);
  const [records, setRecords] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [systemFilter, setSystemFilter] = useState("all");

  const [compareTypeIds, setCompareTypeIds] = useState([]);
  const [comparison, setComparison] = useState([]);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState("");
  const [dataVersion, setDataVersion] = useState(0);

  const fetchIrrigationData = async () => {
    setLoading(true);
    setError("");

    const [typesResult, recordsResult] = await Promise.allSettled([
      getIrrigationTypes(),
      getIrrigationRecords({ limit: 300 }),
    ]);

    let loadedTypes = [];
    let hasError = false;

    if (typesResult.status === "fulfilled") {
      loadedTypes = Array.isArray(typesResult.value)
        ? typesResult.value
        : [];
      setTypes(loadedTypes);
    } else {
      setTypes([]);
      hasError = true;
    }

    if (recordsResult.status === "fulfilled") {
      setRecords(
        Array.isArray(recordsResult.value) ? recordsResult.value : []
      );
    } else {
      setRecords([]);
      hasError = true;
    }

    if (hasError) {
      setError(
        "Some irrigation data could not be loaded. Check your backend connection."
      );
    }

    const availableIds = loadedTypes.map(
      (type) => type.irrigation_system_id
    );

    setCompareTypeIds((current) => {
      const valid = current.filter((id) => availableIds.includes(id));

      if (valid.length > 0) return valid;

      return availableIds;
    });

    setDataVersion((version) => version + 1);
    setLoading(false);
  };

  useEffect(() => {
    fetchIrrigationData();
  }, []);

  useEffect(() => {
    if (compareTypeIds.length < 2) return;

    let cancelled = false;

    const loadComparison = async () => {
      setComparisonLoading(true);
      setComparisonError("");

      try {
        const data = await compareIrrigationTypes(compareTypeIds);

        if (!cancelled) {
          setComparison(Array.isArray(data) ? data : []);
        }
      } catch {
        if (!cancelled) {
          setComparison([]);
          setComparisonError(
            "Irrigation comparison could not be loaded. Check your backend connection."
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
  }, [compareTypeIds, dataVersion]);

  const toggleCompareType = (typeId) => {
    const nextIds = compareTypeIds.includes(typeId)
      ? compareTypeIds.filter((id) => id !== typeId)
      : [...compareTypeIds, typeId];

    setCompareTypeIds(nextIds);

    if (nextIds.length < 2) {
      setComparison([]);
      setComparisonError("");
      setComparisonLoading(false);
    }
  };

  const clearComparison = () => {
    setCompareTypeIds([]);
    setComparison([]);
    setComparisonError("");
    setComparisonLoading(false);
  };

  const clearFilters = () => {
    setSearchTerm("");
    setDistrictFilter("all");
    setSeasonFilter("all");
    setSystemFilter("all");
  };

  const districtOptions = [
    ...new Map(
      records
        .filter((record) => record.district_id)
        .map((record) => [
          record.district_id,
          formatLabel(record.district || record.district_id),
        ])
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const seasonOptions = [
    ...new Map(
      records
        .filter((record) => record.season_id)
        .map((record) => [
          record.season_id,
          formatLabel(record.season || record.season_id),
        ])
    ).entries(),
  ];

  const systemOptions =
    types.length > 0
      ? types.map((type) => ({
          id: type.irrigation_system_id,
          name: formatLabel(
            type.irrigation_system || type.irrigation_system_id
          ),
        }))
      : [
          ...new Map(
            records
              .filter((record) => record.irrigation_system_id)
              .map((record) => [
                record.irrigation_system_id,
                formatLabel(
                  record.irrigation_system || record.irrigation_system_id
                ),
              ])
          ).entries(),
        ].map(([id, name]) => ({ id, name }));

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredRecords = records.filter((record) => {
    const matchesDistrict =
      districtFilter === "all" || record.district_id === districtFilter;

    const matchesSeason =
      seasonFilter === "all" || record.season_id === seasonFilter;

    const matchesSystem =
      systemFilter === "all" ||
      record.irrigation_system_id === systemFilter;

    const searchableText = [
      record.district,
      record.district_id,
      record.season,
      record.season_id,
      record.irrigation_system,
      record.irrigation_system_id,
      record.record,
      record.record_id,
    ]
      .filter(Boolean)
      .map((value) => `${value} ${formatLabel(value)}`)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    return (
      matchesDistrict &&
      matchesSeason &&
      matchesSystem &&
      matchesSearch
    );
  });

  const typeCount = types.length;
  const recordCount = records.length;

  const totalHarvested = records
    .map((record) => Number(record.harvested_extent_ha))
    .filter((value) => Number.isFinite(value))
    .reduce((sum, value) => sum + value, 0);

  const yieldValues = records
    .map((record) => Number(record.average_yield_kg_per_ha))
    .filter((value) => Number.isFinite(value));

  const averageYield =
    yieldValues.length > 0
      ? yieldValues.reduce((sum, value) => sum + value, 0) /
        yieldValues.length
      : null;

  const summaryCards = [
    {
      title: "Irrigation Types",
      value: formatNumber(typeCount),
      unit: "types",
      description: "Irrigation system categories in the knowledge graph",
      icon: Droplets,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Irrigation Records",
      value: formatNumber(recordCount),
      unit: "records",
      description: "District-season irrigation statistics",
      icon: Layers,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Harvested Extent",
      value: formatNumber(totalHarvested),
      unit: "ha",
      description: "Total harvested land across irrigation records",
      icon: Wheat,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "Average Yield",
      value: formatNumber(averageYield),
      unit: "kg / ha",
      description: "Mean yield across irrigation records",
      icon: TrendingUp,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    districtFilter !== "all" ||
    seasonFilter !== "all" ||
    systemFilter !== "all";

  const comparisonRows = [
    {
      label: "Records",
      render: (type) => formatNumber(type.record_count),
    },
    {
      label: "Districts Covered",
      render: (type) => formatNumber(type.district_count),
    },
    {
      label: "Seasons Covered",
      render: (type) => formatNumber(type.season_count),
    },
    {
      label: "Average Yield (kg/ha)",
      render: (type) =>
        formatNumber(type.average_yield_kg_per_ha),
    },
    {
      label: "Average Yield (bu/acre)",
      render: (type) =>
        formatNumber(type.average_yield_bu_per_acre),
    },
    {
      label: "Harvested Extent (ha)",
      render: (type) => formatNumber(type.harvested_extent_ha),
    },
    {
      label: "Harvested Extent (acres)",
      render: (type) => formatNumber(type.harvested_extent_acres),
    },
    {
      label: "Sown Extent (ha)",
      render: (type) => formatNumber(type.sown_extent_ha),
    },
    {
      label: "Sown Extent (acres)",
      render: (type) => formatNumber(type.sown_extent_acres),
    },
  ];

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Irrigation
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Live Data
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore irrigation systems, district-season records and
            comparative performance across Sri Lanka.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchIrrigationData}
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
              IRRIGATION SYSTEMS
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {loading
                ? "Loading..."
                : `${formatNumber(typeCount)} Irrigation Type${
                    typeCount === 1 ? "" : "s"
                  }`}
            </h2>

            <p className="mt-2 max-w-lg text-sm text-green-100/70">
              Compare major schemes, minor schemes and rainfed cultivation
              using district and season level statistics.
            </p>
          </div>

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <Droplets size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* KPI cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Irrigation Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Key indicators across all irrigation records
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <SummaryCard key={card.title} {...card} />
          ))}
        </div>
      </section>

      {/* Irrigation types */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Irrigation System Types
          </h2>
          <p className="text-sm text-muted-foreground">
            Aggregated performance for each irrigation system type
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
            <Skeleton className="h-56 w-full rounded-2xl" />
          </div>
        ) : types.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {types.map((type) => {
              const isSelected = compareTypeIds.includes(
                type.irrigation_system_id
              );

              return (
                <Card
                  key={type.irrigation_system_id}
                  className={`rounded-2xl shadow-sm transition-all ${
                    isSelected
                      ? "border-[#245C3C] ring-1 ring-[#245C3C]/20"
                      : "border-slate-200"
                  }`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                          <Droplets size={20} />
                        </div>

                        <h3 className="mt-3 text-base font-bold text-slate-900">
                          {formatLabel(type.irrigation_system)}
                        </h3>

                        <p className="mt-1 text-xs text-muted-foreground">
                          {type.irrigation_system_id}
                        </p>
                      </div>

                      <Button
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        onClick={() =>
                          toggleCompareType(type.irrigation_system_id)
                        }
                        className={`rounded-xl ${
                          isSelected
                            ? "bg-[#245C3C] text-white hover:bg-[#1d4a30]"
                            : ""
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check size={14} className="mr-1.5" />
                            Selected
                          </>
                        ) : (
                          "Compare"
                        )}
                      </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Average Yield
                        </p>
                        <p className="mt-1 text-base font-bold text-green-700">
                          {formatNumber(type.average_yield_kg_per_ha)}
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                            kg/ha
                          </span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Harvested
                        </p>
                        <p className="mt-1 text-base font-bold text-slate-800">
                          {formatNumber(type.harvested_extent_ha)}
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                            ha
                          </span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Sown
                        </p>
                        <p className="mt-1 text-base font-bold text-slate-800">
                          {formatNumber(type.sown_extent_ha)}
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                            ha
                          </span>
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs text-muted-foreground">
                          Coverage
                        </p>
                        <p className="mt-1 text-base font-bold text-slate-800">
                          {formatNumber(type.record_count)}
                          <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                            records
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-muted-foreground">
                      {formatNumber(type.district_count)} district
                      {type.district_count === 1 ? "" : "s"} ·{" "}
                      {formatNumber(type.season_count)} season
                      {type.season_count === 1 ? "" : "s"}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="rounded-2xl shadow-sm">
            <CardContent className="p-10 text-center text-sm text-muted-foreground">
              No irrigation types available.
            </CardContent>
          </Card>
        )}
      </section>

      {/* Comparison */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers size={18} className="text-[#245C3C]" />
                  Irrigation System Comparison
                </CardTitle>
                <CardDescription>
                  Compare aggregated performance of selected irrigation types
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="rounded-lg">
                  {compareTypeIds.length} selected
                </Badge>

                {compareTypeIds.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearComparison}
                    className="rounded-xl"
                  >
                    <X size={14} className="mr-1.5" />
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {compareTypeIds.length < 2 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                Select at least two irrigation types to compare their
                performance.
              </div>
            ) : loading || comparisonLoading ? (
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
                      <th className="w-56 px-6 py-4 font-semibold">Metric</th>

                      {comparison.map((type) => (
                        <th
                          key={type.irrigation_system_id}
                          className="min-w-44 px-6 py-4 font-semibold"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold normal-case text-slate-800">
                              {formatLabel(type.irrigation_system)}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                toggleCompareType(type.irrigation_system_id)
                              }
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
                      <tr key={row.label} className="border-b last:border-0">
                        <td className="px-6 py-4 text-xs font-medium text-muted-foreground">
                          {row.label}
                        </td>

                        {comparison.map((type) => (
                          <td
                            key={`${row.label}-${type.irrigation_system_id}`}
                            className="px-6 py-4 text-slate-700"
                          >
                            {row.render(type)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No comparison data available for the selected irrigation types.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Records */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Irrigation Records
                </CardTitle>
                <CardDescription>
                  District and season level irrigation statistics
                </CardDescription>
              </div>

              <Badge variant="secondary" className="rounded-lg">
                {filteredRecords.length} shown
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-5 pt-0">
            {/* Filters */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search districts, seasons or irrigation systems..."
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

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <MapPin size={12} />
                    District
                  </span>

                  <select
                    value={districtFilter}
                    onChange={(event) =>
                      setDistrictFilter(event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                  >
                    <option value="all">All Districts</option>

                    {districtOptions.map(([districtId, districtName]) => (
                      <option key={districtId} value={districtId}>
                        {districtName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Layers size={12} />
                    Season
                  </span>

                  <select
                    value={seasonFilter}
                    onChange={(event) => setSeasonFilter(event.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                  >
                    <option value="all">All Seasons</option>

                    {seasonOptions.map(([seasonId, seasonName]) => (
                      <option key={seasonId} value={seasonId}>
                        {seasonName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Filter size={12} />
                    Irrigation System
                  </span>

                  <select
                    value={systemFilter}
                    onChange={(event) => setSystemFilter(event.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                  >
                    <option value="all">All Systems</option>

                    {systemOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Table */}
            {loading ? (
              <div className="space-y-4 px-2 py-4">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            ) : filteredRecords.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">District</th>
                      <th className="px-6 py-4 font-semibold">Season</th>
                      <th className="px-6 py-4 font-semibold">
                        Irrigation System
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Avg Yield (kg/ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Harvested (ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Sown (ha)
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredRecords.map((record) => (
                      <tr
                        key={record.record_id}
                        className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                      >
                        <td className="px-6 py-4 font-medium text-slate-800">
                          {formatLabel(record.district)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatLabel(record.season)}
                        </td>

                        <td className="px-6 py-4">
                          <Badge
                            variant="secondary"
                            className="rounded-lg bg-blue-50 text-blue-800"
                          >
                            <Droplets size={12} className="mr-1" />
                            {formatLabel(record.irrigation_system)}
                          </Badge>
                        </td>

                        <td className="px-6 py-4 font-semibold text-green-700">
                          {formatNumber(record.average_yield_kg_per_ha)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(record.harvested_extent_ha)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(record.sown_extent_ha)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No irrigation records match your filters.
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
