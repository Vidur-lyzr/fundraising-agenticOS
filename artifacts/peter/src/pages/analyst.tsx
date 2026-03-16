import { useState, useRef, useEffect, useMemo } from "react";
import { Streamdown, createAnimatePlugin } from "streamdown";
import "streamdown/styles.css";
import { Send, Bot, Loader2, StopCircle, RefreshCcw, Brain, Globe, Database, Lightbulb, FileText, Wrench, CheckCircle2, Search, Mail, Sparkles, BarChart3, Code2 } from "lucide-react";
import { useSseChat, type ThinkingStep, type MessageSegment } from "@/hooks/use-sse-chat";
import { getChatWithAnalystUrl, getChatWithPeterUrl } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const AGENTS = {
  analyst: {
    name: "Analyst Agent",
    description: "Expert in VC research, thesis analysis, and fit scoring.",
    getUrl: getChatWithAnalystUrl,
  },
  peter: {
    name: "Peter Agent",
    description: "Crafts hyper-personalized outreach based on Analyst's research.",
    getUrl: getChatWithPeterUrl,
  },
};

type AgentKey = keyof typeof AGENTS;

const STARTERS = [
  { label: "Research Sequoia Capital", prompt: "Research Sequoia Capital and their latest AI investments", icon: Search },
  { label: "Find best a16z partner for Lyzr", prompt: "Find the best partner at a16z for Lyzr", icon: Sparkles },
  { label: "Score all tier-1 firms", prompt: "Score all tier-1 firms in the DB", icon: BarChart3 },
  { label: "Draft emails for 90%+ fits", prompt: "Draft opening emails for all investors with fit scores above 90", icon: Mail },
  { label: "Run deep research flow", prompt: "@deep-research Run deep research on all high-fit investors", icon: Brain },
  { label: "Unresearched firms report", prompt: "What firms have we not researched yet?", icon: Database },
];

const CATEGORY_CONFIG: Record<string, { icon: typeof Brain; color: string; bg: string }> = {
  thinking: { icon: Brain, color: "text-primary", bg: "bg-primary/10" },
  research: { icon: Globe, color: "text-blue-600", bg: "bg-blue-50" },
  database: { icon: Database, color: "text-emerald-600", bg: "bg-emerald-50" },
  analysis: { icon: Lightbulb, color: "text-amber-600", bg: "bg-amber-50" },
  writing: { icon: FileText, color: "text-violet-600", bg: "bg-violet-50" },
  action: { icon: Wrench, color: "text-primary", bg: "bg-primary/10" },
  done: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
};

function formatToolInput(input: string): string {
  try {
    const parsed = JSON.parse(input);
    if (parsed.sql) return parsed.sql;
    if (parsed.query) return `"${parsed.query}"`;
    if (parsed.url) return parsed.url;
    if (parsed.to) return `To: ${parsed.to} — ${parsed.subject || ""}`;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return input;
  }
}

function formatToolResult(result: string): string {
  if (!result || result === "Completed") return "";
  try {
    const parsed = JSON.parse(result);
    return JSON.stringify(parsed, null, 2).substring(0, 1500);
  } catch {
    return result.substring(0, 1500);
  }
}

function StreamingPlaceholder() {
  const phases = [
    "Connecting to agent...",
    "Reading context...",
    "Analyzing your request...",
    "Preparing tools...",
  ];
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setPhase((p) => (p + 1) % phases.length);
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="border-l-2 border-primary/20 ml-1 pl-4 py-2">
      <div className="flex items-center gap-2.5">
        <div className="w-5 h-5 rounded flex items-center justify-center bg-primary/10">
          <Loader2 className="w-3 h-3 animate-spin text-primary" />
        </div>
        <motion.span
          key={phase}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xs font-medium text-foreground/60"
        >
          {phases[phase]}
        </motion.span>
      </div>
      <div className="flex gap-1 mt-2 ml-7">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-primary/30"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
          />
        ))}
      </div>
    </div>
  );
}

