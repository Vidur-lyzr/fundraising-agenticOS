import { ChatInterface } from "@/components/chat-interface";
import { getChatWithPeterUrl } from "@workspace/api-client-react";

export default function PeterConsole() {
  const endpoint = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${getChatWithPeterUrl()}`;

  return (
    <div className="h-full">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white tracking-tight">Peter Console</h1>
        <p className="text-muted-foreground mt-1">Direct access to the outreach and communications agent.</p>
      </div>
      
      <ChatInterface 
        endpointUrl={endpoint}
        agentName="Peter (board.ai)"
        description="Crafts hyper-personalized outreach based on Analyst's research."
        starters={[
          "Draft opening emails for all 90%+ fit investors",
          "Write a follow-up for Sarah at Benchmark",
          "Show me all unanswered emails",
          "Build an investment memo for Lightspeed"
        ]}
      />
    </div>
  );
}
