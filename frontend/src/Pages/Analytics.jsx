import { useEffect, useState } from "react";

import {
  getNationalStatistics,
  getDistrictStatistics,
  getSeasons,
} from "@/services/statisticsService";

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
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  AreaChart,
  Area,
  BarChart,
  Bar,
} from "recharts";

import {
  ChartNoAxesCombined,
  Wheat,
  TrendingUp,
  Sprout,
  Layers,
  RefreshCw,
  AlertCircle,
  Search,
  MapPin,
  Filter,
  X,
  Trophy,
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

const formatSeasonLabel = (value) => {
  if (!value) return "—";

  return String(value).replaceAll("_", " ");
};

export default function Analytics() {
  const [nationalStats, setNationalStats] = useState([]);
  const [districtStats, setDistrictStats] = useState([]);
  const [seasons, setSeasons] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedSeasonId, setSelectedSeasonId] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [provinceFilter, setProvinceFilter] = useState("all");

  const fetchAnalyticsData = async () => {
    setLoading(true);
    setError("");

    const [nationalResult, districtResult, seasonsResult] =
      await Promise.allSettled([
        getNationalStatistics(),
        getDistrictStatistics({ limit: 300 }),
        getSeasons(),
      ]);

    let hasError = false;
    let loadedNational = [];
    let loadedSeasons = [];

    if (nationalResult.status === "fulfilled") {
      loadedNational = Array.isArray(nationalResult.value)
        ? nationalResult.value
        : [];
      setNationalStats(loadedNational);
    } else {
      setNationalStats([]);
      hasError = true;
    }

    if (districtResult.status === "fulfilled") {
      setDistrictStats(
        Array.isArray(districtResult.value) ? districtResult.value : []
      );
    } else {
      setDistrictStats([]);
      hasError = true;
    }

    if (seasonsResult.status === "fulfilled") {
      loadedSeasons = Array.isArray(seasonsResult.value)
        ? seasonsResult.value
        : [];
      setSeasons(loadedSeasons);
    } else {
      loadedSeasons = loadedNational.map((statistic) => ({
        season_id: statistic.season_id,
        season: statistic.season,
        season_type: statistic.season_type,
        cultivation_year: statistic.cultivation_year,
        national_record_count: 1,
        district_record_count: 0,
        district_count: 0,
        production_mt: statistic.production_mt,
        average_yield_kg_per_ha: statistic.average_yield_kg_per_ha,
        harvested_extent_ha: statistic.harvested_extent_ha,
        sown_extent_ha: statistic.sown_extent_ha,
      }));
      setSeasons(loadedSeasons);
      hasError = true;
    }

    if (hasError) {
      setError(
        "Some analytics data could not be loaded. Check your backend connection."
      );
    }

    setSelectedSeasonId((current) => {
      const availableIds = loadedSeasons.map((season) => season.season_id);

      if (current !== "all" && availableIds.includes(current)) {
        return current;
      }

      if (loadedNational.length > 0) {
        return loadedNational[0].season_id;
      }

      return availableIds[0] || "all";
    });

    setLoading(false);
  };

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  const chronologicalNational = [...nationalStats].reverse();

  const latestNational = nationalStats[0] || null;

  const selectedNational =
    selectedSeasonId === "all"
      ? latestNational
      : nationalStats.find(
          (statistic) => statistic.season_id === selectedSeasonId
        ) || latestNational;

  const selectedSeason = seasons.find(
    (season) => season.season_id === selectedSeasonId
  );

  const districtOptions = [
    ...new Map(
      districtStats
        .filter((statistic) => statistic.district_id)
        .map((statistic) => [
          statistic.district_id,
          formatLabel(statistic.district || statistic.district_id),
        ])
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const provinceOptions = [
    ...new Map(
      districtStats
        .filter((statistic) => statistic.province_id)
        .map((statistic) => [
          statistic.province_id,
          formatLabel(statistic.province || statistic.province_id),
        ])
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredDistricts = districtStats.filter((statistic) => {
    const matchesSeason =
      selectedSeasonId === "all" ||
      statistic.season_id === selectedSeasonId;

    const matchesDistrict =
      districtFilter === "all" || statistic.district_id === districtFilter;

    const matchesProvince =
      provinceFilter === "all" || statistic.province_id === provinceFilter;

    const searchableText = [
      statistic.district,
      statistic.district_id,
      statistic.province,
      statistic.province_id,
      statistic.season,
      statistic.season_id,
      statistic.dominant_irrigation,
      statistic.dominant_irrigation_id,
    ]
      .filter(Boolean)
      .map((value) => `${value} ${formatLabel(value)}`)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    return (
      matchesSeason &&
      matchesDistrict &&
      matchesProvince &&
      matchesSearch
    );
  });

  const districtChartMap = new Map();

  filteredDistricts.forEach((statistic) => {
    const key = statistic.district_id || statistic.district;
    const entry = districtChartMap.get(key) || {
      district: formatLabel(statistic.district),
      production_mt: 0,
      harvested_extent_ha: 0,
    };

    entry.production_mt += Number(statistic.production_mt) || 0;
    entry.harvested_extent_ha += Number(statistic.harvested_extent_ha) || 0;

    districtChartMap.set(key, entry);
  });

  const topDistricts = [...districtChartMap.values()]
    .sort((a, b) => b.production_mt - a.production_mt)
    .slice(0, 8);

  const districtSummary = [...districtChartMap.values()];
  const coveredDistricts = districtSummary.length;

  const totalDistrictProduction = districtSummary.reduce(
    (sum, district) => sum + district.production_mt,
    0
  );

  const leadingDistrict = districtSummary[0] || null;

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    districtFilter !== "all" ||
    provinceFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setDistrictFilter("all");
    setProvinceFilter("all");
  };

  const summaryCards = [
    {
      title: "National Production",
      value: formatNumber(selectedNational?.production_mt),
      unit: "MT",
      description:
        selectedSeasonId === "all"
          ? "Latest recorded national production"
          : `${formatSeasonLabel(
              selectedNational?.season
            )} national production`,
      icon: Wheat,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Average Yield",
      value: formatNumber(selectedNational?.average_yield_kg_per_ha),
      unit: "kg / ha",
      description: "National average paddy yield",
      icon: TrendingUp,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Harvested Extent",
      value: formatNumber(selectedNational?.harvested_extent_ha),
      unit: "ha",
      description: "Gross harvested paddy land",
      icon: Sprout,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "District Coverage",
      value: formatNumber(coveredDistricts),
      unit: "districts",
      description:
        leadingDistrict
          ? `Leader: ${leadingDistrict.district} · ${formatNumber(
              leadingDistrict.production_mt
            )} MT`
          : "Districts with statistics in scope",
      icon: Layers,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  const selectedSeasonDisplay =
    selectedSeasonId === "all"
      ? "All Seasons"
      : formatSeasonLabel(selectedSeason?.season || selectedNational?.season);

  const selectedSeasonMeta =
    selectedSeasonId === "all"
      ? "Combined national and district statistics across recorded seasons"
      : [
          selectedSeason?.season_type,
          selectedSeason?.cultivation_year,
        ]
          .filter(Boolean)
          .join(" · ") || "National and district cultivation statistics";

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Analytics
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Live Data
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Analyze national and district paddy statistics across cultivation
            seasons.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchAnalyticsData}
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

      {/* Scope banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              ANALYTICS SCOPE
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {loading ? "Loading..." : selectedSeasonDisplay}
            </h2>

            <p className="mt-2 max-w-xl text-sm text-green-100/70">
              {selectedSeasonMeta}
            </p>

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-green-100/80">
              <span>{nationalStats.length} national records</span>
              <span>{districtStats.length} district records</span>
              <span>{seasons.length} seasons</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="space-y-1.5">
              <span className="block text-xs font-medium text-green-200">
                Cultivation Season
              </span>

              <select
                value={selectedSeasonId}
                onChange={(event) => setSelectedSeasonId(event.target.value)}
                disabled={loading}
                className="h-11 min-w-52 rounded-xl border border-white/20 bg-white/10 px-4 text-sm text-white outline-none transition-colors focus:border-[#A5C94D]"
              >
                <option value="all" className="text-slate-900">
                  All Seasons
                </option>

                {seasons.map((season) => (
                  <option
                    key={season.season_id}
                    value={season.season_id}
                    className="text-slate-900"
                  >
                    {formatSeasonLabel(season.season)}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
              <ChartNoAxesCombined size={34} />
            </div>
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* KPI cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Key Statistics
          </h2>
          <p className="text-sm text-muted-foreground">
            National indicators for the selected season scope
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

      {/* Charts */}
      <section className="grid gap-5 xl:grid-cols-5">
        {/* National production trends */}
        <Card className="rounded-2xl shadow-sm xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">
              National Production Trend
            </CardTitle>
            <CardDescription>
              Recorded national paddy production across seasons
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <Skeleton className="h-[300px] w-full rounded-xl" />
            ) : chronologicalNational.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart
                  data={chronologicalNational}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="analyticsProductionGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#245C3C"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#245C3C"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E8EEE8"
                  />

                  <XAxis
                    dataKey="season"
                    tickFormatter={formatSeasonLabel}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={65}
                  />

                  <Tooltip
                    labelFormatter={formatSeasonLabel}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                    }}
                    formatter={(value) => [
                      `${formatNumber(value)} MT`,
                      "Production",
                    ]}
                  />

                  <Area
                    type="monotone"
                    dataKey="production_mt"
                    stroke="#245C3C"
                    strokeWidth={3}
                    fill="url(#analyticsProductionGradient)"
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No national production data available.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top districts */}
        <Card className="rounded-2xl shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Top Production Districts
            </CardTitle>
            <CardDescription>
              District production within the selected season scope
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <Skeleton className="h-[300px] w-full rounded-xl" />
            ) : topDistricts.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={topDistricts}
                  layout="vertical"
                  margin={{ top: 0, right: 15, left: 5, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#E8EEE8"
                  />

                  <XAxis type="number" hide />

                  <YAxis
                    type="category"
                    dataKey="district"
                    width={95}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                    }}
                    formatter={(value) => [
                      `${formatNumber(value)} MT`,
                      "Production",
                    ]}
                  />

                  <Bar
                    dataKey="production_mt"
                    fill="#7BAE45"
                    radius={[0, 6, 6, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No district production data available.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Season comparison */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            Season Comparison
          </h2>
          <p className="text-sm text-muted-foreground">
            Select a season to update the analytics scope
          </p>
        </div>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : seasons.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">Season</th>
                      <th className="px-6 py-4 font-semibold">Type</th>
                      <th className="px-6 py-4 font-semibold">
                        Cultivation Year
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Production (MT)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Average Yield (kg/ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        District Records
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Districts Covered
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {seasons.map((season) => {
                      const isSelected = season.season_id === selectedSeasonId;

                      return (
                        <tr
                          key={season.season_id}
                          onClick={() => setSelectedSeasonId(season.season_id)}
                          className={`cursor-pointer border-b last:border-0 transition-colors ${
                            isSelected
                              ? "bg-green-50"
                              : "hover:bg-green-50/50"
                          }`}
                        >
                          <td className="px-6 py-4 font-medium text-slate-800">
                            <div className="flex items-center gap-2">
                              {isSelected && (
                                <span className="h-2 w-2 rounded-full bg-[#245C3C]" />
                              )}
                              {formatSeasonLabel(season.season)}
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <Badge
                              variant="secondary"
                              className="rounded-lg bg-green-100 text-green-800"
                            >
                              {season.season_type || "—"}
                            </Badge>
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {season.cultivation_year || "—"}
                          </td>

                          <td className="px-6 py-4 font-semibold text-green-700">
                            {formatNumber(season.production_mt)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(season.average_yield_kg_per_ha)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(season.district_record_count)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(season.district_count)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No season statistics available.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* District statistics */}
      <section>
        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy size={18} className="text-[#245C3C]" />
                  District Statistics
                </CardTitle>
                <CardDescription>
                  District paddy production, yield and extent statistics
                </CardDescription>
              </div>

              <Badge variant="secondary" className="w-fit rounded-lg">
                {filteredDistricts.length} records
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
                    placeholder="Search districts, provinces, seasons or irrigation..."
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

              <div className="grid gap-3 sm:grid-cols-2">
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
                    <Filter size={12} />
                    Province
                  </span>

                  <select
                    value={provinceFilter}
                    onChange={(event) =>
                      setProvinceFilter(event.target.value)
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C]"
                  >
                    <option value="all">All Provinces</option>

                    {provinceOptions.map(([provinceId, provinceName]) => (
                      <option key={provinceId} value={provinceId}>
                        {provinceName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {!loading && filteredDistricts.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-muted-foreground">
                    Districts in View
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {formatNumber(coveredDistricts)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-muted-foreground">
                    District Production Total
                  </p>
                  <p className="mt-1 text-lg font-bold text-green-700">
                    {formatNumber(totalDistrictProduction)}
                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                      MT
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-muted-foreground">
                    Leading District
                  </p>
                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {leadingDistrict ? leadingDistrict.district : "—"}
                  </p>
                </div>
              </div>
            )}

            {loading ? (
              <div className="space-y-3 px-2 py-4">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : filteredDistricts.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">District</th>
                      <th className="px-6 py-4 font-semibold">Province</th>
                      <th className="px-6 py-4 font-semibold">Season</th>
                      <th className="px-6 py-4 font-semibold">
                        Production (MT)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Avg Yield (kg/ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Harvested (ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Dominant Irrigation
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredDistricts.map((statistic) => (
                      <tr
                        key={statistic.record_id}
                        className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                      >
                        <td className="px-6 py-4 font-medium text-slate-800">
                          {formatLabel(statistic.district)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatLabel(statistic.province)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatSeasonLabel(statistic.season)}
                        </td>

                        <td className="px-6 py-4 font-semibold text-green-700">
                          {formatNumber(statistic.production_mt)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(statistic.average_yield_kg_per_ha)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(statistic.harvested_extent_ha)}
                        </td>

                        <td className="px-6 py-4">
                          <Badge
                            variant="secondary"
                            className="rounded-lg bg-blue-50 text-blue-800"
                          >
                            {formatLabel(statistic.dominant_irrigation)}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No district statistics match the selected filters.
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
