import { useState, useRef, useEffect } from "react";
import { generateId } from "@/lib/utils";

export type ToolUse = {
  name: string;
  input: string;
  result?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolUse[];
};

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

  const sendMessage = async (text: string) => {
    if (!text.trim()) return;

    setError(null);
    setIsStreaming(true);

    const userMessageId = generateId();
    const assistantMessageId = generateId();

    setMessages((prev) => [
      ...prev,
      { id: userMessageId, role: "user", content: text },
      { id: assistantMessageId, role: "assistant", content: "", tools: [] },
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

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n").filter((line) => line.trim() !== "");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const data = JSON.parse(line.substring(6));
                
                if (data.type === "delta" && data.delta) {
                  currentContent += data.delta;
                } else if (data.type === "tool_use") {
                  currentTools = [...currentTools, { name: data.name, input: JSON.stringify(data.input) }];
                } else if (data.type === "tool_result") {
                   if (currentTools.length > 0) {
                     currentTools[currentTools.length - 1].result = "Completed";
                   }
                } else if (data.type === "error") {
                  throw new Error(data.message || "Agent encountered an error");
                }

                setMessages((prev) =>
                  prev.map((msg) =>
                    msg.id === assistantMessageId
                      ? { ...msg, content: currentContent, tools: [...currentTools] }
                      : msg
                  )
                );
              } catch (e) {
                // Ignore partial JSON parse errors within a chunk stream
              }
            }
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
  };

  const stopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setError(null);
  };

  return { messages, sendMessage, isStreaming, error, stopStreaming, clearChat };
}
