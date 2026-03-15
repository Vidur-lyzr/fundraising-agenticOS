import { ChatInterface } from "@/components/chat-interface";
import { getChatWithAnalystUrl } from "@workspace/api-client-react";

export default function AnalystConsole() {
  // Using the base URL to construct the absolute path for native fetch in the custom hook
  const endpoint = `${import.meta.env.BASE_URL.replace(/\/$/, "")}${getChatWithAnalystUrl()}`;

  return (
    <div className="h-full">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-white tracking-tight">Analyst Console</h1>
        <p className="text-muted-foreground mt-1">Direct access to the VC research agent.</p>
      </div>
      
      <ChatInterface 
        endpointUrl={endpoint}
        agentName="Analyst Agent"
        description="Expert in VC research, thesis analysis, and fit scoring."
        starters={[
          "Research Sequoia Capital",
          "Find the best partner at a16z for Lyzr",
          "Score all tier-1 firms in the DB",
          "What firms have we not researched yet?"
        ]}
      />
    </div>
  );
}
