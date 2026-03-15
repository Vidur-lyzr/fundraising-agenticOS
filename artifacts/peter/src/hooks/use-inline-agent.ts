import { useState, useRef, useCallback } from "react";
import type { ThinkingStep, ToolUse } from "./use-sse-chat";

export type InlineAgentState = {
  isRunning: boolean;
  steps: ThinkingStep[];
  tools: ToolUse[];
  finalContent: string;
  error: string | null;
};

export function useInlineAgent() {
  const [state, setState] = useState<InlineAgentState>({
    isRunning: false,
    steps: [],
    tools: [],
    finalContent: "",
    error: null,
  });
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (
    agent: "analyst" | "peter",
    message: string,
    onComplete?: (content: string) => void,
  ) => {
    if (state.isRunning) return;

    abortRef.current = new AbortController();
    setState({ isRunning: true, steps: [], tools: [], finalContent: "", error: null });

    const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
    const url = `${baseUrl}/api/agent/${agent}/chat`;

    let content = "";
    let steps: ThinkingStep[] = [];
    let tools: ToolUse[] = [];

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
        signal: abortRef.current.signal,
      });

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(line.substring(6));

              if (data.type === "delta" && data.delta) {
                content += data.delta;
              } else if (data.type === "thinking") {
                steps = [...steps, {
                  step: data.step,
                  action: data.action,
                  category: data.category,
                  detail: data.detail,
                  tool: data.tool,
                }];
              } else if (data.type === "tool_use") {
                tools = [...tools, { name: data.name, input: JSON.stringify(data.input) }];
              } else if (data.type === "tool_result") {
                if (tools.length > 0) {
                  tools = [...tools];
                  tools[tools.length - 1] = { ...tools[tools.length - 1], result: data.result || "Completed" };
                }
              } else if (data.type === "error") {
                throw new Error(data.message || "Agent error");
              }

              setState({ isRunning: true, steps: [...steps], tools: [...tools], finalContent: content, error: null });
            } catch (e: any) {
              if (e.message && e.message !== "Agent error" && !e.message.startsWith("Unexpected")) {
                throw e;
              }
            }
          }
        }
      }

      setState({ isRunning: false, steps: [...steps], tools: [...tools], finalContent: content, error: null });
      onComplete?.(content);
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setState(prev => ({ ...prev, isRunning: false, error: err.message || "Failed" }));
      }
    } finally {
      abortRef.current = null;
    }
  }, [state.isRunning]);

  const stop = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      setState(prev => ({ ...prev, isRunning: false }));
    }
  }, []);

  const reset = useCallback(() => {
    setState({ isRunning: false, steps: [], tools: [], finalContent: "", error: null });
  }, []);

  return { ...state, run, stop, reset };
}
