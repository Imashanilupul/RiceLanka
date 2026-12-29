import { useEffect, useState } from "react";

import { getDistricts, getDistrictById } from "@/services/districtService";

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
  MapPinned,
  Wheat,
  TrendingUp,
  Trophy,
  RefreshCw,
  AlertCircle,
  Search,
  Droplets,
  Sprout,
  MapPin,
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

export default function Districts() {
  const [districts, setDistricts] = useState([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState(null);
  const [districtDetail, setDistrictDetail] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [provinceFilter, setProvinceFilter] = useState("all");

  const fetchDistrictDetail = async (districtId) => {
    setSelectedDistrictId(districtId);
    setDetailLoading(true);
    setDetailError("");

    try {
      const data = await getDistrictById(districtId);
      setDistrictDetail(data);
    } catch {
      setDistrictDetail(null);
      setDetailError(
        "District details could not be loaded. Check your backend connection."
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const fetchDistricts = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getDistricts();
      const list = Array.isArray(data) ? data : [];

      setDistricts(list);

      if (list.length > 0) {
        const nextSelected =
          list.find((district) => district.district_id === selectedDistrictId) ||
          list[0];

        fetchDistrictDetail(nextSelected.district_id);
      } else {
        setSelectedDistrictId(null);
        setDistrictDetail(null);
      }
    } catch {
      setDistricts([]);
      setError(
        "Districts could not be loaded. Check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDistricts();
  }, []);

  const provinces = [
    ...new Map(
      districts
        .filter((district) => district.province_id)
        .map((district) => [
          district.province_id,
          formatLabel(district.province || district.province_id),
        ])
    ).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredDistricts = districts.filter((district) => {
    const matchesProvince =
      provinceFilter === "all" || district.province_id === provinceFilter;

    const searchableText = [
      district.district,
      district.district_id,
      district.province,
      district.latest_season,
    ]
      .filter(Boolean)
      .map((value) => `${value} ${formatLabel(value)}`)
      .join(" ")
      .toLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    return matchesProvince && matchesSearch;
  });

  const districtCount = districts.length;

  const totalProduction = districts.reduce(
    (sum, district) => sum + (Number(district.production_mt) || 0),
    0
  );

  const yieldValues = districts
    .map((district) => Number(district.average_yield_kg_per_ha))
    .filter((value) => Number.isFinite(value));

  const averageYield =
    yieldValues.length > 0
      ? yieldValues.reduce((sum, value) => sum + value, 0) /
        yieldValues.length
      : null;

  const leadingDistrict = districts.reduce((best, district) => {
    if (!best) return district;

    return (Number(district.production_mt) || 0) >
      (Number(best.production_mt) || 0)
      ? district
      : best;
  }, null);

  const selectedSummary = districts.find(
    (district) => district.district_id === selectedDistrictId
  );

  const summaryCards = [
    {
      title: "Districts",
      value: formatNumber(districtCount),
      unit: "districts",
      description: "Administrative districts in the knowledge graph",
      icon: MapPinned,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Total Production",
      value: formatNumber(totalProduction),
      unit: "MT",
      description: "Sum of latest district-season production",
      icon: Wheat,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Average Yield",
      value: formatNumber(averageYield),
      unit: "kg / ha",
      description: "Mean yield across reported districts",
      icon: TrendingUp,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "Leading District",
      value: leadingDistrict ? formatLabel(leadingDistrict.district) : "—",
      description: leadingDistrict
        ? `${formatNumber(leadingDistrict.production_mt)} MT production`
        : "No production data available",
      icon: Trophy,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  const latestSeason =
    districts.find((district) => district.latest_season)?.latest_season ||
    selectedSummary?.latest_season;

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Districts
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Live Data
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            Explore district paddy production, yield, irrigation and varieties.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchDistricts}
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

      {/* Season banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              DISTRICT PERFORMANCE
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {loading ? "Loading..." : formatLabel(latestSeason)}
            </h2>

            <p className="mt-2 max-w-lg text-sm text-green-100/70">
              Compare production, cultivated extent and yield across Sri
              Lankan paddy districts.
            </p>
          </div>

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <MapPinned size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* KPI cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            District Overview
          </h2>
          <p className="text-sm text-muted-foreground">
            Key indicators across all districts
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
          <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />

              <input
                type="text"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search districts or provinces..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-[#245C3C]"
              />
            </div>

            <select
              value={provinceFilter}
              onChange={(event) => setProvinceFilter(event.target.value)}
              className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition-colors focus:border-[#245C3C] md:w-64"
            >
              <option value="all">All Provinces</option>

              {provinces.map(([provinceId, provinceName]) => (
                <option key={provinceId} value={provinceId}>
                  {provinceName}
                </option>
              ))}
            </select>
          </CardContent>
        </Card>
      </section>

      {/* District list and detail */}
      <section className="grid gap-5 xl:grid-cols-5">
        {/* District list */}
        <Card className="rounded-2xl shadow-sm xl:col-span-3">
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">All Districts</CardTitle>
                <CardDescription>
                  Select a district to view its detailed profile
                </CardDescription>
              </div>

              <Badge variant="secondary" className="rounded-lg">
                {filteredDistricts.length} shown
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
            ) : filteredDistricts.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">District</th>
                      <th className="px-6 py-4 font-semibold">Province</th>
                      <th className="px-6 py-4 font-semibold">
                        Production (MT)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Avg Yield (kg/ha)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Harvested (ha)
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredDistricts.map((district) => {
                      const isSelected =
                        district.district_id === selectedDistrictId;

                      return (
                        <tr
                          key={district.district_id}
                          onClick={() =>
                            fetchDistrictDetail(district.district_id)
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

                              <span className="font-medium text-slate-800">
                                {formatLabel(district.district)}
                              </span>
                            </div>
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatLabel(district.province)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(district.production_mt)}
                          </td>

                          <td className="px-6 py-4 font-semibold text-green-700">
                            {formatNumber(district.average_yield_kg_per_ha)}
                          </td>

                          <td className="px-6 py-4 text-slate-600">
                            {formatNumber(district.harvested_extent_ha)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No districts match your filters.
              </div>
            )}
          </CardContent>
        </Card>

        {/* District detail */}
        <Card className="rounded-2xl shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">District Profile</CardTitle>
            <CardDescription>
              Detailed statistics for the selected district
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
            ) : districtDetail ? (
              <div className="space-y-6">
                {/* Header */}
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        {formatLabel(districtDetail.district)}
                      </h2>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge
                          variant="secondary"
                          className="rounded-lg bg-green-100 text-green-800"
                        >
                          <MapPin size={12} className="mr-1" />
                          {formatLabel(districtDetail.province)}
                        </Badge>

                        <Badge variant="outline" className="rounded-lg">
                          <Droplets size={12} className="mr-1" />
                          {formatLabel(districtDetail.dominant_irrigation)}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-muted-foreground">
                    Latest season:{" "}
                    <span className="font-medium text-slate-600">
                      {formatLabel(districtDetail.latest_season)}
                    </span>{" "}
                    · {districtDetail.record_count} record
                    {districtDetail.record_count === 1 ? "" : "s"}
                  </p>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">Production</p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {formatNumber(districtDetail.production_mt)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        MT
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">Avg Yield</p>
                    <p className="mt-1 text-lg font-bold text-green-700">
                      {formatNumber(districtDetail.average_yield_kg_per_ha)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        kg/ha
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">Harvested</p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {formatNumber(districtDetail.harvested_extent_ha)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        ha
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs text-muted-foreground">Sown</p>
                    <p className="mt-1 text-lg font-bold text-slate-800">
                      {formatNumber(districtDetail.sown_extent_ha)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        ha
                      </span>
                    </p>
                  </div>
                </div>

                {/* Season records */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Wheat size={16} className="text-[#245C3C]" />
                    Season Records
                  </h3>

                  {districtDetail.records?.length > 0 ? (
                    <div className="space-y-2">
                      {districtDetail.records.map((record) => (
                        <div
                          key={record.record_id}
                          className="rounded-xl border border-slate-200 p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-slate-800">
                              {formatLabel(record.season)}
                            </p>

                            <Badge
                              variant="secondary"
                              className="rounded-md text-[10px]"
                            >
                              {formatLabel(record.dominant_irrigation)}
                            </Badge>
                          </div>

                          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <p className="text-muted-foreground">Production</p>
                              <p className="font-medium text-slate-700">
                                {formatNumber(record.production_mt)} MT
                              </p>
                            </div>

                            <div>
                              <p className="text-muted-foreground">Yield</p>
                              <p className="font-medium text-green-700">
                                {formatNumber(record.average_yield_kg_per_ha)}
                              </p>
                            </div>

                            <div>
                              <p className="text-muted-foreground">Harvested</p>
                              <p className="font-medium text-slate-700">
                                {formatNumber(record.harvested_extent_ha)} ha
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No season records available.
                    </p>
                  )}
                </div>

                {/* Irrigation breakdown */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Droplets size={16} className="text-blue-600" />
                    Irrigation Breakdown
                  </h3>

                  {districtDetail.irrigation_records?.length > 0 ? (
                    <div className="space-y-2">
                      {districtDetail.irrigation_records.map((irrigation) => (
                        <div
                          key={irrigation.record_id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-800">
                              {formatLabel(irrigation.irrigation_system)}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {formatLabel(irrigation.season)}
                            </p>
                          </div>

                          <div className="text-right text-xs">
                            <p className="font-semibold text-green-700">
                              {formatNumber(irrigation.average_yield_kg_per_ha)}{" "}
                              kg/ha
                            </p>
                            <p className="mt-0.5 text-muted-foreground">
                              {formatNumber(irrigation.harvested_extent_ha)} ha
                              harvested
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No irrigation records available.
                    </p>
                  )}
                </div>

                {/* Varieties */}
                <div>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Sprout size={16} className="text-[#7BAE45]" />
                    Widely Cultivated Varieties
                  </h3>

                  {districtDetail.varieties?.length > 0 ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {districtDetail.varieties.map((variety) => (
                        <div
                          key={variety.variety_id}
                          className="rounded-xl border border-slate-200 bg-green-50/40 p-3"
                        >
                          <p className="text-sm font-semibold text-slate-800">
                            {formatLabel(variety.variety)}
                          </p>

                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatLabel(variety.grain_shape)} ·{" "}
                            {variety.maturity_days
                              ? `${variety.maturity_days} days`
                              : "Maturity n/a"}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No varieties recorded for this district.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
                Select a district to view its profile.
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