function StepRow({ step, isLast, isActive, tool, onToggle, isExpanded }: {
  step: ThinkingStep;
  isLast: boolean;
  isActive: boolean;
  tool?: { name: string; input: string; result?: string };
  onToggle: () => void;
  isExpanded: boolean;
}) {
  const config = CATEGORY_CONFIG[step.category] || CATEGORY_CONFIG.action;
  const StepIcon = config.icon;
  const showSpinner = isLast && isActive;

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2 }}
    >
      <button
        onClick={() => step.tool ? onToggle() : null}
        className={cn(
          "flex items-start gap-2.5 w-full text-left rounded-md px-2 py-1.5 transition-colors",
          step.tool ? "hover:bg-secondary/50 cursor-pointer" : "cursor-default",
          isExpanded && "bg-secondary/30"
        )}
      >
        <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5", config.bg)}>
          {showSpinner ? (
            <Loader2 className={cn("w-3 h-3 animate-spin", config.color)} />
          ) : (
            <StepIcon className={cn("w-3 h-3", config.color)} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-medium text-foreground/80">{step.action}</span>
            {step.tool && (
              <code className="text-[9px] font-mono text-muted-foreground/60 bg-secondary/80 px-1.5 py-0.5 rounded">{step.tool}</code>
            )}
          </div>
          {step.detail && (
            <span className="text-[10px] text-muted-foreground block mt-0.5 truncate">{step.detail}</span>
          )}
        </div>
        {step.tool && (
          <Code2 className={cn("w-3 h-3 text-muted-foreground/30 shrink-0 mt-1.5 transition-transform", isExpanded && "text-primary/50")} />
        )}
      </button>

      {isExpanded && tool && (
        <div className="ml-9 mt-1 mb-2 bg-secondary/20 rounded-lg border border-border/40 overflow-hidden text-[10px] font-mono">
          <div className="px-3 py-2 border-b border-border/30">
            <span className="text-[9px] font-sans font-semibold text-muted-foreground uppercase tracking-wider">Input</span>
            <pre className="text-foreground/60 mt-1 whitespace-pre-wrap break-all max-h-[100px] overflow-y-auto leading-relaxed">{formatToolInput(tool.input)}</pre>
          </div>
          {tool.result && tool.result !== "Completed" && (
            <div className="px-3 py-2">
              <span className="text-[9px] font-sans font-semibold text-muted-foreground uppercase tracking-wider">Result</span>
              <pre className="text-foreground/60 mt-1 whitespace-pre-wrap break-all max-h-[150px] overflow-y-auto leading-relaxed">{formatToolResult(tool.result)}</pre>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

function StreamdownBlock({ content, isStreaming }: { content: string; isStreaming: boolean }) {
  const animatePlugin = useMemo(() => createAnimatePlugin({ animation: "fadeIn", duration: 200, sep: "word" }), []);

  if (!content.trim()) return null;

  return (
    <div className="prose prose-sm max-w-none prose-headings:font-serif prose-headings:text-foreground prose-headings:font-bold prose-h1:text-xl prose-h2:text-lg prose-h3:text-base prose-p:text-foreground/90 prose-p:leading-relaxed prose-a:text-primary prose-strong:text-foreground prose-code:text-primary/80 prose-code:bg-secondary prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:text-xs prose-pre:bg-secondary prose-pre:border prose-pre:border-border prose-pre:rounded-lg prose-li:text-foreground/90 prose-li:leading-relaxed prose-table:text-sm prose-th:text-foreground prose-th:font-semibold prose-td:text-foreground/80 prose-hr:border-border">
      <Streamdown animated={isStreaming ? animatePlugin : undefined}>
        {content}
      </Streamdown>
    </div>
  );
}

function AssistantSegments({ segments, isStreaming, thinkingSteps, tools, content }: {
  segments?: MessageSegment[];
  isStreaming: boolean;
  thinkingSteps?: ThinkingStep[];
  tools?: { name: string; input: string; result?: string }[];
  content: string;
}) {
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());

  const toggleStep = (stepNum: number) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepNum)) next.delete(stepNum);
      else next.add(stepNum);
      return next;
    });
  };

  if (segments && segments.length > 0) {
    return (
      <>
        {segments.map((segment, idx) => {
          if (segment.type === "activity" && segment.steps.length > 0) {
            const isLastSegment = idx === segments.length - 1;
            return (
              <div key={`activity-${idx}`} className="my-3 space-y-0 border-l-2 border-primary/20 ml-1">
                <AnimatePresence initial={false}>
                  {segment.steps.map((step, sIdx) => {
                    let matchingTool: { name: string; input: string; result?: string } | undefined;
                    if (step.tool && segment.tools) {
                      const toolIdx = segment.steps.filter(s => s.tool).indexOf(step);
                      if (toolIdx >= 0 && toolIdx < segment.tools.length) {
                        matchingTool = segment.tools[toolIdx];
                      }
                    }
                    return (
                      <StepRow
                        key={step.step}
                        step={step}
                        isLast={isLastSegment && sIdx === segment.steps.length - 1}
                        isActive={isStreaming}
                        tool={matchingTool}
                        onToggle={() => toggleStep(step.step)}
                        isExpanded={expandedSteps.has(step.step)}
                      />
                    );
                  })}
                </AnimatePresence>
              </div>
            );
          }
          if (segment.type === "text" && segment.content.trim()) {
            const isLastSegment = idx === segments.length - 1;
            return (
              <StreamdownBlock
                key={`text-${idx}`}
                content={segment.content}
                isStreaming={isStreaming && isLastSegment}
              />
            );
          }
          return null;
        })}
      </>
    );
  }

  const allSteps = thinkingSteps || [];
  const allTools = tools || [];

  return (
    <>
      {allSteps.length > 0 && (
        <div className="mb-4 space-y-0 border-l-2 border-primary/20 ml-1">
          <AnimatePresence initial={false}>
            {allSteps.map((step, sIdx) => {
              let matchingTool: { name: string; input: string; result?: string } | undefined;
              if (step.tool) {
                const toolIdx = allSteps.filter(s => s.tool).indexOf(step);
                if (toolIdx >= 0 && toolIdx < allTools.length) {
                  matchingTool = allTools[toolIdx];
                }
              }
              return (
                <StepRow
                  key={step.step}
                  step={step}
                  isLast={sIdx === allSteps.length - 1}
                  isActive={isStreaming}
                  tool={matchingTool}
                  onToggle={() => toggleStep(step.step)}
                  isExpanded={expandedSteps.has(step.step)}
                />
              );
            })}
          </AnimatePresence>
        </div>
      )}
      <StreamdownBlock content={content} isStreaming={isStreaming} />
    </>
  );
}

