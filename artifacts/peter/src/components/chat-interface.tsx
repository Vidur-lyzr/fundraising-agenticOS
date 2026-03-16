import { useRef, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Bot, Wrench, Loader2, StopCircle, RefreshCcw, Brain, Search, Database, FileText, CheckCircle2, Lightbulb, ChevronDown, ChevronUp, Globe, Terminal, Code2 } from "lucide-react";
import { useSseChat, type ThinkingStep, type MessageSegment } from "@/hooks/use-sse-chat";
import { cn } from "@/lib/utils";

interface ChatInterfaceProps {
  endpointUrl: string;
  agentName: string;
  description: string;
  starters: string[];
}

const CATEGORY_CONFIG: Record<string, { icon: typeof Brain; color: string; bg: string }> = {
  thinking: { icon: Brain, color: "text-primary", bg: "bg-primary/10" },
  research: { icon: Globe, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/30" },
  database: { icon: Database, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
  analysis: { icon: Lightbulb, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/30" },
  writing: { icon: FileText, color: "text-violet-600", bg: "bg-violet-50 dark:bg-violet-950/30" },
  action: { icon: Wrench, color: "text-primary", bg: "bg-primary/10" },
  done: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
};

function formatToolInput(input: string): string {
  try {
    const parsed = JSON.parse(input);
    if (parsed.sql) return parsed.sql;
    if (parsed.query) return `Search: "${parsed.query}"`;
    if (parsed.url) return `URL: ${parsed.url}`;
    if (parsed.to) return `To: ${parsed.to}\nSubject: ${parsed.subject || ""}`;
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

function ActivityBlock({ steps, tools, isActive, isLast }: {
  steps: ThinkingStep[];
  tools: { name: string; input: string; result?: string }[];
  isActive: boolean;
  isLast: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());

  if (steps.length === 0 && tools.length === 0) return null;

  const toggleExpand = (stepNum: number) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepNum)) next.delete(stepNum);
      else next.add(stepNum);
      return next;
    });
  };

  const stepCount = steps.length || tools.length;
  const visibleSteps = collapsed ? steps.slice(-2) : steps;
  const hasMore = collapsed && steps.length > 2;

  return (
    <div className="my-3">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 hover:text-muted-foreground mb-2 transition-colors"
      >
        <Terminal className="w-3 h-3" />
        {collapsed ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronUp className="w-2.5 h-2.5" />}
        {stepCount} agent step{stepCount !== 1 ? "s" : ""} {collapsed ? "(expand)" : ""}
      </button>

      <div className="space-y-0.5 border-l-2 border-border/40 pl-3 ml-1.5">
        {hasMore && (
          <div className="text-[10px] text-muted-foreground/40 py-1">
            ... {steps.length - 2} earlier steps
          </div>
        )}
        {visibleSteps.map((step) => {
          const config = CATEGORY_CONFIG[step.category] || CATEGORY_CONFIG.action;
          const StepIcon = config.icon;
          const isLastStep = isLast && isActive && step === steps[steps.length - 1];
          const isExpanded = expandedSteps.has(step.step);

          let matchingTool: { name: string; input: string; result?: string } | undefined;
          if (step.tool) {
            const toolIdx = steps.filter(s => s.tool).indexOf(step);
            if (toolIdx >= 0 && toolIdx < tools.length) {
              matchingTool = tools[toolIdx];
            }
          }

          return (
            <div key={step.step}>
              <button
                onClick={() => step.tool ? toggleExpand(step.step) : null}
                className={cn(
                  "flex items-start gap-2.5 w-full text-left rounded-md px-2 py-1.5 transition-colors",
                  step.tool ? "hover:bg-secondary/50 cursor-pointer" : "cursor-default",
                  isExpanded && "bg-secondary/30"
                )}
              >
                <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5", config.bg)}>
                  {isLastStep ? (
                    <Loader2 className={cn("w-3 h-3 animate-spin", config.color)} />
                  ) : (
                    <StepIcon className={cn("w-3 h-3", config.color)} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs text-foreground/80 font-medium">{step.action}</span>
                    {step.tool && (
                      <code className="text-[9px] font-mono text-muted-foreground/50 bg-secondary/80 px-1 py-0.5 rounded">{step.tool}</code>
                    )}
                  </div>
                  {step.detail && (
                    <span className="text-[10px] text-muted-foreground block mt-0.5 truncate">
                      {step.detail}
                    </span>
                  )}
                </div>
                {step.tool && (
                  <Code2 className={cn("w-3 h-3 text-muted-foreground/30 shrink-0 mt-1.5 transition-transform", isExpanded && "text-primary/50")} />
                )}
              </button>

              {isExpanded && matchingTool && (
                <div className="ml-9 mt-1 mb-2 bg-secondary/20 rounded-lg border border-border/40 overflow-hidden text-[10px] font-mono">
                  <div className="px-3 py-2 border-b border-border/30">
                    <span className="text-[9px] font-sans font-semibold text-muted-foreground uppercase tracking-wider">Input</span>
                    <pre className="text-foreground/60 mt-1 whitespace-pre-wrap break-all max-h-[100px] overflow-y-auto leading-relaxed">{formatToolInput(matchingTool.input)}</pre>
                  </div>
                  {matchingTool.result && matchingTool.result !== "Completed" && (
                    <div className="px-3 py-2">
                      <span className="text-[9px] font-sans font-semibold text-muted-foreground uppercase tracking-wider">Result</span>
                      <pre className="text-foreground/60 mt-1 whitespace-pre-wrap break-all max-h-[150px] overflow-y-auto leading-relaxed">{formatToolResult(matchingTool.result)}</pre>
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

function TextBlock({ content, isUser }: { content: string; isUser: boolean }) {
  if (!content.trim()) return null;
  return (
    <div className={cn(
      "prose max-w-none prose-sm",
      isUser
        ? "prose-p:text-primary-foreground text-primary-foreground prose-headings:text-primary-foreground"
        : "prose-headings:text-foreground prose-p:text-foreground prose-a:text-primary prose-strong:text-foreground prose-code:text-primary/80 prose-code:bg-secondary prose-code:px-1 prose-code:rounded"
    )}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function ChatInterface({ endpointUrl, agentName, description, starters }: ChatInterfaceProps) {
  const { messages, sendMessage, isStreaming, stopStreaming, clearChat } = useSseChat(endpointUrl);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isStreaming]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (inputRef.current && inputRef.current.value) {
      sendMessage(inputRef.current.value);
      inputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-5xl mx-auto glass rounded-2xl overflow-hidden shadow-md">
      <div className="px-6 py-4 border-b border-border bg-secondary/40 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground tracking-tight font-serif">{agentName}</h2>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground/40 font-mono">gitclaw 1.1.0</span>
          <button
            onClick={clearChat}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors"
            title="Clear session"
          >
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-6 border border-border">
               <Bot className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2 font-serif">How can I help?</h3>
            <p className="text-muted-foreground mb-2 text-sm">
              I have access to real tools — web search, page scraping, the investor database, and email.
            </p>
            <p className="text-muted-foreground/60 mb-8 text-xs">
              Every tool call, search query, and database operation will be shown in real-time.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              {starters.map((starter, i) => (
                <button
                  key={i}
                  onClick={() => {
                    if (inputRef.current) {
                      inputRef.current.value = starter;
                      handleSubmit();
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-secondary hover:bg-primary/10 hover:text-primary hover:border-primary/20 border border-border text-sm text-foreground/80 transition-all cursor-pointer"
                >
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn("flex gap-4 max-w-[85%]", msg.role === "user" ? "ml-auto" : "")}
            >
              {msg.role === "assistant" && (
                <div className="w-8 h-8 rounded-lg bg-primary/10 shrink-0 flex items-center justify-center border border-primary/20 mt-1">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
              )}

              <div className={cn(
                "rounded-2xl px-5 py-4 min-w-0",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card border border-border text-foreground flex-1"
              )}>
                {msg.role === "assistant" && msg.segments && msg.segments.length > 0 ? (
                  msg.segments.map((segment, idx) => {
                    if (segment.type === "activity") {
                      return (
                        <ActivityBlock
                          key={`activity-${idx}`}
                          steps={segment.steps}
                          tools={segment.tools}
                          isActive={isStreaming && messages[messages.length - 1]?.id === msg.id}
                          isLast={idx === msg.segments!.length - 1}
                        />
                      );
                    }
                    return (
                      <TextBlock
                        key={`text-${idx}`}
                        content={segment.content}
                        isUser={false}
                      />
                    );
                  })
                ) : (
                  <>
                    {msg.role === "assistant" && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                      <ActivityBlock
                        steps={msg.thinkingSteps}
                        tools={msg.tools || []}
                        isActive={isStreaming && messages[messages.length - 1]?.id === msg.id}
                        isLast={true}
                      />
                    )}
                    <TextBlock content={msg.content} isUser={msg.role === "user"} />
                  </>
                )}
              </div>
            </div>
          ))
        )}

        {isStreaming && messages.length > 0 && !messages[messages.length - 1]?.content && !(messages[messages.length - 1]?.thinkingSteps?.length) && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground pl-12">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Agent is working...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 bg-secondary/40 border-t border-border">
        <form onSubmit={handleSubmit} className="relative flex items-center">
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a command..."
            disabled={isStreaming}
            className="w-full bg-card border border-border rounded-xl pl-4 pr-12 py-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all disabled:opacity-50"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={stopStreaming}
              className="absolute right-2 p-2 text-destructive hover:text-destructive/80 hover:bg-destructive/10 rounded-lg transition-colors"
            >
              <StopCircle className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="submit"
              className="absolute right-2 p-2 text-primary hover:text-primary-foreground hover:bg-primary rounded-lg transition-colors"
            >
              <Send className="w-5 h-5" />
            </button>
          )}
        </form>
        <div className="text-center mt-2">
           <span className="text-[10px] text-muted-foreground/50 font-mono">Model: claude-sonnet-4 · gitclaw 1.1.0</span>
        </div>
      </div>
    </div>
  );
}
