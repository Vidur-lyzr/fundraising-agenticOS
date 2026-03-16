import { useState, useRef } from "react";
import { useGetDashboardStats, useGetActivity } from "@workspace/api-client-react";
import { Users, Database, Send, ArrowRight, Workflow, BarChart3, Bot, Sparkles, Brain, Search, Mail, Plug } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "wouter";

const AGENTS = {
  analyst: { name: "Analyst" },
  peter: { name: "Peter" },
};
type AgentKey = keyof typeof AGENTS;

const NUDGES = [
  { label: "Research a new VC firm", prompt: "Research Sequoia Capital and their latest AI investments", icon: Search },
  { label: "Run deep research on top fits", prompt: "@deep-research Run deep research on all high-fit investors", icon: Brain },
  { label: "Draft emails for 90%+ investors", prompt: "Draft opening emails for all investors with fit scores above 90", icon: Mail },
  { label: "Show investor pipeline summary", prompt: "Give me a summary of our current investor pipeline and top prospects", icon: BarChart3 },
  { label: "Find AI-focused VCs", prompt: "Search for venture capital firms focused on AI infrastructure and developer tools", icon: Sparkles },
  { label: "Run social monitoring flow", prompt: "@social-monitoring Run social monitoring for all tracked investors", icon: Workflow },
];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 8 });
  const [, setLocation] = useLocation();

  const [activeAgent, setActiveAgent] = useState<AgentKey>("analyst");
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const enrichment = (stats as any)?.enrichment;

  const businessActions = (activity || []).filter((a: any) => {
    const action = a.action?.toLowerCase() || "";
    return action.includes("research") || action.includes("email") || action.includes("score") ||
      action.includes("enrich") || action.includes("monitor") || action.includes("chat") ||
      action.includes("deep_research") || action.includes("social") || action.includes("draft");
  });
  const recentActivity = businessActions.length > 0 ? businessActions : (activity || []).slice(0, 5);

  const handleSend = (text: string) => {
    if (!text.trim()) return;
    const encoded = encodeURIComponent(text.trim());
    setLocation(`/analyst?agent=${activeAgent}&prompt=${encoded}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(inputValue);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex flex-col items-center pt-12 pb-4"
      >
        <motion.img
          src={`${import.meta.env.BASE_URL}peter-avatar.png`}
          alt="Agent Peter"
          className="w-24 h-24 rounded-full object-cover border-2 border-primary/20 shadow-sm mb-3"
          initial={{ scale: 0.9 }}
          animate={{ scale: 1 }}
        />
        <h1 className="text-xl font-bold text-foreground font-serif mb-0.5">Agent Peter</h1>
        <p className="text-muted-foreground text-sm mb-6">Your Fundraising AgenticOS</p>

        <div className="w-full max-w-2xl mb-4">
          <div className="glass rounded-xl border border-primary/20 focus-within:border-primary/40 focus-within:shadow-md transition-all">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask Peter anything — research investors, draft emails, run skillflows..."
              rows={3}
              className="w-full bg-transparent px-5 pt-4 pb-2 text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none"
            />
            <div className="flex items-center justify-between px-5 pb-3">
              <div className="flex items-center gap-1 bg-secondary/60 rounded-lg border border-border/60 p-0.5">
                {(Object.keys(AGENTS) as AgentKey[]).map((key) => (
                  <button
                    key={key}
                    onClick={() => setActiveAgent(key)}
                    className={cn(
                      "px-3 py-1 rounded-md text-xs font-medium transition-all",
                      activeAgent === key
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {AGENTS[key].name}
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleSend(inputValue)}
                disabled={!inputValue.trim()}
                className="px-4 py-1.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm flex items-center gap-1.5"
              >
                <Send className="w-3 h-3" />
                Send
              </button>
            </div>
          </div>
        </div>

        <div className="w-full max-w-2xl mb-6">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {NUDGES.map((nudge, i) => (
              <motion.button
                key={i}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => handleSend(nudge.prompt)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-border bg-card hover:bg-secondary/60 hover:border-primary/20 transition-all text-left group"
              >
                <nudge.icon className="w-3.5 h-3.5 text-primary/60 group-hover:text-primary shrink-0 transition-colors" />
                <span className="text-xs text-foreground/80 group-hover:text-foreground transition-colors leading-tight">{nudge.label}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <CompactMetric title="VCs Tracked" value={statsLoading ? "—" : stats?.totalInvestors || 0} sub={enrichment ? `${enrichment.complete} enriched` : undefined} />
            <CompactMetric title="Researched" value={statsLoading ? "—" : stats?.researchedCount || 0} sub={statsLoading ? undefined : `of ${stats?.totalInvestors || 0}`} />
            <CompactMetric title="Emails Sent" value={statsLoading ? "—" : stats?.emailsSent || 0} sub={`${statsLoading ? 0 : stats?.emailsOpened || 0} opened`} />
            <CompactMetric title="Meetings" value={statsLoading ? "—" : stats?.meetingsScheduled || 0} sub="Scheduled" accent />
          </div>

          <div className="grid grid-cols-1 gap-2">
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
              <div className="p-8 text-center text-muted-foreground text-sm">No recent activity. Start by asking Peter to research a firm.</div>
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
