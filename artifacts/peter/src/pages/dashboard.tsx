import React from "react";
import { useGetDashboardStats, useGetActivity } from "@workspace/api-client-react";
import { Users, Mail, Calendar, Database, Sparkles, ArrowRight, Layers, Send, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 8 });

  const enrichment = (stats as any)?.enrichment;

  const businessActions = (activity || []).filter((a: any) => {
    const action = a.action?.toLowerCase() || "";
    return action.includes("research") || action.includes("email") || action.includes("score") ||
      action.includes("enrich") || action.includes("monitor") || action.includes("chat") ||
      action.includes("deep_research") || action.includes("social") || action.includes("draft");
  });

  const recentActivity = businessActions.length > 0 ? businessActions : (activity || []).slice(0, 5);

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Home</h1>
          <p className="text-muted-foreground mt-1">Series B fundraising intelligence overview.</p>
        </div>
        <Link href="/analyst" className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors shadow-sm text-sm font-medium">
          <MessageSquare className="w-4 h-4" />
          Ask the Analyst
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="VCs Tracked"
          value={statsLoading ? "—" : stats?.totalInvestors || 0}
          icon={Database}
          subtitle={enrichment ? `${enrichment.complete} enriched` : undefined}
          highlight
        />
        <MetricCard
          title="Researched"
          value={statsLoading ? "—" : stats?.researchedCount || 0}
          icon={Users}
          subtitle={statsLoading ? undefined : `of ${stats?.totalInvestors || 0} total`}
        />
        <MetricCard
          title="Emails"
          value={statsLoading ? "—" : stats?.emailsSent || 0}
          icon={Mail}
          subtitle={`${statsLoading ? 0 : stats?.emailsOpened || 0} opened`}
        />
        <MetricCard
          title="Meetings"
          value={statsLoading ? "—" : stats?.meetingsScheduled || 0}
          icon={Calendar}
          subtitle="Scheduled"
          accent
        />
      </div>

      {enrichment && (
        <div className="glass rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold text-foreground">Enrichment</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {Math.round((enrichment.complete / (stats?.totalInvestors || 1)) * 100)}% complete
            </span>
          </div>
          <div className="h-2 bg-secondary rounded-full overflow-hidden flex">
            {enrichment.complete > 0 && (
              <div className="h-full bg-success" style={{ width: `${(enrichment.complete / (stats?.totalInvestors || 1)) * 100}%` }} />
            )}
            {enrichment.partial > 0 && (
              <div className="h-full bg-warning" style={{ width: `${(enrichment.partial / (stats?.totalInvestors || 1)) * 100}%` }} />
            )}
          </div>
          <div className="flex gap-5 text-xs mt-2">
            <span className="text-muted-foreground flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-success inline-block" /> {enrichment.complete} complete</span>
            <span className="text-muted-foreground flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-warning inline-block" /> {enrichment.partial} partial</span>
            <span className="text-muted-foreground flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-border inline-block" /> {enrichment.pending} pending</span>
          </div>
        </div>
      )}

      {!statsLoading && stats?.pipelineStages && (
        <div className="glass rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Layers className="w-4 h-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Pipeline</span>
          </div>
          <div className="flex items-center gap-1">
            {stats.pipelineStages.map((stage: any, i: number) => (
              <React.Fragment key={stage.stage}>
                <div className="flex-1 bg-secondary rounded-lg px-3 py-3 text-center border border-border">
                  <div className="text-lg font-bold font-mono text-foreground">{stage.count}</div>
                  <div className="text-[11px] text-muted-foreground font-medium mt-0.5">{stage.stage}</div>
                </div>
                {i < stats.pipelineStages.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-border shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      )}

      <div className="glass rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">Recent Activity</span>
          <span className="text-xs text-muted-foreground">{recentActivity.length} actions</span>
        </div>
        {activityLoading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : recentActivity.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">No recent activity. Start by asking the Analyst to research a firm.</div>
        ) : (
          <div className="divide-y divide-border">
            {recentActivity.map((entry: any, i: number) => (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.03 }}
                key={entry.id}
                className="px-5 py-3 flex items-start gap-3 hover:bg-secondary/30 transition-colors"
              >
                <div className={cn(
                  "w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-0.5",
                  entry.agent === "analyst" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                )}>
                  {entry.agent === "analyst" ? <Users className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground capitalize">{formatAction(entry.action)}</span>
                    <span className="text-xs text-muted-foreground">{entry.agent}</span>
                  </div>
                  {entry.details && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{entry.details}</p>
                  )}
                </div>
                <span className="text-xs text-muted-foreground/60 shrink-0">
                  {format(new Date(entry.createdAt), "MMM d, HH:mm")}
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MetricCard({ title, value, icon: Icon, subtitle, highlight, accent }: any) {
  return (
    <div className={cn(
      "glass rounded-xl p-5 transition-all",
      highlight && "border-primary/20 warm-glow"
    )}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</span>
        <Icon className={cn("w-4 h-4", highlight ? "text-primary" : "text-muted-foreground")} />
      </div>
      <div className={cn("text-3xl font-bold font-serif", accent ? "text-success" : "text-foreground")}>{value}</div>
      {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
    </div>
  );
}

function formatAction(action: string): string {
  return action.replace(/_/g, " ").replace(/^tool /, "").replace(/^schedule /, "");
}
