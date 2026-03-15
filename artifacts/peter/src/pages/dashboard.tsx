import React, { useState, useRef, useEffect } from "react";
import { useGetDashboardStats, useGetActivity, getChatWithPeterUrl } from "@workspace/api-client-react";
import { Users, Database, Send, ArrowRight, Search, Sparkles, Workflow, Brain, BarChart3, Mail, Bot, Loader2, StopCircle, RefreshCcw, CheckCircle2, Lightbulb, FileText, Wrench, ChevronDown, ChevronUp, Globe, Code2, Terminal, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Link } from "wouter";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useSseChat, type ThinkingStep } from "@/hooks/use-sse-chat";

const NUDGES = [
  { label: "Research a new VC firm", prompt: "Research Sequoia Capital and their latest AI investments", icon: Search, category: "discovery" },
  { label: "Run deep research on top fits", prompt: "@deep-research Run deep research on all high-fit investors", icon: Brain, category: "workflow" },
  { label: "Draft emails for 90%+ investors", prompt: "Draft opening emails for all investors with fit scores above 90", icon: Mail, category: "outreach" },
  { label: "Show investor pipeline summary", prompt: "Give me a summary of our current investor pipeline and top prospects", icon: BarChart3, category: "database" },
  { label: "Find AI-focused VCs", prompt: "Search for venture capital firms focused on AI infrastructure and developer tools", icon: Sparkles, category: "discovery" },
  { label: "Run social monitoring flow", prompt: "@social-monitoring Run social monitoring for all tracked investors", icon: Workflow, category: "workflow" },
];

