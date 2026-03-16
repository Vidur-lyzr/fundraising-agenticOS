import { useRef, useEffect, useState, useMemo } from "react";
import { Streamdown, createAnimatePlugin } from "streamdown";
import "streamdown/styles.css";
import { Send, Bot, Loader2, StopCircle, RefreshCcw, Brain, Database, FileText, CheckCircle2, Lightbulb, Globe, Wrench, Code2 } from "lucide-react";
import { useSseChat, type ThinkingStep } from "@/hooks/use-sse-chat";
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
    <div>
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
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-foreground/80 font-medium">{step.action}</span>
            {step.tool && (
              <code className="text-[9px] font-mono text-muted-foreground/50 bg-secondary/80 px-1 py-0.5 rounded">{step.tool}</code>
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
    </div>
  );
}

function StreamdownText({ content, isStreaming }: { content: string; isStreaming: boolean }) {
  const animatePlugin = useMemo(() => createAnimatePlugin({ animation: "fadeIn", duration: 200, sep: "word" }), []);

  if (!content.trim()) return null;

  return (
    <div className="prose max-w-none prose-sm prose-headings:text-foreground prose-p:text-foreground prose-a:text-primary prose-strong:text-foreground prose-code:text-primary/80 prose-code:bg-secondary prose-code:px-1 prose-code:rounded prose-li:text-foreground prose-ol:text-foreground prose-ul:text-foreground">
      <Streamdown
        animated={isStreaming ? animatePlugin : undefined}
      >
        {content}
      </Streamdown>
    </div>
  );
}

function AssistantMessage({ msg, isStreaming, isLatest }: {
  msg: {
    segments?: Array<{ type: string; content?: string; steps?: ThinkingStep[]; tools?: Array<{ name: string; input: string; result?: string }> }>;
    thinkingSteps?: ThinkingStep[];
    tools?: Array<{ name: string; input: string; result?: string }>;
    content: string;
  };
  isStreaming: boolean;
  isLatest: boolean;
}) {
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set());
  const active = isStreaming && isLatest;

  const toggleStep = (stepNum: number) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepNum)) next.delete(stepNum);
      else next.add(stepNum);
      return next;
    });
  };

  if (msg.segments && msg.segments.length > 0) {
    return (
      <>
        {msg.segments.map((segment, idx) => {
          if (segment.type === "activity" && segment.steps) {
            const isLastSegment = idx === msg.segments!.length - 1;
            return (
              <div key={`activity-${idx}`} className="my-2 space-y-0.5 border-l-2 border-border/40 pl-3 ml-1">
                {segment.steps.map((step, sIdx) => {
                  let matchingTool: { name: string; input: string; result?: string } | undefined;
                  if (step.tool && segment.tools) {
                    const toolIdx = segment.steps!.filter(s => s.tool).indexOf(step);
                    if (toolIdx >= 0 && toolIdx < segment.tools.length) {
                      matchingTool = segment.tools[toolIdx];
                    }
                  }
                  return (
                    <StepRow
                      key={step.step}
                      step={step}
                      isLast={isLastSegment && sIdx === segment.steps!.length - 1}
                      isActive={active}
                      tool={matchingTool}
                      onToggle={() => toggleStep(step.step)}
                      isExpanded={expandedSteps.has(step.step)}
                    />
                  );
                })}
              </div>
            );
          }
          if (segment.type === "text" && segment.content) {
            const isLastSegment = idx === msg.segments!.length - 1;
            return (
              <StreamdownText
                key={`text-${idx}`}
                content={segment.content}
                isStreaming={active && isLastSegment}
              />
            );
          }
          return null;
        })}
      </>
    );
  }

  const allSteps = msg.thinkingSteps || [];
  const allTools = msg.tools || [];

  return (
    <>
      {allSteps.length > 0 && (
        <div className="my-2 space-y-0.5 border-l-2 border-border/40 pl-3 ml-1">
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
                isActive={active}
                tool={matchingTool}
                onToggle={() => toggleStep(step.step)}
                isExpanded={expandedSteps.has(step.step)}
              />
            );
          })}
        </div>
      )}
      <StreamdownText content={msg.content} isStreaming={active} />
    </>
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
          messages.map((msg, msgIdx) => (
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
                {msg.role === "user" ? (
                  <div className="prose max-w-none prose-sm prose-p:text-primary-foreground text-primary-foreground prose-headings:text-primary-foreground">
                    <p>{msg.content}</p>
                  </div>
                ) : (
                  <AssistantMessage
                    msg={msg}
                    isStreaming={isStreaming}
                    isLatest={msgIdx === messages.length - 1}
                  />
                )}
              </div>
            </div>
          ))
        )}

        {isStreaming && messages.length > 0 && !messages[messages.length - 1]?.content && !(messages[messages.length - 1]?.thinkingSteps?.length) && !(messages[messages.length - 1]?.segments?.length) && (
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
