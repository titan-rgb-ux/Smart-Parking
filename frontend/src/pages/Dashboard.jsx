import { useQuery } from "@tanstack/react-query";
import { getSlots, getStats, getActivity } from "../lib/api.js";
import { Layout } from "../components/Layout.jsx";
import PredictionCard from "../components/PredictionCard.jsx";
import { useSocketSlots } from "../hooks/useSocketSlots.js";
import { format } from "date-fns";

function StatCard({ label, value, sub, color = "text-foreground" }) {
  return (
    <div className="bg-card/50 border border-border rounded-lg p-5">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-3xl font-bold font-mono ${color}`}>{value ?? "--"}</p>
      {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

export default function Dashboard() {
  const { connected } = useSocketSlots();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["stats"],
    queryFn: getStats,
    refetchInterval: 10000,
  });

  const { data: slots, isLoading: slotsLoading } = useQuery({
    queryKey: ["slots"],
    queryFn: () => getSlots(),
    refetchInterval: 10000,
  });

  const { data: activities } = useQuery({
    queryKey: ["activity"],
    queryFn: () => getActivity(10),
    refetchInterval: 10000,
  });

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground text-sm uppercase tracking-wider">
              Live parking system overview
            </p>
          </div>
          <div className={`flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded border ${
            connected
              ? "border-green-500/30 bg-green-500/10 text-green-400"
              : "border-red-500/30 bg-red-500/10 text-red-400"
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? "bg-green-400 animate-pulse" : "bg-red-400"}`} />
            {connected ? "Live" : "Disconnected"}
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Slots"
            value={statsLoading ? "..." : stats?.total}
            sub="Provisioned"
          />
          <StatCard
            label="Available"
            value={statsLoading ? "..." : stats?.free}
            sub="Ready to use"
            color="text-green-400"
          />
          <StatCard
            label="Occupied"
            value={statsLoading ? "..." : stats?.occupied}
            sub="In use"
            color="text-red-400"
          />
          <StatCard
            label="Occupancy Rate"
            value={statsLoading ? "..." : `${stats?.occupancyRate?.toFixed(1) ?? 0}%`}
            sub="Current utilization"
            color="text-blue-400"
          />
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Slot Grid */}
          <div className="lg:col-span-2 bg-card/50 border border-border rounded-lg overflow-hidden">
            <div className="p-4 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider">Slot Status Map</h2>
            </div>
            <div className="p-4">
              {slotsLoading ? (
                <p className="text-sm text-muted-foreground text-center py-8">Loading slots...</p>
              ) : !slots?.length ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No slots configured.{" "}
                  <a href="/manage" className="text-blue-400 hover:underline">Add some →</a>
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {slots.map((slot) => (
                    <div
                      key={slot.id}
                      className={`rounded-lg border p-3 text-center transition-colors ${
                        slot.status === "free"
                          ? "bg-green-500/10 border-green-500/30"
                          : "bg-red-500/10 border-red-500/30"
                      }`}
                    >
                      <p className={`font-bold font-mono text-sm ${
                        slot.status === "free" ? "text-green-400" : "text-red-400"
                      }`}>
                        {slot.slotNumber}
                      </p>
                      <p className={`text-[10px] uppercase tracking-wider mt-1 ${
                        slot.status === "free" ? "text-green-400/70" : "text-red-400/70"
                      }`}>
                        {slot.status}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-4">
            {/* ML Prediction */}
            <PredictionCard />

            {/* Recent Activity */}
            <div className="bg-card/50 border border-border rounded-lg overflow-hidden">
              <div className="p-4 border-b border-border">
                <h2 className="text-xs font-bold uppercase tracking-wider">Recent Activity</h2>
              </div>
              <div className="divide-y divide-border/50 max-h-64 overflow-y-auto">
                {!activities?.length ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
                ) : (
                  activities.map((a, i) => (
                    <div key={i} className="px-4 py-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          a.newStatus === "occupied" ? "bg-red-400" : "bg-green-400"
                        }`} />
                        <span className="font-mono text-sm font-bold">{a.slotNumber}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${
                          a.newStatus === "occupied"
                            ? "bg-red-500/10 text-red-400"
                            : "bg-green-500/10 text-green-400"
                        }`}>
                          {a.newStatus}
                        </span>
                      </div>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {a.timestamp ? format(new Date(a.timestamp), "HH:mm:ss") : ""}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
