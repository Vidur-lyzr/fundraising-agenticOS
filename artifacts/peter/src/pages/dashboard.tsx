import React, { useState, useRef, useEffect } from "react";
import { useGetDashboardStats, useGetActivity, getChatWithPeterUrl } from "@workspace/api-client-react";
import { Users, Mail, Calendar, Database, Send, ArrowRight, Search, Sparkles, MessageSquare, Zap, Workflow, Brain, BarChart3 } from "lucide-react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

const NUDGES = [
  { label: "Research a new VC firm", prompt: "Research Sequoia Capital and their latest AI investments", icon: Search, category: "discovery" },
  { label: "Run deep research on top fits", prompt: "@deep-research Run deep research on all high-fit investors", icon: Brain, category: "workflow" },
  { label: "Draft emails for 90%+ investors", prompt: "Draft opening emails for all investors with fit scores above 90", icon: Mail, category: "outreach" },
  { label: "Show investor pipeline summary", prompt: "Give me a summary of our current investor pipeline and top prospects", icon: BarChart3, category: "database" },
  { label: "Find AI-focused VCs", prompt: "Search for venture capital firms focused on AI infrastructure and developer tools", icon: Sparkles, category: "discovery" },
  { label: "Run social monitoring flow", prompt: "@social-monitoring Run social monitoring for all tracked investors", icon: Workflow, category: "workflow" },
];

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 8 });
  const [message, setMessage] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: string; content: string }[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const enrichment = (stats as any)?.enrichment;

  const businessActions = (activity || []).filter((a: any) => {
    const action = a.action?.toLowerCase() || "";
    return action.includes("research") || action.includes("email") || action.includes("score") ||
      action.includes("enrich") || action.includes("monitor") || action.includes("chat") ||
      action.includes("deep_research") || action.includes("social") || action.includes("draft");
  });
  const recentActivity = businessActions.length > 0 ? businessActions : (activity || []).slice(0, 5);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isStreaming) return;
    const userMsg = text.trim();
    setMessage("");
    setChatMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setIsStreaming(true);

    try {
      const endpoint = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${getChatWithPeterUrl()}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });

      if (!res.ok) throw new Error("Failed to send message");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      setChatMessages(prev => [...prev, { role: "assistant", content: "" }]);

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.slice(6));
                if (data.type === "chunk" && data.content) {
                  assistantContent += data.content;
                  setChatMessages(prev => {
                    const updated = [...prev];
                    updated[updated.length - 1] = { role: "assistant", content: assistantContent };
                    return updated;
                  });
                }
              } catch {}
            }
          }
        }
      }
    } catch {
      setChatMessages(prev => [...prev, { role: "assistant", content: "Sorry, I couldn't process that request. Please try again." }]);
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(message);
    }
  };

  const hasConversation = chatMessages.length > 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <AnimatePresence mode="wait">
        {!hasConversation ? (
          <motion.div
            key="hero"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex flex-col items-center pt-6"
          >
            <motion.img
              src={`${import.meta.env.BASE_URL}peter-avatar.png`}
              alt="Agent Peter"
              className="w-20 h-20 rounded-full object-cover border-2 border-primary/20 shadow-md mb-4"
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
            />
            <h1 className="text-2xl font-bold text-foreground font-serif mb-1">Agent Peter</h1>
            <p className="text-muted-foreground text-sm mb-6">Lyzr Fundraising AgenticOS — ask anything about your pipeline.</p>

            <div className="w-full max-w-2xl mb-6">
              <div className="glass rounded-xl border border-primary/20 focus-within:border-primary/40 focus-within:shadow-md transition-all">
                <textarea
                  ref={inputRef}
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask Peter anything — research investors, draft emails, run workflows..."
                  rows={3}
                  className="w-full bg-transparent px-5 pt-4 pb-2 text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none"
                />
                <div className="flex items-center justify-between px-5 pb-3">
                  <span className="text-[10px] text-muted-foreground/40">Press Enter to send</span>
                  <button
                    onClick={() => sendMessage(message)}
                    disabled={!message.trim() || isStreaming}
                    className="px-4 py-1.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm flex items-center gap-1.5"
                  >
                    <Send className="w-3 h-3" />
                    Send
                  </button>
                </div>
              </div>
            </div>

            <div className="w-full max-w-2xl mb-8">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {NUDGES.map((nudge, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    onClick={() => sendMessage(nudge.prompt)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-border bg-card hover:bg-secondary/60 hover:border-primary/20 transition-all text-left group"
                  >
                    <nudge.icon className="w-3.5 h-3.5 text-primary/60 group-hover:text-primary shrink-0 transition-colors" />
                    <span className="text-xs text-foreground/80 group-hover:text-foreground transition-colors leading-tight">{nudge.label}</span>
                  </motion.button>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="chat"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col"
          >
            <div className="flex items-center gap-3 mb-4">
              <img
                src={`${import.meta.env.BASE_URL}peter-avatar.png`}
                alt="Agent Peter"
                className="w-8 h-8 rounded-full object-cover border border-primary/20"
              />
              <div>
                <h2 className="text-lg font-bold text-foreground font-serif">Agent Peter</h2>
              </div>
            </div>

            <div className="glass rounded-xl overflow-hidden mb-4 max-h-[400px] overflow-y-auto">
              <div className="divide-y divide-border/50">
                {chatMessages.map((msg, i) => (
                  <div key={i} className={cn("px-5 py-4", msg.role === "user" ? "bg-secondary/20" : "bg-card")}>
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-[10px] font-bold",
                        msg.role === "user" ? "bg-primary/10 text-primary" : "bg-accent/10 text-accent"
                      )}>
                        {msg.role === "user" ? "Y" : "P"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">{msg.content || (isStreaming && i === chatMessages.length - 1 ? "Thinking..." : "")}</p>
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </div>

            <div className="glass rounded-xl border border-primary/20 focus-within:border-primary/40 transition-all">
              <div className="flex items-center gap-2 px-4 py-3">
                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Continue the conversation..."
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none"
                />
                <button
                  onClick={() => sendMessage(message)}
                  disabled={!message.trim() || isStreaming}
                  className="px-3 py-1.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm flex items-center gap-1.5 shrink-0"
                >
                  {isStreaming ? <span className="animate-pulse">...</span> : <Send className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
              <span className="text-sm font-semibold text-foreground">Enrichment Progress</span>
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

      <div className="glass rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">Recent Activity</span>
          <span className="text-xs text-muted-foreground">{recentActivity.length} actions</span>
        </div>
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
                <span className="text-xs text-muted-foreground/60 shrink-0">
                  {format(new Date(entry.createdAt), "MMM d, HH:mm")}
                </span>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-3">
        <Link href="/investors" className="flex-1 glass rounded-xl p-4 hover:border-primary/20 transition-all group">
          <div className="flex items-center gap-2 mb-1">
            <Database className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Investor Database</span>
            <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
          </div>
          <p className="text-xs text-muted-foreground">Browse, enrich, and research all tracked VCs.</p>
        </Link>
        <Link href="/workflows" className="flex-1 glass rounded-xl p-4 hover:border-primary/20 transition-all group">
          <div className="flex items-center gap-2 mb-1">
            <Workflow className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Workflows</span>
            <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
          </div>
          <p className="text-xs text-muted-foreground">Manage automated skill flows and schedulers.</p>
        </Link>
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
