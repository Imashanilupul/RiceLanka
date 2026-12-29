import { useEffect, useState } from "react";

import {
  getDashboardSummary,
  getNationalTrends,
  getTopDistricts,
  getYieldRanking,
} from "@/services/dashboardService";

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
  Wheat,
  TrendingUp,
  Sprout,
  MapPinned,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

const formatNumber = (value) => {
  if (value === null || value === undefined || value === "") return "—";

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(number);
};

const getSeasonName = (season) => {
  if (!season) return "Current season";
  if (typeof season === "string") return season;

  return season.name || season.label || season.id || "Current season";
};

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [yieldRanking, setYieldRanking] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      getDashboardSummary(),
      getNationalTrends(),
      getTopDistricts(),
      getYieldRanking(),
    ]);

    const [summaryResult, trendsResult, districtsResult, yieldResult] =
      results;

    let hasError = false;

    if (summaryResult.status === "fulfilled") {
      setSummary(summaryResult.value);
    } else {
      hasError = true;
    }

    if (trendsResult.status === "fulfilled") {
      setTrends(Array.isArray(trendsResult.value) ? trendsResult.value : []);
    } else {
      hasError = true;
    }

    if (districtsResult.status === "fulfilled") {
      setDistricts(
        Array.isArray(districtsResult.value) ? districtsResult.value : []
      );
    } else {
      hasError = true;
    }

    if (yieldResult.status === "fulfilled") {
      setYieldRanking(
        Array.isArray(yieldResult.value) ? yieldResult.value : []
      );
    } else {
      hasError = true;
    }

    if (hasError) {
      setError("Some dashboard data could not be loaded. Check your backend connection.");
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const summaryCards = [
    {
      title: "Total Production",
      value: formatNumber(summary?.production_mt),
      unit: "MT",
      description: "Recorded paddy production",
      icon: Wheat,
      iconColor: "text-green-700",
      iconBackground: "bg-green-100",
    },
    {
      title: "Average Yield",
      value: formatNumber(summary?.average_yield_kg_per_ha),
      unit: "kg / ha",
      description: "Average yield per hectare",
      icon: TrendingUp,
      iconColor: "text-blue-700",
      iconBackground: "bg-blue-100",
    },
    {
      title: "Harvested Extent",
      value: formatNumber(summary?.harvested_extent_ha),
      unit: "ha",
      description: "Total harvested land",
      icon: Sprout,
      iconColor: "text-orange-700",
      iconBackground: "bg-orange-100",
    },
    {
      title: "Sown Extent",
      value: formatNumber(summary?.sown_extent_ha),
      unit: "ha",
      description: "Total cultivated land",
      icon: MapPinned,
      iconColor: "text-purple-700",
      iconBackground: "bg-purple-100",
    },
  ];

  return (
    <div className="space-y-7">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Dashboard Overview
            </h1>

            <Badge className="border-0 bg-green-100 text-green-800 hover:bg-green-100">
              Live Data
            </Badge>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            An overview of Sri Lankan paddy cultivation and production.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={fetchDashboardData}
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

      {/* Current season */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173D2B] p-6 text-white shadow-lg">
        <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-green-200">
              AGRICULTURAL SEASON
            </p>

            <h2 className="mt-2 text-3xl font-bold">
              {loading
                ? "Loading..."
                : getSeasonName(summary?.season)}
            </h2>

            <p className="mt-2 max-w-lg text-sm text-green-100/70">
              Explore production statistics, cultivation extent and district
              performance across Sri Lanka.
            </p>
          </div>

          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#A5C94D] text-[#173D2B]">
            <Wheat size={34} />
          </div>
        </div>

        <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[35px] border-white/5" />
        <div className="absolute -bottom-24 right-36 h-52 w-52 rounded-full border-[30px] border-white/5" />
      </div>

      {/* KPI cards */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-slate-800">
            National Performance
          </h2>
          <p className="text-sm text-muted-foreground">
            Key paddy cultivation indicators
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <SummaryCard key={card.title} {...card} />
          ))}
        </div>
      </section>

      {/* Charts */}
      <section className="grid gap-5 xl:grid-cols-5">
        {/* National trends */}
        <Card className="rounded-2xl shadow-sm xl:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">
              National Production Trends
            </CardTitle>
            <CardDescription>
              Historical paddy production across recorded seasons
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <Skeleton className="h-[300px] w-full rounded-xl" />
            ) : trends.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart
                  data={trends}
                  margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="productionGradient"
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
                    fill="url(#productionGradient)"
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No production trend data available.
              </div>
            )}
          </CardContent>
        </Card>

        {/* District ranking */}
        <Card className="rounded-2xl shadow-sm xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Top Production Districts
            </CardTitle>
            <CardDescription>
              Districts ranked by recorded production
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <Skeleton className="h-[300px] w-full rounded-xl" />
            ) : districts.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={districts.slice(0, 8)}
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
                    width={85}
                    tick={{ fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    formatter={(value) => [
                      `${formatNumber(value)} MT`,
                      "Production",
                    ]}
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid #E2E8F0",
                    }}
                  />

                  <Bar
                    dataKey="production_mt"
                    fill="#7BAE45"
                    radius={[0, 6, 6, 0]}
                    barSize={19}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
                No district data available.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Yield ranking */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              District Yield Performance
            </h2>

            <p className="text-sm text-muted-foreground">
              Districts ranked by average yield per hectare
            </p>
          </div>
        </div>

        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-0">
            {loading ? (
              <div className="space-y-4 p-6">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ) : yieldRanking.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-slate-50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="px-6 py-4 font-semibold">Rank</th>
                      <th className="px-6 py-4 font-semibold">District</th>
                      <th className="px-6 py-4 font-semibold">
                        Average Yield
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Production (MT)
                      </th>
                      <th className="px-6 py-4 font-semibold">
                        Harvested Extent (ha)
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {yieldRanking.slice(0, 10).map((district, index) => (
                      <tr
                        key={`${district.district}-${index}`}
                        className="border-b last:border-0 transition-colors hover:bg-green-50/50"
                      >
                        <td className="px-6 py-4">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-green-100 text-xs font-bold text-green-800">
                            {index + 1}
                          </span>
                        </td>

                        <td className="px-6 py-4 font-medium text-slate-800">
                          {district.district || "—"}
                        </td>

                        <td className="px-6 py-4 font-semibold text-green-700">
                          {formatNumber(district.average_yield_kg_per_ha)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(district.production_mt)}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {formatNumber(district.harvested_extent_ha)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-sm text-muted-foreground">
                No yield ranking data available.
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