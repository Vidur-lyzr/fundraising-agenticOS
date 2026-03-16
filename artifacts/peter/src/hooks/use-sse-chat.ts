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
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const sessionId = useRef(generateId()).current;

  useEffect(() => {
    return () => {
      if (xhrRef.current) {
        xhrRef.current.abort();
      }
    };
  }, []);

  const sendMessage = useCallback((text: string) => {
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

    let currentContent = "";
    let currentTools: ToolUse[] = [];
    let currentThinking: ThinkingStep[] = [];
    let segments: MessageSegment[] = [];
    let lastSegmentType: "text" | "activity" | null = null;
    let processedLength = 0;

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

    const processEvent = (data: any) => {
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
      } else if (data.type === "tool_result") {
        if (currentTools.length > 0) {
          currentTools[currentTools.length - 1].result = data.result || "Completed";
        }
        const lastSeg = segments[segments.length - 1];
        if (lastSeg && lastSeg.type === "activity" && lastSeg.tools.length > 0) {
          lastSeg.tools[lastSeg.tools.length - 1].result = data.result || "Completed";
        }
      } else if (data.type === "error") {
        setError(data.message || "Agent encountered an error");
      }
    };

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.open("POST", endpointUrl, true);
    xhr.setRequestHeader("Content-Type", "application/json");

    xhr.onprogress = () => {
      const newText = xhr.responseText.substring(processedLength);
      processedLength = xhr.responseText.length;

      const lines = newText.split("\n");
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        try {
          const data = JSON.parse(line.substring(6));
          processEvent(data);
        } catch {
        }
      }
      flush();
    };

    xhr.onload = () => {
      const remaining = xhr.responseText.substring(processedLength);
      if (remaining) {
        const lines = remaining.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(line.substring(6));
            processEvent(data);
          } catch {
          }
        }
        flush();
      }
      setIsStreaming(false);
      xhrRef.current = null;
    };

    xhr.onerror = () => {
      setError("Failed to communicate with agent.");
      setIsStreaming(false);
      xhrRef.current = null;
    };

    xhr.onabort = () => {
      setIsStreaming(false);
      xhrRef.current = null;
    };

    xhr.send(JSON.stringify({ message: text, sessionId }));
  }, [endpointUrl, sessionId]);

  const stopStreaming = useCallback(() => {
    if (xhrRef.current) {
      xhrRef.current.abort();
      setIsStreaming(false);
    }
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return { messages, sendMessage, isStreaming, error, stopStreaming, clearChat };
}
