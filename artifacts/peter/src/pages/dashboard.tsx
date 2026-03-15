import { useGetDashboardStats, useGetActivity } from "@workspace/api-client-react";
import { Users, Database, Send, ArrowRight, Workflow, BarChart3, Terminal, Bot, Sparkles, Brain, Search, Mail, Plug } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "wouter";

const QUICK_ACTIONS = [
  { label: "Research a new VC", icon: Search, href: "/analyst", prompt: true },
  { label: "Run deep research", icon: Brain, href: "/analyst", prompt: true },
  { label: "Draft outreach emails", icon: Mail, href: "/analyst", prompt: true },
  { label: "View investor pipeline", icon: Database, href: "/investors" },
];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 8 });
  const [, setLocation] = useLocation();

  const enrichment = (stats as any)?.enrichment;

  const businessActions = (activity || []).filter((a: any) => {
    const action = a.action?.toLowerCase() || "";
    return action.includes("research") || action.includes("email") || action.includes("score") ||
      action.includes("enrich") || action.includes("monitor") || action.includes("chat") ||
      action.includes("deep_research") || action.includes("social") || action.includes("draft");
  });
  const recentActivity = businessActions.length > 0 ? businessActions : (activity || []).slice(0, 5);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-serif tracking-tight">Command Center</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Lyzr Fundraising AgenticOS</p>
        </div>
        <button
          onClick={() => setLocation("/analyst")}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium transition-colors shadow-sm"
        >
          <Terminal className="w-4 h-4" />
          Open Agent Console
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setLocation("/analyst")}
        className="glass rounded-2xl p-6 border-primary/15 hover:border-primary/30 cursor-pointer transition-all group"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 group-hover:bg-primary/15 transition-colors">
            <Bot className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-foreground font-serif">Talk to your agents</h2>
            <p className="text-sm text-muted-foreground">Research VCs, score fits, draft emails — all with real-time tool visibility.</p>
          </div>
          <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </div>
      </motion.div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <CompactMetric title="VCs Tracked" value={statsLoading ? "—" : stats?.totalInvestors || 0} sub={enrichment ? `${enrichment.complete} enriched` : undefined} />
        <CompactMetric title="Researched" value={statsLoading ? "—" : stats?.researchedCount || 0} sub={statsLoading ? undefined : `of ${stats?.totalInvestors || 0}`} />
        <CompactMetric title="Emails Sent" value={statsLoading ? "—" : stats?.emailsSent || 0} sub={`${statsLoading ? 0 : stats?.emailsOpened || 0} opened`} />
        <CompactMetric title="Meetings" value={statsLoading ? "—" : stats?.meetingsScheduled || 0} sub="Scheduled" accent />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-2">
            {QUICK_ACTIONS.map((action, i) => (
              <Link key={i} href={action.href}>
                <div className="glass rounded-lg px-3 py-3 hover:border-primary/20 transition-all group cursor-pointer flex items-center gap-2.5">
                  <action.icon className="w-4 h-4 text-primary/60 group-hover:text-primary shrink-0 transition-colors" />
                  <span className="text-xs text-foreground/80 group-hover:text-foreground transition-colors">{action.label}</span>
                </div>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <Link href="/investors" className="block glass rounded-lg p-3 hover:border-primary/20 transition-all group">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-primary/60 group-hover:text-primary" />
                <span className="text-xs font-medium text-foreground">Investor Database</span>
                <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
              </div>
            </Link>
            <Link href="/workflows" className="block glass rounded-lg p-3 hover:border-primary/20 transition-all group">
              <div className="flex items-center gap-2">
                <Workflow className="w-4 h-4 text-primary/60 group-hover:text-primary" />
                <span className="text-xs font-medium text-foreground">Skillflows</span>
                <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
              </div>
            </Link>
            <Link href="/integrations" className="block glass rounded-lg p-3 hover:border-primary/20 transition-all group">
              <div className="flex items-center gap-2">
                <Plug className="w-4 h-4 text-primary/60 group-hover:text-primary" />
                <span className="text-xs font-medium text-foreground">Integrations</span>
                <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
              </div>
            </Link>
          </div>
        </div>

        <div className="glass rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">Recent Activity</span>
            <span className="text-xs text-muted-foreground">{recentActivity.length} actions</span>
          </div>
          <div className="flex-1 overflow-y-auto max-h-[320px]">
            {activityLoading ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
            ) : recentActivity.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">No recent activity. Open the Agent Console to get started.</div>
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
                    <span className="text-[10px] text-muted-foreground/60 shrink-0">
                      {format(new Date(entry.createdAt), "MMM d, HH:mm")}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CompactMetric({ title, value, sub, accent }: { title: string; value: any; sub?: string; accent?: boolean }) {
  return (
    <div className="bg-card/60 rounded-lg px-4 py-3 border border-border/60">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{title}</span>
      <div className={cn("text-xl font-bold font-serif mt-0.5", accent ? "text-success" : "text-foreground")}>{value}</div>
      {sub && <span className="text-[10px] text-muted-foreground">{sub}</span>}
    </div>
  );
}

function formatAction(action: string): string {
  return action.replace(/_/g, " ").replace(/^tool /, "").replace(/^schedule /, "");
}
