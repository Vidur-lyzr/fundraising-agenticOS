import { useState } from "react";
import { ChatInterface } from "@/components/chat-interface";
import { getChatWithAnalystUrl, getChatWithPeterUrl } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const AGENTS = {
  analyst: {
    name: "Analyst Agent",
    description: "Expert in VC research, thesis analysis, and fit scoring.",
    starters: [
      "Research Sequoia Capital",
      "Find the best partner at a16z for Lyzr",
      "Score all tier-1 firms in the DB",
      "What firms have we not researched yet?"
    ],
    getUrl: getChatWithAnalystUrl,
  },
  peter: {
    name: "Peter (lyzr.ai)",
    description: "Crafts hyper-personalized outreach based on Analyst's research.",
    starters: [
      "Draft opening emails for all 90%+ fit investors",
      "Write a follow-up for Sarah at Benchmark",
      "Show me all unanswered emails",
      "Build an investment memo for Lightspeed"
    ],
    getUrl: getChatWithPeterUrl,
  },
};

type AgentKey = keyof typeof AGENTS;

export default function AgentConsole() {
  const [activeAgent, setActiveAgent] = useState<AgentKey>("analyst");
  const agent = AGENTS[activeAgent];
  const endpoint = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${agent.getUrl()}`;

  return (
    <div className="h-full">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Agent Console</h1>
          <p className="text-muted-foreground mt-1">Talk to your AI agents directly.</p>
        </div>

        <div className="flex items-center bg-secondary rounded-lg border border-border p-1">
          {(Object.keys(AGENTS) as AgentKey[]).map((key) => (
            <button
              key={key}
              onClick={() => setActiveAgent(key)}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-all",
                activeAgent === key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {key === "analyst" ? "Analyst" : "Peter"}
            </button>
          ))}
        </div>
      </div>

      <ChatInterface
        key={activeAgent}
        endpointUrl={endpoint}
        agentName={agent.name}
        description={agent.description}
        starters={agent.starters}
      />
    </div>
  );
}
