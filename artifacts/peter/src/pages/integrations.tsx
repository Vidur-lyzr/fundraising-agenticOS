import { useState, useEffect } from "react";
import { Plug, CheckCircle2, XCircle, AlertTriangle, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Integration {
  id: string;
  name: string;
  description: string;
  category: string;
  envKey: string;
  usedBy: string[];
  tool: string;
  connected: boolean;
}

const LOGOS: Record<string, string> = {
  serper: "https://images.icon-icons.com/2631/PNG/512/google_search_new_logo_icon_159150.png",
  firecrawl: "https://www.firecrawl.dev/brand/firecrawl-logo.png",
  instantly: "https://instantly.ai/blog/content/images/2024/05/cleaned_rounded.png",
  anthropic: "https://cdn.worldvectorlogo.com/logos/anthropic-1.svg",
  postgresql: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Postgresql_elephant.svg/960px-Postgresql_elephant.svg.png",
};

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");
    fetch(`${baseUrl}/api/integrations`)
      .then(r => r.json())
      .then(data => { setIntegrations(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const connected = integrations.filter(i => i.connected);
  const disconnected = integrations.filter(i => !i.connected);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground font-serif tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">External services powering Agent Peter's tools.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          <div className="glass rounded-xl p-4 border-primary/10">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                <Plug className="w-4 h-4 text-success" />
              </div>
              <div>
                <span className="text-sm font-semibold text-foreground">{connected.length} of {integrations.length} connected</span>
                <p className="text-xs text-muted-foreground">Services are connected via API keys in environment secrets.</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {integrations.map((integration, i) => {
              const logo = LOGOS[integration.id];

              return (
                <motion.div
                  key={integration.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="glass rounded-xl p-5 hover:border-primary/15 transition-all"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white border border-border/60 overflow-hidden p-1.5">
                      {logo ? (
                        <img src={logo} alt={integration.name} className="w-full h-full object-contain" />
                      ) : (
                        <Plug className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="text-sm font-semibold text-foreground">{integration.name}</h3>
                        <span className={cn(
                          "text-[10px] font-medium px-2 py-0.5 rounded-full border",
                          integration.connected
                            ? "text-success bg-success/10 border-success/20"
                            : "text-muted-foreground bg-secondary border-border"
                        )}>
                          {integration.connected ? "Connected" : "Not Connected"}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">{integration.description}</p>
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-[10px] text-muted-foreground/60">
                          Tool: <code className="font-mono bg-secondary px-1 py-0.5 rounded">{integration.tool}</code>
                        </span>
                        <span className="text-[10px] text-muted-foreground/60">
                          Used by: {integration.usedBy.map(a => (
                            <span key={a} className="font-medium text-foreground/60 capitalize">{a}</span>
                          )).reduce((prev: any, curr: any, i: number) => i === 0 ? [curr] : [...prev, ", ", curr], [])}
                        </span>
                        <span className="text-[10px] text-muted-foreground/40 font-mono">
                          {integration.envKey}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 mt-1">
                      {integration.connected ? (
                        <CheckCircle2 className="w-5 h-5 text-success" />
                      ) : (
                        <XCircle className="w-5 h-5 text-muted-foreground/40" />
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {disconnected.length > 0 && (
            <div className="glass rounded-xl p-4 border-amber-200/50 bg-amber-50/30">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-foreground mb-1">Missing Integrations</h4>
                  <p className="text-xs text-muted-foreground">
                    {disconnected.map(d => d.name).join(", ")} {disconnected.length === 1 ? "is" : "are"} not connected.
                    Add the required API key{disconnected.length > 1 ? "s" : ""} to your environment secrets to enable {disconnected.length === 1 ? "this integration" : "these integrations"}.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-2">How Integrations Work</h3>
            <div className="text-xs text-muted-foreground space-y-2 leading-relaxed">
              <p>
                Each integration connects to an external API via an API key stored in environment secrets.
                When an agent uses a tool (e.g., <code className="font-mono bg-secondary px-1 rounded">search-google</code>),
                gitclaw's tool-loader executes the corresponding script which calls the API.
              </p>
              <p>
                To add a new integration, set the API key as an environment secret. The tool scripts
                will automatically detect and use it on the next agent interaction.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
