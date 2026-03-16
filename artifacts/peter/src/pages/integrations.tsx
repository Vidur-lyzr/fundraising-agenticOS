import { useState, useEffect, useCallback } from "react";
import { Plug, CheckCircle2, XCircle, AlertTriangle, Loader2, ExternalLink, Unplug, RefreshCw } from "lucide-react";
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

interface ComposioToolkit {
  slug: string;
  name: string;
  description: string;
  logo: string;
  authSchemes: string[];
  noAuth: boolean;
  connected: boolean;
}

interface ComposioConnection {
  id: string;
  toolkitSlug: string;
  status: string;
  createdAt: string;
}

const LOGOS: Record<string, string> = {
  serper: "https://images.icon-icons.com/2631/PNG/512/google_search_new_logo_icon_159150.png",
  firecrawl: "https://www.firecrawl.dev/brand/firecrawl-logo.png",
  instantly: "https://instantly.ai/blog/content/images/2024/05/cleaned_rounded.png",
  anthropic: "https://cdn.worldvectorlogo.com/logos/anthropic-1.svg",
  postgresql: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Postgresql_elephant.svg/960px-Postgresql_elephant.svg.png",
  composio: "https://composio.dev/favicon.ico",
};

const TOOLKIT_DESCRIPTIONS: Record<string, string> = {
  twitter: "Search tweets, get user timelines, full archive search for partner intelligence",
  linkedin: "Partner profiles, company info, professional activity tracking",
  hackernews: "Search posts, frontpage monitoring for AI/VC discussions",
  reddit: "Search subreddits for firm discussions and AI agent topics",
  serpapi: "Google search with structured results, news, images, and trends",
  tavily: "AI-optimized web search with content extraction",
  exa: "Neural search engine for finding similar content and companies",
  firecrawl: "Web scraping, crawling, and structured data extraction",
  perplexityai: "AI-powered search with cited, synthesized answers",
  news_api: "Real-time news articles and headlines monitoring",
  gmail: "Email sending and monitoring through Gmail",
};

