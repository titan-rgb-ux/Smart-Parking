// Analytics.jsx
import { useQuery } from "@tanstack/react-query";
import { getStats, getActivity } from "../lib/api.js";
import { Layout } from "../components/Layout.jsx";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";
import { format, subHours } from "date-fns";

// ── NEW: four fetcher functions for the ML endpoints ──────────────────────────
async function getPrediction() {
  const res = await fetch("http://localhost:5000/api/predict");
  if (!res.ok) throw new Error("predict failed");
  return res.json();
}
async function getPeakHour() {
  const res = await fetch("http://localhost:5000/api/peak-hour");
  if (!res.ok) throw new Error("peak-hour failed");
  return res.json();
}
async function getMostUsedSlot() {
  const res = await fetch("http://localhost:5000/api/most-used-slot");
  if (!res.ok) throw new Error("most-used-slot failed");
  return res.json();
}
async function getModelInfo() {
  const res = await fetch("http://localhost:5000/api/model-info");
  if (!res.ok) throw new Error("model-info failed");
  return res.json();
}
// ─────────────────────────────────────────────────────────────────────────────

export default function Analytics() {
  // ── EXISTING queries (untouched) ─────────────────────────────────────────
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: getStats,
  });
  const { data: activities, isLoading: actLoading } = useQuery({
    queryKey: ["activity"],
    queryFn: () => getActivity(100),
  });

  // ── NEW: ML queries ───────────────────────────────────────────────────────
  const { data: prediction, isLoading: predLoading, isError: predError } = useQuery({
    queryKey: ["ml-prediction"],
    queryFn: getPrediction,
    refetchInterval: 15000,
  });
  const { data: peakHour, isLoading: peakLoading } = useQuery({
    queryKey: ["ml-peak-hour"],
    queryFn: getPeakHour,
    refetchInterval: 30000,
  });
  const { data: mostUsedSlot, isLoading: slotLoading } = useQuery({
    queryKey: ["ml-most-used-slot"],
    queryFn: getMostUsedSlot,
    refetchInterval: 30000,
  });
  const { data: modelInfo, isLoading: modelLoading } = useQuery({
    queryKey: ["ml-model-info"],
    queryFn: getModelInfo,
    staleTime: Infinity, // model info rarely changes
  });
  // ─────────────────────────────────────────────────────────────────────────

  // ── EXISTING derived data (untouched) ────────────────────────────────────
  const historicalData = Array.from({ length: 24 }).map((_, i) => {
    const time = subHours(new Date(), 23 - i);
    const base = stats?.occupancyRate || 40;
    const h = time.getHours();
    let mult = 1;
    if (h > 8 && h < 18) mult = 1.4;
    if (h > 22 || h < 6) mult = 0.4;
    const noise = (Math.random() - 0.5) * 10;
    return {
      time: format(time, "HH:mm"),
      occupancy: parseFloat(Math.max(0, Math.min(100, base * mult + noise)).toFixed(1)),
    };
  });

  const pieData = stats
    ? [
        { name: "Available", value: stats.free, color: "#22c55e" },
        { name: "Occupied", value: stats.occupied, color: "#ef4444" },
      ]
    : [];

  const topActive = (activities || []).reduce((acc, a) => {
    acc[a.slotNumber] = (acc[a.slotNumber] || 0) + 1;
    return acc;
  }, {});
  const topList = Object.entries(topActive)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([slot, count]) => ({ slot, count }));

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload?.length) {
      return (
        <div className="bg-card border border-border p-3 rounded shadow-lg text-sm">
          <p className="font-bold mb-1">{label}</p>
          <p className="font-mono text-blue-400">Occupancy: {payload[0].value}%</p>
        </div>
      );
    }
    return null;
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">

        {/* ── EXISTING: page header (untouched) ── */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Telemetry & Analytics</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-wider">
            Historical utilization and metrics
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── EXISTING: Area Chart (untouched) ── */}
          <div className="bg-card/50 border border-border rounded-lg p-6 lg:col-span-2">
            <h2 className="text-xs font-bold uppercase tracking-wider mb-6 flex items-center gap-2">
              <span className="text-blue-400">~</span> 24H Utilization Trend
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historicalData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(255,255,255,0.06)"
                  />
                  <XAxis
                    dataKey="time"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#6b7280", fontSize: 11, fontFamily: "monospace" }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#6b7280", fontSize: 11, fontFamily: "monospace" }}
                    dx={-8}
                    unit="%"
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="occupancy"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fill="url(#grad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ── EXISTING: Pie Chart (untouched) ── */}
          <div className="bg-card/50 border border-border rounded-lg p-6">
            <h2 className="text-xs font-bold uppercase tracking-wider mb-4">
              Current Distribution
            </h2>
            <div className="h-72 flex items-center justify-center">
              {statsLoading ? (
                <span className="text-muted-foreground text-sm">Loading...</span>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={4}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--color-card, #1a1a2e)",
                        borderColor: "rgba(255,255,255,0.1)",
                        borderRadius: "4px",
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{
                        fontSize: "11px",
                        textTransform: "uppercase",
                        fontFamily: "monospace",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* ── EXISTING: High Turnover Slots (untouched) ── */}
          <div className="bg-card/50 border border-border rounded-lg p-6 lg:col-span-1">
            <h2 className="text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-2">
              <span className="text-blue-400">↑</span> High Turnover Slots
            </h2>
            <p className="text-xs text-muted-foreground mb-4">
              Most frequently changing status in recent history
            </p>
            {actLoading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Loading metrics...</p>
            ) : topList.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Not enough activity data
              </p>
            ) : (
              <div className="space-y-4">
                {topList.map((item, i) => (
                  <div key={item.slot} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-6 h-6 rounded bg-muted border border-border flex items-center justify-center text-xs font-bold text-muted-foreground">
                        {i + 1}
                      </div>
                      <span className="font-bold font-mono">{item.slot}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm text-blue-400">{item.count}</span>
                      <span className="text-[10px] uppercase text-muted-foreground tracking-wider">
                        events
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
        {/* ── END of existing grid ── */}

        {/* ═══════════════════════════════════════════════════════════════════
            NEW: Machine Learning Insights section
            Lives OUTSIDE the existing grid so it never disrupts existing layout
        ════════════════════════════════════════════════════════════════════ */}
        <div className="bg-card/50 border border-border rounded-lg p-6">
          <h2 className="text-xs font-bold uppercase tracking-wider mb-6 flex items-center gap-2">
            <span className="text-blue-400">AI</span> Machine Learning Insights
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">

            {/* Card 1 — Prediction */}
            <div className="bg-card border border-border rounded-lg p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Prediction
              </p>
              {predLoading ? (
                <p className="text-2xl font-bold animate-pulse text-muted-foreground">--</p>
              ) : predError ? (
                <>
                  <p className="text-lg font-bold text-yellow-400">Unavailable</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Check backend console for <span className="font-mono text-yellow-500">[predict]</span> errors
                  </p>
                </>
              ) : (
                <>
                  <p className={`text-2xl font-bold ${
                    (prediction?.occupied_probability ?? 0) > (prediction?.free_probability ?? 0)
                      ? "text-red-400"
                      : "text-green-400"
                  }`}>
                    {prediction
                      ? (prediction.occupied_probability ?? 0) > (prediction.free_probability ?? 0)
                        ? "Occupied"
                        : "Free"
                      : "--"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Confidence:{" "}
                    {prediction
                      ? (prediction.occupied_probability ?? 0) > (prediction.free_probability ?? 0)
                        ? prediction.occupied_probability?.toFixed(1)
                        : prediction.free_probability?.toFixed(1)
                      : 0}%
                  </p>
                  {prediction?.slot && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Slot: <span className="font-mono">{prediction.slot}</span>
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Card 2 — Peak Hour */}
            <div className="bg-card border border-border rounded-lg p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Peak Hour
              </p>
              {peakLoading ? (
                <p className="text-2xl font-bold animate-pulse text-muted-foreground">--</p>
              ) : (
                <>
                  <p className="text-2xl font-bold">
                    {peakHour?.peakHour ?? "--"}:00
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {peakHour?.events ?? 0} Events
                  </p>
                </>
              )}
            </div>

            {/* Card 3 — Most Used Slot */}
            <div className="bg-card border border-border rounded-lg p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Most Used Slot
              </p>
              {slotLoading ? (
                <p className="text-2xl font-bold animate-pulse text-muted-foreground">--</p>
              ) : (
                <>
                  <p className="text-2xl font-bold font-mono">
                    {mostUsedSlot?.slot ?? "--"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {mostUsedSlot?.events ?? 0} Events
                  </p>
                </>
              )}
            </div>

            {/* Card 4 — Model Accuracy */}
            <div className="bg-card border border-border rounded-lg p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-2">
                Model Accuracy
              </p>
              {modelLoading ? (
                <p className="text-2xl font-bold animate-pulse text-muted-foreground">--</p>
              ) : (
                <>
                  <p className="text-2xl font-bold">
                    {modelInfo?.accuracy?.toFixed(1) ?? "--"}%
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Random Forest
                  </p>
                </>
              )}
            </div>

          </div>
        </div>
        {/* ── END Machine Learning Insights ── */}

      </div>
    </Layout>
  );
}