const CATEGORY_CONFIG: Record<string, { icon: typeof Brain; color: string; bg: string; label: string }> = {
  thinking: { icon: Brain, color: "text-primary", bg: "bg-primary/10", label: "Thinking" },
  research: { icon: Globe, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30", label: "Research" },
  database: { icon: Database, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-950/30", label: "Database" },
  analysis: { icon: Lightbulb, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/30", label: "Analysis" },
  writing: { icon: FileText, color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-950/30", label: "Writing" },
  action: { icon: Wrench, color: "text-primary", bg: "bg-primary/10", label: "Action" },
  done: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10", label: "Done" },
};

function ToolActivityPanel({ steps, isActive, toolDetails }: { steps: ThinkingStep[]; isActive: boolean; toolDetails: { name: string; input: string; result?: string }[] }) {
  const [expandedStep, setExpandedStep] = useState<number | null>(null);

  if (steps.length === 0) return null;

  return (
    <div className="mb-4">
      <div className="flex items-center gap-2 mb-2">
        <Terminal className="w-3 h-3 text-primary/60" />
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Agent Activity</span>
        <span className="text-[10px] text-muted-foreground/50">{steps.length} steps</span>
      </div>
      <div className="space-y-1 border-l-2 border-border/50 pl-3 ml-1">
        {steps.map((step, i) => {
          const config = CATEGORY_CONFIG[step.category] || CATEGORY_CONFIG.action;
          const StepIcon = config.icon;
          const isLast = i === steps.length - 1 && isActive;
          const matchingTool = toolDetails.find((t, ti) => {
            const toolSteps = steps.filter(s => s.tool);
            const toolIndex = toolSteps.indexOf(step);
            return toolIndex === ti;
          });
          const isExpanded = expandedStep === step.step;

          return (
            <div key={step.step}>
              <button
                onClick={() => step.tool ? setExpandedStep(isExpanded ? null : step.step) : null}
                className={cn(
                  "flex items-start gap-2 w-full text-left rounded-md px-2 py-1.5 transition-colors",
                  step.tool ? "hover:bg-secondary/60 cursor-pointer" : "cursor-default",
                  isExpanded && "bg-secondary/40"
                )}
              >
                <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5", config.bg)}>
                  {isLast ? (
                    <Loader2 className={cn("w-3 h-3 animate-spin", config.color)} />
                  ) : (
                    <StepIcon className={cn("w-3 h-3", config.color)} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-foreground/80 font-medium">{step.action}</span>
                    {step.tool && (
                      <span className="text-[9px] font-mono text-muted-foreground/50 bg-secondary/60 px-1 py-0.5 rounded">{step.tool}</span>
                    )}
                  </div>
                  {step.detail && (
                    <span className="text-[10px] text-muted-foreground mt-0.5 block truncate">
                      {step.detail}
                    </span>
                  )}
                </div>
                {step.tool && (
                  <ChevronDown className={cn("w-3 h-3 text-muted-foreground/40 shrink-0 mt-1 transition-transform", isExpanded && "rotate-180")} />
                )}
              </button>
              {isExpanded && matchingTool && (
                <div className="ml-9 mt-1 mb-2 bg-secondary/30 rounded-lg border border-border/50 overflow-hidden">
                  <div className="px-3 py-2 border-b border-border/30">
                    <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">Input</span>
                    <pre className="text-[10px] text-foreground/70 font-mono mt-1 whitespace-pre-wrap break-all max-h-[100px] overflow-y-auto">{formatToolInput(matchingTool.input)}</pre>
                  </div>
                  {matchingTool.result && matchingTool.result !== "Completed" && (
                    <div className="px-3 py-2">
                      <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">Result</span>
                      <pre className="text-[10px] text-foreground/70 font-mono mt-1 whitespace-pre-wrap break-all max-h-[120px] overflow-y-auto">{matchingTool.result.substring(0, 800)}</pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatToolInput(input: string): string {
  try {
    const parsed = JSON.parse(input);
    if (parsed.sql) return parsed.sql;
    if (parsed.query) return `Search: "${parsed.query}"`;
    if (parsed.url) return `URL: ${parsed.url}`;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return input;
  }
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 8 });

  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
  const chatEndpoint = `${baseUrl}${getChatWithPeterUrl()}`;
  const { messages, sendMessage, isStreaming, stopStreaming, clearChat } = useSseChat(chatEndpoint);
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
  }, [messages, isStreaming]);

  const handleSend = (text: string) => {
    if (!text.trim() || isStreaming) return;
    sendMessage(text.trim());
    setInputValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(inputValue);
    }
  };

  const hasConversation = messages.length > 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <AnimatePresence mode="wait">
        {!hasConversation ? (
          <motion.div
            key="hero"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            className="flex flex-col items-center pt-20"
          >
            <motion.img
              src={`${import.meta.env.BASE_URL}peter-avatar.png`}
              alt="Agent Peter"
              className="w-16 h-16 rounded-full object-cover border-2 border-primary/20 shadow-sm mb-3"
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
            />
            <h1 className="text-xl font-bold text-foreground font-serif mb-0.5">Agent Peter</h1>
            <p className="text-muted-foreground text-sm mb-6">Your Fundraising AgenticOS</p>

            <div className="w-full max-w-2xl mb-6">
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
                  <span className="text-[10px] text-muted-foreground/40">Press Enter to send</span>
                  <button
                    onClick={() => handleSend(inputValue)}
                    disabled={!inputValue.trim() || isStreaming}
                    className="px-4 py-1.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm flex items-center gap-1.5"
                  >
                    <Send className="w-3 h-3" />
                    Send
                  </button>
                </div>
              </div>
            </div>

            <div className="w-full max-w-2xl mb-10">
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
        ) : (
          <motion.div
            key="chat"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <img
                  src={`${import.meta.env.BASE_URL}peter-avatar.png`}
                  alt="Agent Peter"
                  className="w-8 h-8 rounded-full object-cover border border-primary/20"
                />
                <div>
                  <h2 className="text-lg font-bold text-foreground font-serif">Agent Peter</h2>
                </div>
              </div>
              <button onClick={clearChat} className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="New conversation">
                <RefreshCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="glass rounded-xl overflow-hidden mb-4 max-h-[500px] overflow-y-auto">
              <div className="divide-y divide-border/50">
                {messages.map((msg) => (
                  <div key={msg.id} className={cn("px-5 py-4", msg.role === "user" ? "bg-secondary/20" : "bg-card")}>
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5",
                        msg.role === "user" ? "bg-primary/10 text-primary" : "bg-primary/10 text-primary"
                      )}>
                        {msg.role === "user" ? (
                          <span className="text-[10px] font-bold">Y</span>
                        ) : (
                          <Bot className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        {msg.role === "assistant" && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                          <ToolActivityPanel
                            steps={msg.thinkingSteps}
                            isActive={isStreaming && messages[messages.length - 1]?.id === msg.id}
                            toolDetails={msg.tools || []}
                          />
                        )}
                        {msg.content ? (
                          <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-foreground prose-a:text-primary prose-strong:text-foreground prose-code:text-primary/80 prose-code:bg-secondary prose-code:px-1 prose-code:rounded">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {msg.content}
                            </ReactMarkdown>
                          </div>
                        ) : isStreaming && messages[messages.length - 1]?.id === msg.id ? (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Agent is working...</span>
                          </div>
                        ) : null}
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
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Continue the conversation..."
                  rows={1}
                  className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 resize-none focus:outline-none"
                />
                {isStreaming ? (
                  <button
                    onClick={stopStreaming}
                    className="px-3 py-1.5 bg-destructive/10 hover:bg-destructive/20 text-destructive rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0"
                  >
                    <StopCircle className="w-3 h-3" />
                    Stop
                  </button>
                ) : (
                  <button
                    onClick={() => handleSend(inputValue)}
                    disabled={!inputValue.trim()}
                    className="px-3 py-1.5 bg-primary hover:bg-primary/90 disabled:opacity-40 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
            <div className="text-center mt-1">
              <span className="text-[10px] text-muted-foreground/40 font-mono">Model: claude-sonnet-4 · gitclaw 1.1.0</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <CompactMetric title="VCs Tracked" value={statsLoading ? "—" : stats?.totalInvestors || 0} sub={enrichment ? `${enrichment.complete} enriched` : undefined} />
            <CompactMetric title="Researched" value={statsLoading ? "—" : stats?.researchedCount || 0} sub={statsLoading ? undefined : `of ${stats?.totalInvestors || 0}`} />
            <CompactMetric title="Emails Sent" value={statsLoading ? "—" : stats?.emailsSent || 0} sub={`${statsLoading ? 0 : stats?.emailsOpened || 0} opened`} />
            <CompactMetric title="Meetings" value={statsLoading ? "—" : stats?.meetingsScheduled || 0} sub="Scheduled" accent />
          </div>

          <Link href="/investors" className="block glass rounded-xl p-4 hover:border-primary/20 transition-all group">
            <div className="flex items-center gap-2 mb-1">
              <Database className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Investor Database</span>
              <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
            </div>
            <p className="text-xs text-muted-foreground">Browse, enrich, and research all tracked VCs.</p>
          </Link>

          <Link href="/workflows" className="block glass rounded-xl p-4 hover:border-primary/20 transition-all group">
            <div className="flex items-center gap-2 mb-1">
              <Workflow className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Skillflows</span>
              <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-colors ml-auto" />
            </div>
            <p className="text-xs text-muted-foreground">Manage automated skill flows and schedulers.</p>
          </Link>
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
