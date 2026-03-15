import { useRef, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Send, Bot, Wrench, Loader2, StopCircle, RefreshCcw, Brain, Search, Database, FileText, CheckCircle2, Lightbulb, ChevronDown, ChevronUp } from "lucide-react";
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
  research: { icon: Search, color: "text-blue-600", bg: "bg-blue-50" },
  database: { icon: Database, color: "text-emerald-600", bg: "bg-emerald-50" },
  analysis: { icon: Lightbulb, color: "text-amber-600", bg: "bg-amber-50" },
  writing: { icon: FileText, color: "text-violet-600", bg: "bg-violet-50" },
  action: { icon: Wrench, color: "text-primary", bg: "bg-primary/10" },
  done: { icon: CheckCircle2, color: "text-success", bg: "bg-success/10" },
};

function ThinkingTimeline({ steps, isActive }: { steps: ThinkingStep[]; isActive: boolean }) {
  const [collapsed, setCollapsed] = useState(false);

  if (steps.length === 0) return null;

  const visibleSteps = collapsed ? steps.slice(-1) : steps;
  const hasMore = collapsed && steps.length > 1;

  return (
    <div className="mb-3">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 hover:text-muted-foreground mb-1.5 transition-colors"
      >
        {collapsed ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronUp className="w-2.5 h-2.5" />}
        {collapsed ? `${steps.length} steps (click to expand)` : `${steps.length} steps`}
      </button>

      <div className="space-y-1">
        {hasMore && (
          <div className="text-[10px] text-muted-foreground/40 pl-6 py-0.5">
            ... {steps.length - 1} earlier steps
          </div>
        )}
        {visibleSteps.map((step, i) => {
          const config = CATEGORY_CONFIG[step.category] || CATEGORY_CONFIG.action;
          const StepIcon = config.icon;
          const isLast = i === visibleSteps.length - 1 && isActive;

          return (
            <div key={step.step} className="flex items-start gap-2 group">
              <div className={cn("w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5", config.bg)}>
                {isLast ? (
                  <Loader2 className={cn("w-3 h-3 animate-spin", config.color)} />
                ) : (
                  <StepIcon className={cn("w-3 h-3", config.color)} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs text-foreground/80">{step.action}</span>
                {step.detail && (
                  <span className="text-[10px] text-muted-foreground ml-1.5 font-mono truncate">
                    — {step.detail}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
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
        <button
          onClick={clearChat}
          className="p-2 text-muted-foreground hover:text-foreground transition-colors"
          title="Clear session"
        >
          <RefreshCcw className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-6 border border-border">
               <Bot className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-2 font-serif">How can I help?</h3>
            <p className="text-muted-foreground mb-8 text-sm">
              I have access to external tools and the database. I can search, scrape, and analyze information.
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
                "rounded-2xl px-5 py-4",
                msg.role === "user"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-card border border-border text-foreground"
              )}>
                {msg.role === "assistant" && msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                  <ThinkingTimeline
                    steps={msg.thinkingSteps}
                    isActive={isStreaming && messages[messages.length - 1]?.id === msg.id}
                  />
                )}

                <div className={cn(
                  "prose max-w-none prose-sm",
                  msg.role === "user"
                    ? "prose-p:text-primary-foreground text-primary-foreground prose-headings:text-primary-foreground"
                    : "prose-headings:text-foreground prose-p:text-foreground prose-a:text-primary"
                )}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          ))
        )}

        {isStreaming && messages.length > 0 && !messages[messages.length - 1]?.content && (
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
           <span className="text-[10px] text-muted-foreground/50 font-mono">Model: claude-sonnet-4</span>
        </div>
      </div>
    </div>
  );
}