const TOOLKIT_CATEGORIES: Record<string, string> = {
  twitter: "Social Media",
  linkedin: "Social Media",
  hackernews: "Social Media",
  reddit: "Social Media",
  serpapi: "Research",
  tavily: "Research",
  exa: "Research",
  firecrawl: "Research",
  perplexityai: "Research",
  news_api: "News",
  gmail: "Email",
};

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [featuredToolkits, setFeaturedToolkits] = useState<ComposioToolkit[]>([]);
  const [connections, setConnections] = useState<ComposioConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [toolkitsLoading, setToolkitsLoading] = useState(true);
  const [connectingSlug, setConnectingSlug] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);

  const baseUrl = import.meta.env.BASE_URL.replace(/\/$/, "");

  useEffect(() => {
    fetch(`${baseUrl}/api/integrations`)
      .then(r => r.json())
      .then(data => { setIntegrations(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [baseUrl]);

  const loadToolkits = useCallback(() => {
    setToolkitsLoading(true);
    Promise.all([
      fetch(`${baseUrl}/api/composio/toolkits`).then(r => r.json()).catch(() => null),
      fetch(`${baseUrl}/api/composio/connections`).then(r => r.json()).catch(() => []),
    ]).then(([toolkitData, conns]) => {
      if (toolkitData && !toolkitData.error) {
        setFeaturedToolkits(toolkitData.featured || []);
      }
      if (Array.isArray(conns)) {
        setConnections(conns);
      }
      setToolkitsLoading(false);
    });
  }, [baseUrl]);

  useEffect(() => { loadToolkits(); }, [loadToolkits]);

  const handleConnect = async (slug: string) => {
    setConnectingSlug(slug);
    try {
      const resp = await fetch(`${baseUrl}/api/composio/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolkit: slug, redirectUrl: window.location.href }),
      });
      const data = await resp.json();
      if (data.redirectUrl) {
        window.open(data.redirectUrl, "_blank", "width=600,height=700");
        setTimeout(() => loadToolkits(), 5000);
      } else {
        loadToolkits();
      }
    } catch {
    } finally {
      setConnectingSlug(null);
    }
  };

  const handleDisconnect = async (connectionId: string) => {
    setDisconnectingId(connectionId);
    try {
      await fetch(`${baseUrl}/api/composio/connections/${connectionId}`, { method: "DELETE" });
      loadToolkits();
    } catch {
    } finally {
      setDisconnectingId(null);
    }
  };

  const composioConnected = !!integrations.find(i => i.id === "composio" && i.connected);
  const connectedSlugs = new Set(connections.map(c => c.toolkitSlug));

  const connected = integrations.filter(i => i.connected);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground font-serif tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">External services and Composio toolkits powering Agent Peter.</p>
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
                <span className="text-sm font-semibold text-foreground">
                  {connected.length} of {integrations.length} core services connected
                  {connections.length > 0 && ` · ${connections.length} Composio toolkit${connections.length !== 1 ? "s" : ""} linked`}
                </span>
                <p className="text-xs text-muted-foreground">Core services via API keys · Composio toolkits via OAuth through gitclaw.</p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-foreground font-serif mb-3">Core Services</h2>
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
          </div>

          {composioConnected && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-lg font-semibold text-foreground font-serif">Composio Toolkits</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Social media, research & content intelligence — connected through gitclaw's Composio integration.
                  </p>
                </div>
                <button
                  onClick={loadToolkits}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                >
                  <RefreshCw className={cn("w-3 h-3", toolkitsLoading && "animate-spin")} />
                  Refresh
                </button>
              </div>

              {toolkitsLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-3">
                  {featuredToolkits.map((tk, i) => {
                    const isConnected = connectedSlugs.has(tk.slug);
                    const connection = connections.find(c => c.toolkitSlug === tk.slug);
                    const category = TOOLKIT_CATEGORIES[tk.slug] || "Tool";
                    const desc = TOOLKIT_DESCRIPTIONS[tk.slug] || tk.description;

                    return (
                      <motion.div
                        key={tk.slug}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04 }}
                        className={cn(
                          "glass rounded-xl p-5 transition-all",
                          isConnected ? "border-success/20" : "hover:border-primary/15"
                        )}
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white border border-border/60 overflow-hidden p-1.5">
                            {tk.logo ? (
                              <img
                                src={tk.logo}
                                alt={tk.name}
                                className="w-full h-full object-contain"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                              />
                            ) : (
                              <Plug className="w-5 h-5 text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <h3 className="text-sm font-semibold text-foreground">{tk.name}</h3>
                              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/50">
                                {category}
                              </span>
                              {isConnected && (
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border text-success bg-success/10 border-success/20">
                                  Connected
                                </span>
                              )}
                              {tk.noAuth && !isConnected && (
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border text-blue-600 bg-blue-50 border-blue-200">
                                  No Auth Required
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mb-2">{desc}</p>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-muted-foreground/50 font-mono">
                                composio_{tk.slug}_*
                              </span>
                              {tk.authSchemes?.length > 0 && (
                                <span className="text-[10px] text-muted-foreground/40">
                                  Auth: {tk.authSchemes.join(", ")}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center gap-2">
                            {isConnected ? (
                              <button
                                onClick={() => connection && handleDisconnect(connection.id)}
                                disabled={disconnectingId === connection?.id}
                                className="text-xs px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {disconnectingId === connection?.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Unplug className="w-3 h-3" />
                                )}
                                Disconnect
                              </button>
                            ) : (
                              <button
                                onClick={() => handleConnect(tk.slug)}
                                disabled={connectingSlug === tk.slug}
                                className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                              >
                                {connectingSlug === tk.slug ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <ExternalLink className="w-3 h-3" />
                                )}
                                Connect
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!composioConnected && (
            <div className="glass rounded-xl p-4 border-amber-200/50 bg-amber-50/30">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-semibold text-foreground mb-1">Composio Not Connected</h4>
                  <p className="text-xs text-muted-foreground">
                    Add your COMPOSIO_API_KEY to environment secrets to enable social media and content intelligence toolkits
                    (Twitter, LinkedIn, HackerNews, Reddit, and more).
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-2">How Integrations Work</h3>
            <div className="text-xs text-muted-foreground space-y-2 leading-relaxed">
              <p>
                <strong>Core services</strong> connect via API keys in environment secrets. When an agent uses a tool
                (e.g., <code className="font-mono bg-secondary px-1 rounded">search-google</code>),
                gitclaw's tool-loader executes the corresponding script which calls the API.
              </p>
              <p>
                <strong>Composio toolkits</strong> connect via OAuth through gitclaw's built-in Composio integration.
                Connected toolkits automatically inject their tools into agent queries — tools are prefixed with
                <code className="font-mono bg-secondary px-1 rounded">composio_</code> and selected dynamically based on
                the query context.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
