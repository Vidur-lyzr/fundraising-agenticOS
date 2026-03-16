import { useState, useRef, useEffect, useCallback } from "react";
import { generateId } from "@/lib/utils";

export type ThinkingStep = {
  step: number;
  action: string;
  category: string;
  detail?: string;
  tool?: string;
};

export type ToolUse = {
  name: string;
  input: string;
  result?: string;
};

export type MessageSegment =
  | { type: "text"; content: string }
  | { type: "activity"; steps: ThinkingStep[]; tools: ToolUse[] };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolUse[];
  thinkingSteps?: ThinkingStep[];
  segments?: MessageSegment[];
};

function cloneSegments(segs: MessageSegment[]): MessageSegment[] {
  return segs.map(s =>
    s.type === "text"
      ? { type: "text" as const, content: s.content }
      : { type: "activity" as const, steps: s.steps.map(st => ({ ...st })), tools: s.tools.map(t => ({ ...t })) }
  );
}

export function useSseChat(endpointUrl: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionId = useRef(generateId()).current;

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim()) return;

    setError(null);
    setIsStreaming(true);

    const userMessageId = generateId();
    const assistantMessageId = generateId();

    setMessages((prev) => [
      ...prev,
      { id: userMessageId, role: "user", content: text },
      { id: assistantMessageId, role: "assistant", content: "", tools: [], thinkingSteps: [], segments: [] },
    ]);

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(endpointUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, sessionId }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        let currentContent = "";
        let currentTools: ToolUse[] = [];
        let currentThinking: ThinkingStep[] = [];
        let segments: MessageSegment[] = [];
        let lastSegmentType: "text" | "activity" | null = null;
        let buffer = "";

        const flush = () => {
          const segsCopy = cloneSegments(segments);
          const toolsCopy = currentTools.map(t => ({ ...t }));
          const thinkingCopy = currentThinking.map(s => ({ ...s }));
          const contentCopy = currentContent;
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessageId
                ? { ...msg, content: contentCopy, tools: toolsCopy, thinkingSteps: thinkingCopy, segments: segsCopy }
                : msg
            )
          );
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          let didUpdate = false;

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;

            try {
              const data = JSON.parse(line.substring(6));

              if (data.type === "delta" && data.delta) {
                currentContent += data.delta;
                if (lastSegmentType === "text") {
                  const lastSeg = segments[segments.length - 1];
                  if (lastSeg && lastSeg.type === "text") {
                    lastSeg.content += data.delta;
                  }
                } else {
                  segments.push({ type: "text", content: data.delta });
                  lastSegmentType = "text";
                }
                didUpdate = true;

              } else if (data.type === "thinking") {
                const step: ThinkingStep = {
                  step: data.step,
                  action: data.action,
                  category: data.category,
                  detail: data.detail,
                  tool: data.tool,
                };
                currentThinking.push(step);

                if (lastSegmentType === "activity") {
                  const lastSeg = segments[segments.length - 1];
                  if (lastSeg && lastSeg.type === "activity") {
                    lastSeg.steps.push(step);
                  }
                } else {
                  segments.push({ type: "activity", steps: [step], tools: [] });
                  lastSegmentType = "activity";
                }
                didUpdate = true;

              } else if (data.type === "tool_use") {
                const tool: ToolUse = { name: data.name, input: JSON.stringify(data.input) };
                currentTools.push(tool);

                if (lastSegmentType === "activity") {
                  const lastSeg = segments[segments.length - 1];
                  if (lastSeg && lastSeg.type === "activity") {
                    lastSeg.tools.push(tool);
                  }
                } else {
                  segments.push({ type: "activity", steps: [], tools: [tool] });
                  lastSegmentType = "activity";
                }
                didUpdate = true;

              } else if (data.type === "tool_result") {
                if (currentTools.length > 0) {
                  currentTools[currentTools.length - 1].result = data.result || "Completed";
                }
                if (lastSegmentType === "activity") {
                  const lastSeg = segments[segments.length - 1];
                  if (lastSeg && lastSeg.type === "activity" && lastSeg.tools.length > 0) {
                    lastSeg.tools[lastSeg.tools.length - 1].result = data.result || "Completed";
                  }
                }
                didUpdate = true;

              } else if (data.type === "error") {
                throw new Error(data.message || "Agent encountered an error");
              }
            } catch (e: any) {
              if (e.message && !e.message.includes("JSON")) throw e;
            }
          }

          if (didUpdate) {
            flush();
          }
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        console.error("Chat error:", err);
        setError(err.message || "Failed to communicate with agent.");
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }, [endpointUrl, sessionId]);

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return { messages, sendMessage, isStreaming, error, stopStreaming, clearChat };
}
