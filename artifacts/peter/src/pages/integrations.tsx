import { useState, useEffect, useCallback } from "react";
import {
  Plug, CheckCircle2, XCircle, AlertTriangle, Loader2, ExternalLink,
  Unplug, RefreshCw, ChevronDown, ChevronRight, Search, Wrench,
  LayoutGrid, List,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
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

interface ComposioTool {
  name: string;
  slug: string;
  description: string;
  toolkitSlug: string;
}

const LOGOS: Record<string, string> = {
  serper: "https://images.icon-icons.com/2631/PNG/512/google_search_new_logo_icon_159150.png",
  firecrawl: "https://www.firecrawl.dev/brand/firecrawl-logo.png",
  instantly: "https://instantly.ai/blog/content/images/2024/05/cleaned_rounded.png",
  anthropic: "https://cdn.worldvectorlogo.com/logos/anthropic-1.svg",
  postgresql: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Postgresql_elephant.svg/960px-Postgresql_elephant.svg.png",
  composio: "https://composio.dev/favicon.ico",
};

const CATEGORY_MAP: Record<string, string> = {
  twitter: "Social Media", linkedin: "Social Media", hackernews: "Social Media",
  reddit: "Social Media", facebook: "Social Media", instagram: "Social Media",
  youtube: "Social Media", discord: "Social Media",
  serpapi: "Research", tavily: "Research", exa: "Research",
  perplexityai: "Research", firecrawl: "Research",
  news_api: "News", hackernews_: "News",
  gmail: "Email", outlook: "Email",
  github: "Dev Tools", slack: "Communication",
  hubspot: "CRM", salesforce: "CRM", apollo: "CRM",
};

const PRIORITY_SLUGS = [
  "twitter", "linkedin", "hackernews", "reddit",
  "exa", "tavily", "perplexityai", "serpapi",
  "firecrawl", "gmail", "news_api",
];

function getCategory(slug: string): string {
  return CATEGORY_MAP[slug] || "Other";
}

export default function IntegrationsPage() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [allToolkits, setAllToolkits] = useState<ComposioToolkit[]>([]);
  const [connections, setConnections] = useState<ComposioConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [toolkitsLoading, setToolkitsLoading] = useState(true);
  const [connectingSlug, setConnectingSlug] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [expandedToolkit, setExpandedToolkit] = useState<string | null>(null);
  const [toolkitTools, setToolkitTools] = useState<Record<string, ComposioTool[]>>({});
  const [toolsLoading, setToolsLoading] = useState<string | null>(null);
  const [toolkitSearch, setToolkitSearch] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("grid");
  const [showAllToolkits, setShowAllToolkits] = useState(false);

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
        setAllToolkits(toolkitData.toolkits || []);
      }
      if (Array.isArray(conns)) {
        setConnections(conns);
      }
      setToolkitsLoading(false);
    });
  }, [baseUrl]);

  useEffect(() => { loadToolkits(); }, [loadToolkits]);

  const loadToolsForToolkit = async (slug: string) => {
    if (toolkitTools[slug]) return;
    setToolsLoading(slug);
    try {
      const resp = await fetch(`${baseUrl}/api/composio/tools/${slug}`);
      const tools = await resp.json();
      setToolkitTools(prev => ({ ...prev, [slug]: Array.isArray(tools) ? tools : [] }));
    } catch {
      setToolkitTools(prev => ({ ...prev, [slug]: [] }));
    } finally {
      setToolsLoading(null);
    }
  };

  const toggleToolkit = (slug: string) => {
    if (expandedToolkit === slug) {
      setExpandedToolkit(null);
    } else {
      setExpandedToolkit(slug);
      loadToolsForToolkit(slug);
    }
  };

  const [connectError, setConnectError] = useState<{ slug: string; message: string } | null>(null);

  const handleConnect = async (slug: string) => {
    setConnectingSlug(slug);
    setConnectError(null);
    try {
      const resp = await fetch(`${baseUrl}/api/composio/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolkit: slug, redirectUrl: window.location.href }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        const isNoManagedAuth = data.error?.includes("Default auth config not found") ||
          data.error?.includes("managed credentials") ||
          data.code === "NO_MANAGED_AUTH";
        setConnectError({
          slug,
          message: isNoManagedAuth
            ? `${slug} requires custom OAuth credentials (client_id & client_secret). Composio does not provide managed auth for this toolkit.`
            : data.error || "Connection failed",
        });
        return;
      }
      if (data.redirectUrl) {
        window.open(data.redirectUrl, "_blank", "width=600,height=700");
        setTimeout(() => loadToolkits(), 5000);
      } else {
        loadToolkits();
      }
    } catch {
      setConnectError({ slug, message: "Network error — could not reach server." });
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
  const connectedCount = integrations.filter(i => i.connected).length;

  const priorityToolkits = allToolkits.filter(tk => PRIORITY_SLUGS.includes(tk.slug));
  const otherToolkits = allToolkits.filter(tk => !PRIORITY_SLUGS.includes(tk.slug));

  const filteredOther = toolkitSearch
    ? otherToolkits.filter(tk =>
        tk.name.toLowerCase().includes(toolkitSearch.toLowerCase()) ||
        tk.slug.toLowerCase().includes(toolkitSearch.toLowerCase()) ||
        tk.description.toLowerCase().includes(toolkitSearch.toLowerCase())
      )
    : otherToolkits;

  const sortedPriority = [...priorityToolkits].sort((a, b) => {
    const aConn = connectedSlugs.has(a.slug) ? 0 : 1;
    const bConn = connectedSlugs.has(b.slug) ? 0 : 1;
    if (aConn !== bConn) return aConn - bConn;
    return PRIORITY_SLUGS.indexOf(a.slug) - PRIORITY_SLUGS.indexOf(b.slug);
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground font-serif tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground mt-1">Core services and Composio toolkits powering Agent Peter — all through gitclaw.</p>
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
                  {connectedCount} of {integrations.length} core services connected
                  {connections.length > 0 && ` · ${connections.length} Composio toolkit${connections.length !== 1 ? "s" : ""} authenticated`}
                </span>
                <p className="text-xs text-muted-foreground">Core services via API keys · Composio toolkits via OAuth through gitclaw's ComposioAdapter.</p>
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
                          <span className="text-[10px] text-muted-foreground/40 font-mono">{integration.envKey}</span>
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
                    Managed through gitclaw's ComposioAdapter — connect to authenticate, then tools are injected into agent queries automatically.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex bg-secondary/50 rounded-lg p-0.5 border border-border/40">
                    <button
                      onClick={() => setViewMode("list")}
                      className={cn(
                        "p-1.5 rounded-md transition-all",
                        viewMode === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground"
                      )}
                      title="List view"
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setViewMode("grid")}
                      className={cn(
                        "p-1.5 rounded-md transition-all",
                        viewMode === "grid" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground/50 hover:text-muted-foreground"
                      )}
                      title="Grid view"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    onClick={loadToolkits}
                    className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className={cn("w-3 h-3", toolkitsLoading && "animate-spin")} />
                    Refresh
                  </button>
                </div>
              </div>

              {toolkitsLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground mb-2 font-medium">Recommended for Fundraising Intelligence</p>
                  {viewMode === "list" ? (
                    <div className="space-y-2 mb-6">
                      {sortedPriority.map((tk, i) => (
                        <ToolkitCard
                          key={tk.slug}
                          toolkit={tk}
                          index={i}
                          isConnected={connectedSlugs.has(tk.slug)}
                          connection={connections.find(c => c.toolkitSlug === tk.slug)}
                          isExpanded={expandedToolkit === tk.slug}
                          tools={toolkitTools[tk.slug]}
                          toolsLoading={toolsLoading === tk.slug}
                          connectingSlug={connectingSlug}
                          disconnectingId={disconnectingId}
                          onToggle={() => toggleToolkit(tk.slug)}
                          onConnect={() => handleConnect(tk.slug)}
                          onDisconnect={(id) => handleDisconnect(id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
                      {sortedPriority.map((tk, i) => (
                        <ToolkitGridCard
                          key={tk.slug}
                          toolkit={tk}
                          index={i}
                          isConnected={connectedSlugs.has(tk.slug)}
                          connection={connections.find(c => c.toolkitSlug === tk.slug)}
                          connectingSlug={connectingSlug}
                          disconnectingId={disconnectingId}
                          onConnect={() => handleConnect(tk.slug)}
                          onDisconnect={(id) => handleDisconnect(id)}
                        />
                      ))}
                    </div>
                  )}

                  {connectError && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="glass rounded-xl p-3 border-red-200/50 bg-red-50/30 mb-4"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-red-700">{connectError.message}</p>
                          <button
                            onClick={() => setConnectError(null)}
                            className="text-[10px] text-red-400 hover:text-red-600 mt-1 transition-colors"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {!showAllToolkits ? (
                    <button
                      onClick={() => setShowAllToolkits(true)}
                      className="w-full text-xs text-muted-foreground hover:text-foreground py-3 rounded-xl border border-border/40 hover:border-primary/20 bg-secondary/20 transition-colors flex items-center justify-center gap-2"
                    >
                      <Search className="w-3 h-3" />
                      Browse All Toolkits ({otherToolkits.length} available)
                      <ChevronDown className="w-3 h-3" />
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 mb-2">
                        <p className="text-xs text-muted-foreground font-medium">
                          All Toolkits ({otherToolkits.length} available)
                        </p>
                        <div className="flex-1 max-w-xs relative">
                          <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground/50" />
                          <input
                            type="text"
                            placeholder="Search toolkits..."
                            value={toolkitSearch}
                            onChange={e => setToolkitSearch(e.target.value)}
                            className="w-full text-xs pl-7 pr-3 py-1.5 rounded-lg bg-secondary/50 border border-border/50 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/30"
                          />
                        </div>
                        <button
                          onClick={() => { setShowAllToolkits(false); setToolkitSearch(""); }}
                          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          Collapse
                        </button>
                      </div>
                      <ToolkitList
                        toolkits={filteredOther}
                        connectedSlugs={connectedSlugs}
                        connections={connections}
                        expandedToolkit={expandedToolkit}
                        toolkitTools={toolkitTools}
                        toolsLoading={toolsLoading}
                        connectingSlug={connectingSlug}
                        disconnectingId={disconnectingId}
                        onToggle={toggleToolkit}
                        onConnect={handleConnect}
                        onDisconnect={handleDisconnect}
                        viewMode={viewMode}
                      />
                    </>
                  )}
                </>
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
                    Add COMPOSIO_API_KEY to environment secrets to enable social media and content intelligence toolkits
                    (Twitter, LinkedIn, HackerNews, Reddit, and 900+ more via gitclaw's ComposioAdapter).
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="glass rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-2">How Integrations Work</h3>
            <div className="text-xs text-muted-foreground space-y-2 leading-relaxed">
              <p>
                <strong>Core services</strong> connect via API keys in environment secrets. gitclaw's tool-loader
                executes the corresponding script for each tool call.
              </p>
              <p>
                <strong>Composio toolkits</strong> are managed through gitclaw's built-in <code className="font-mono bg-secondary px-1 rounded">ComposioAdapter</code>.
                When you authenticate a toolkit, gitclaw's adapter converts its tools into <code className="font-mono bg-secondary px-1 rounded">GCToolDefinition[]</code> and
                injects them into agent queries automatically. Tools are selected dynamically based on query context via semantic search.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ToolkitList({
  toolkits, connectedSlugs, connections, expandedToolkit, toolkitTools,
  toolsLoading, connectingSlug, disconnectingId, onToggle, onConnect, onDisconnect, viewMode,
}: {
  toolkits: ComposioToolkit[];
  connectedSlugs: Set<string>;
  connections: ComposioConnection[];
  expandedToolkit: string | null;
  toolkitTools: Record<string, ComposioTool[]>;
  toolsLoading: string | null;
  connectingSlug: string | null;
  disconnectingId: string | null;
  onToggle: (slug: string) => void;
  onConnect: (slug: string) => void;
  onDisconnect: (id: string) => void;
  viewMode: "list" | "grid";
}) {
  const [visibleCount, setVisibleCount] = useState(20);

  const visible = toolkits.slice(0, visibleCount);
  const hasMore = toolkits.length > visibleCount;

  return (
    <div>
      {viewMode === "list" ? (
        <div className="space-y-2">
          {visible.map((tk, i) => (
            <ToolkitCard
              key={tk.slug}
              toolkit={tk}
              index={i}
              isConnected={connectedSlugs.has(tk.slug)}
              connection={connections.find(c => c.toolkitSlug === tk.slug)}
              isExpanded={expandedToolkit === tk.slug}
              tools={toolkitTools[tk.slug]}
              toolsLoading={toolsLoading === tk.slug}
              connectingSlug={connectingSlug}
              disconnectingId={disconnectingId}
              onToggle={() => onToggle(tk.slug)}
              onConnect={() => onConnect(tk.slug)}
              onDisconnect={(id) => onDisconnect(id)}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {visible.map((tk, i) => (
            <ToolkitGridCard
              key={tk.slug}
              toolkit={tk}
              index={i}
              isConnected={connectedSlugs.has(tk.slug)}
              connection={connections.find(c => c.toolkitSlug === tk.slug)}
              connectingSlug={connectingSlug}
              disconnectingId={disconnectingId}
              onConnect={() => onConnect(tk.slug)}
              onDisconnect={(id) => onDisconnect(id)}
            />
          ))}
        </div>
      )}
      {hasMore && (
        <button
          onClick={() => setVisibleCount(prev => prev + 30)}
          className="w-full text-xs text-muted-foreground hover:text-foreground py-2.5 mt-3 rounded-xl border border-border/40 hover:border-primary/20 bg-secondary/20 transition-colors"
        >
          Show more ({toolkits.length - visibleCount} remaining)
        </button>
      )}
    </div>
  );
}

function ToolkitGridCard({
  toolkit, index, isConnected, connection,
  connectingSlug, disconnectingId, onConnect, onDisconnect,
}: {
  toolkit: ComposioToolkit;
  index: number;
  isConnected: boolean;
  connection?: ComposioConnection;
  connectingSlug: string | null;
  disconnectingId: string | null;
  onConnect: () => void;
  onDisconnect: (id: string) => void;
}) {
  const category = getCategory(toolkit.slug);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.02 }}
      className={cn(
        "glass rounded-xl p-4 flex flex-col gap-3 transition-all hover:shadow-md",
        isConnected && "border-success/20",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 bg-white border border-border/60 overflow-hidden p-1.5">
          {toolkit.logo ? (
            <img
              src={toolkit.logo}
              alt={toolkit.name}
              className="w-full h-full object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <Plug className="w-5 h-5 text-muted-foreground" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-foreground truncate">{toolkit.name}</h3>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/50">
              {category}
            </span>
            {isConnected && (
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full border text-success bg-success/10 border-success/20">
                Connected
              </span>
            )}
            {toolkit.noAuth && !isConnected && (
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full border text-blue-600 bg-blue-50 border-blue-200">
                No Auth
              </span>
            )}
          </div>
        </div>
      </div>

      <p className="text-[10px] text-muted-foreground leading-relaxed line-clamp-2 flex-1">
        {toolkit.description}
      </p>

      <div>
        {isConnected ? (
          <button
            onClick={() => connection && onDisconnect(connection.id)}
            disabled={disconnectingId === connection?.id}
            className="w-full text-[11px] px-2.5 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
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
            onClick={onConnect}
            disabled={connectingSlug === toolkit.slug}
            className="w-full text-[11px] px-2.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
          >
            {connectingSlug === toolkit.slug ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <ExternalLink className="w-3 h-3" />
            )}
            {toolkit.noAuth ? "Enable" : "Authenticate"}
          </button>
        )}
      </div>
    </motion.div>
  );
}

function ToolkitCard({
  toolkit, index, isConnected, connection, isExpanded, tools, toolsLoading,
  connectingSlug, disconnectingId, onToggle, onConnect, onDisconnect,
}: {
  toolkit: ComposioToolkit;
  index: number;
  isConnected: boolean;
  connection?: ComposioConnection;
  isExpanded: boolean;
  tools?: ComposioTool[];
  toolsLoading: boolean;
  connectingSlug: string | null;
  disconnectingId: string | null;
  onToggle: () => void;
  onConnect: () => void;
  onDisconnect: (id: string) => void;
}) {
  const category = getCategory(toolkit.slug);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03 }}
      className={cn(
        "glass rounded-xl transition-all overflow-hidden",
        isConnected && "border-success/20",
      )}
    >
      <div className="p-4 flex items-center gap-3">
        <button onClick={onToggle} className="shrink-0 text-muted-foreground/50 hover:text-foreground transition-colors">
          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white border border-border/60 overflow-hidden p-1">
          {toolkit.logo ? (
            <img
              src={toolkit.logo}
              alt={toolkit.name}
              className="w-full h-full object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          ) : (
            <Plug className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground truncate">{toolkit.name}</h3>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-secondary text-muted-foreground border border-border/50 shrink-0">
              {category}
            </span>
            {isConnected && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border text-success bg-success/10 border-success/20 shrink-0">
                Authenticated
              </span>
            )}
            {toolkit.noAuth && !isConnected && (
              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full border text-blue-600 bg-blue-50 border-blue-200 shrink-0">
                No Auth
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground truncate mt-0.5">{toolkit.description}</p>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {isConnected ? (
            <button
              onClick={() => connection && onDisconnect(connection.id)}
              disabled={disconnectingId === connection?.id}
              className="text-[11px] px-2.5 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors flex items-center gap-1 disabled:opacity-50"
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
              onClick={onConnect}
              disabled={connectingSlug === toolkit.slug}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              {connectingSlug === toolkit.slug ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <ExternalLink className="w-3 h-3" />
              )}
              {toolkit.noAuth ? "Enable" : "Authenticate"}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-0 border-t border-border/30">
              <div className="flex items-center gap-2 mt-3 mb-2">
                <Wrench className="w-3 h-3 text-muted-foreground/50" />
                <span className="text-[11px] font-medium text-muted-foreground">Available Tools</span>
                {toolkit.authSchemes?.length > 0 && (
                  <span className="text-[10px] text-muted-foreground/40 ml-auto">
                    Auth: {toolkit.authSchemes.join(", ")}
                  </span>
                )}
              </div>
              {toolsLoading ? (
                <div className="flex items-center gap-2 py-3">
                  <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
                  <span className="text-[11px] text-muted-foreground">Loading tools...</span>
                </div>
              ) : tools && tools.length > 0 ? (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {tools.map(tool => (
                    <div key={tool.slug} className="flex items-start gap-2 px-2 py-1.5 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors">
                      <code className="text-[10px] font-mono text-primary/70 shrink-0 mt-0.5 bg-primary/5 px-1.5 py-0.5 rounded">
                        {tool.slug}
                      </code>
                      <span className="text-[10px] text-muted-foreground leading-relaxed">
                        {tool.description.length > 120 ? tool.description.substring(0, 120) + "…" : tool.description}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground/50 py-2">No tools found for this toolkit.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