export default function AgentConsole() {
  const params = new URLSearchParams(window.location.search);
  const initialAgent = (params.get("agent") as AgentKey) || "analyst";
  const initialPrompt = params.get("prompt") || "";

  const [activeAgent, setActiveAgent] = useState<AgentKey>(initialAgent);
  const agent = AGENTS[activeAgent];
  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
  const endpoint = `${baseUrl}${agent.getUrl()}`;

  const { messages, sendMessage, isStreaming, stopStreaming, clearChat } = useSseChat(endpoint);
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const autoSentRef = useRef(false);

  useEffect(() => {
    if (initialPrompt && !autoSentRef.current && messages.length === 0) {
      autoSentRef.current = true;
      window.history.replaceState({}, "", window.location.pathname);
      sendMessage(initialPrompt);
    }
  }, [initialPrompt]);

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
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between mb-4 shrink-0">
        <div className="flex items-center gap-3">
          <img
            src={`${import.meta.env.BASE_URL}peter-avatar.png`}
            alt="Agent Peter"
            className="w-9 h-9 rounded-full object-cover border border-primary/20"
          />
          <div>
            <h1 className="text-lg font-bold text-foreground font-serif leading-tight">Agent Console</h1>
            <span className="text-[10px] text-muted-foreground/50 font-mono">claude-sonnet-4 · gitclaw 1.1.0</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-secondary rounded-lg border border-border p-0.5">
            {(Object.keys(AGENTS) as AgentKey[]).map((key) => (
              <button
                key={key}
                onClick={() => { setActiveAgent(key); clearChat(); }}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                  activeAgent === key
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {key === "analyst" ? "Analyst" : "Peter"}
              </button>
            ))}
          </div>
          {hasConversation && (
            <button onClick={clearChat} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary" title="New conversation">
              <RefreshCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <AnimatePresence mode="wait">
          {!hasConversation ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-secondary flex items-center justify-center mb-5 border border-border">
                <Bot className="w-7 h-7 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-bold text-foreground font-serif mb-1">What should I work on?</h2>
              <p className="text-sm text-muted-foreground mb-1.5 text-center max-w-md">
                I can research VCs, scrape websites, query the database, score investors, and draft outreach emails.
              </p>
              <p className="text-xs text-muted-foreground/50 mb-8 text-center">
                Every tool call, search query, and database operation is shown in real time.
              </p>

              <div className="w-full max-w-xl grid grid-cols-2 gap-2 mb-8">
                {STARTERS.map((starter, i) => (
                  <motion.button
                    key={i}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => handleSend(starter.prompt)}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-border bg-card hover:bg-secondary/60 hover:border-primary/20 transition-all text-left group"
                  >
                    <starter.icon className="w-3.5 h-3.5 text-primary/50 group-hover:text-primary shrink-0 transition-colors" />
                    <span className="text-xs text-foreground/70 group-hover:text-foreground transition-colors leading-tight">{starter.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="conversation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-5 pb-4"
            >
              {messages.map((msg, msgIdx) => (
                <div key={msg.id}>
                  {msg.role === "user" ? (
                    <div className="flex justify-end">
                      <div className="bg-primary text-primary-foreground rounded-2xl rounded-br-md px-5 py-3 max-w-[70%] shadow-sm">
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-3">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 shrink-0 flex items-center justify-center border border-primary/20 mt-1">
                        <Bot className="w-3.5 h-3.5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        {(() => {
                          const isLatest = msgIdx === messages.length - 1;
                          const active = isStreaming && isLatest;
                          const hasSegments = msg.segments && msg.segments.length > 0;
                          const hasSteps = msg.thinkingSteps && msg.thinkingSteps.length > 0;
                          const hasContent = !!msg.content;

                          if (!hasSegments && !hasSteps && !hasContent && active) {
                            return <StreamingPlaceholder />;
                          }

                          return (
                            <AssistantSegments
                              segments={msg.segments}
                              isStreaming={active}
                              thinkingSteps={msg.thinkingSteps}
                              tools={msg.tools}
                              content={msg.content}
                            />
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 pt-3 border-t border-border/50">
        <div className="glass rounded-xl border border-primary/15 focus-within:border-primary/40 focus-within:shadow-sm transition-all">
          <div className="flex items-end gap-2 px-4 py-3">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isStreaming ? "Agent is working..." : "Ask anything — research, score, draft emails, run skillflows..."}
              rows={1}
              disabled={isStreaming}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/40 resize-none focus:outline-none disabled:opacity-50 min-h-[24px] max-h-[120px]"
              style={{ height: 'auto' }}
              onInput={(e) => {
                const t = e.currentTarget;
                t.style.height = 'auto';
                t.style.height = Math.min(t.scrollHeight, 120) + 'px';
              }}
            />
            {isStreaming ? (
              <button
                onClick={stopStreaming}
                className="px-3 py-1.5 bg-destructive/10 hover:bg-destructive/20 text-destructive rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0"
              >
                <StopCircle className="w-3.5 h-3.5" />
                Stop
              </button>
            ) : (
              <button
                onClick={() => handleSend(inputValue)}
                disabled={!inputValue.trim()}
                className="p-2 text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-30 rounded-lg transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
