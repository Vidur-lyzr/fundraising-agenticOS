import React, { useState, useEffect } from "react";
import { useGetDashboardStats, useGetActivity } from "@workspace/api-client-react";
import { Users, Mail, Calendar, Activity, ArrowRight, Layers, Clock, Play, Pause, Database, Sparkles, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

interface Schedule {
  id: string;
  prompt: string;
  cron: string;
  mode: string;
  enabled: boolean;
  lastRunAt?: string;
  lastResult?: string;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 10 });
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/schedules`)
      .then(r => r.json())
      .then(setSchedules)
      .catch(() => {})
      .finally(() => setSchedulesLoading(false));
  }, []);

  const toggleSchedule = async (id: string, enabled: boolean) => {
    try {
      await fetch(`${API_BASE}/schedules/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      setSchedules(prev => prev.map(s => s.id === id ? { ...s, enabled } : s));
    } catch {}
  };

  const enrichment = (stats as any)?.enrichment;

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Command Center</h1>
        <p className="text-muted-foreground mt-1">Real-time intelligence on Series B fundraising efforts.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Global VCs Tracked"
          value={statsLoading ? "-" : stats?.totalInvestors || 0}
          icon={Database}
          trend={enrichment ? `${enrichment.complete} enriched, ${enrichment.pending} pending` : undefined}
          highlight={true}
        />
        <MetricCard
          title="Investors Researched"
          value={statsLoading ? "-" : stats?.researchedCount || 0}
          total={statsLoading ? "-" : stats?.totalInvestors || 0}
          icon={Users}
          trend="Growing daily via scheduler"
        />
        <MetricCard
          title="Emails Sent / Opened"
          value={statsLoading ? "-" : `${stats?.emailsSent || 0} / ${stats?.emailsOpened || 0}`}
          icon={Mail}
          trend={`${statsLoading ? 0 : Math.round(((stats?.emailsOpened || 0) / (stats?.emailsSent || 1)) * 100)}% open rate`}
        />
        <MetricCard
          title="Meetings Scheduled"
          value={statsLoading ? "-" : stats?.meetingsScheduled || 0}
          icon={Calendar}
          trend="4 pending replies"
          accent="text-green-400"
        />
      </div>

      {enrichment && (
        <div className="glass rounded-xl p-6 border border-white/10">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-white">Enrichment Progress</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="h-3 bg-black/40 rounded-full overflow-hidden flex">
                {enrichment.complete > 0 && (
                  <div
                    className="h-full bg-green-500 transition-all"
                    style={{ width: `${(enrichment.complete / (stats?.totalInvestors || 1)) * 100}%` }}
                  />
                )}
                {enrichment.partial > 0 && (
                  <div
                    className="h-full bg-yellow-500 transition-all"
                    style={{ width: `${(enrichment.partial / (stats?.totalInvestors || 1)) * 100}%` }}
                  />
                )}
                {enrichment.pending > 0 && (
                  <div
                    className="h-full bg-white/10 transition-all"
                    style={{ width: `${(enrichment.pending / (stats?.totalInvestors || 1)) * 100}%` }}
                  />
                )}
              </div>
            </div>
            <div className="flex gap-6 text-xs shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                <span className="text-muted-foreground">Complete ({enrichment.complete})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                <span className="text-muted-foreground">Partial ({enrichment.partial})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-white/20" />
                <span className="text-muted-foreground">Pending ({enrichment.pending})</span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="glass rounded-xl p-6 relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <div className="flex items-center gap-2 mb-6">
          <Layers className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-white">Investor Pipeline</h2>
        </div>

        {statsLoading ? (
          <div className="h-24 flex items-center justify-center text-muted-foreground">Loading pipeline...</div>
        ) : (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 md:gap-0">
            {stats?.pipelineStages.map((stage, i) => (
              <div key={stage.stage} className="flex items-center flex-1">
                <div className="flex-1 bg-secondary/50 border border-white/5 rounded-lg p-4 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-primary/50" />
                  <p className="text-sm font-medium text-muted-foreground mb-1">{stage.stage}</p>
                  <p className="text-2xl font-mono text-white">{stage.count}</p>
                </div>
                {i < (stats.pipelineStages.length - 1) && (
                  <ArrowRight className="w-5 h-5 text-white/20 mx-2 hidden md:block shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass rounded-xl overflow-hidden border border-white/10">
        <div className="p-6 border-b border-white/5 bg-secondary/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-white">Automated Schedules</h2>
          </div>
          <span className="text-xs text-muted-foreground">Powered by gitclaw scheduler</span>
        </div>

        {schedulesLoading ? (
          <div className="p-8 text-center text-muted-foreground">Loading schedules...</div>
        ) : schedules.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">No schedules configured</div>
        ) : (
          <div className="divide-y divide-white/5">
            {schedules.map(schedule => (
              <div key={schedule.id} className="p-4 flex items-center gap-4 hover:bg-white/[0.02] transition-colors">
                <button
                  onClick={() => toggleSchedule(schedule.id, !schedule.enabled)}
                  className={cn(
                    "p-2 rounded-lg border transition-colors shrink-0",
                    schedule.enabled
                      ? "bg-green-500/10 border-green-500/20 text-green-400 hover:bg-green-500/20"
                      : "bg-white/5 border-white/10 text-white/40 hover:bg-white/10"
                  )}
                >
                  {schedule.enabled ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white text-sm">{formatScheduleId(schedule.id)}</span>
                    <span className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded font-semibold uppercase tracking-wider",
                      schedule.enabled ? "bg-green-500/10 text-green-400" : "bg-white/5 text-white/40"
                    )}>
                      {schedule.enabled ? "Active" : "Paused"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5 truncate">{schedule.prompt.slice(0, 100)}...</p>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-mono text-muted-foreground">{schedule.cron}</div>
                  <div className="text-xs text-muted-foreground/60 mt-0.5">
                    {cronToHuman(schedule.cron)}
                  </div>
                  {schedule.lastRunAt && (
                    <div className="text-xs text-muted-foreground/40 mt-0.5">
                      Last: {format(new Date(schedule.lastRunAt), "MMM d, HH:mm")}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass rounded-xl overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-secondary/20">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-white">Live Agent Activity</h2>
          </div>
        </div>

        <div className="p-0">
          {activityLoading ? (
            <div className="p-8 text-center text-muted-foreground">Monitoring agents...</div>
          ) : (
            <div className="divide-y divide-white/5 font-mono text-sm">
              {activity?.map((entry, i) => (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={entry.id}
                  className="p-4 flex gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="text-muted-foreground shrink-0 w-24">
                    {format(new Date(entry.createdAt), "HH:mm:ss")}
                  </div>
                  <div className="flex-1">
                    <span className="text-primary font-semibold">[{entry.agent}]</span>
                    <span className="text-white ml-2">{entry.action}</span>
                    {entry.details && (
                      <p className="text-muted-foreground/80 mt-1 pl-1 border-l border-white/10">{entry.details}</p>
                    )}
                  </div>
                </motion.div>
              ))}
              {(!activity || activity.length === 0) && (
                <div className="p-8 text-center text-muted-foreground">No recent activity</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, total, icon: Icon, trend, highlight = false, accent }: any) {
  return (
    <div className={`glass rounded-xl p-6 relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 ${highlight ? 'border-primary/30 shadow-[0_0_20px_rgba(59,130,246,0.1)]' : ''}`}>
      {highlight && <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-[40px] -translate-y-1/2 translate-x-1/2" />}
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <div className={`p-2 rounded-lg ${highlight ? 'bg-primary/20 text-primary' : 'bg-white/5 text-white/60'}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold tracking-tight ${accent || 'text-white'}`}>{value}</span>
        {total !== undefined && <span className="text-sm text-muted-foreground">/ {total}</span>}
      </div>
      {trend && <p className="text-xs text-muted-foreground mt-2 font-medium">{trend}</p>}
    </div>
  );
}

function formatScheduleId(id: string): string {
  return id.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function cronToHuman(cron: string): string {
  const parts = cron.split(" ");
  if (parts.length !== 5) return cron;
  const [min, hour, dom, mon, dow] = parts;
  if (dow === "1" && dom === "*") return `Mondays at ${hour}:${min.padStart(2, "0")}`;
  if (dom === "*" && dow === "*") return `Daily at ${hour}:${min.padStart(2, "0")}`;
  return cron;
}
