import React, { useState, useCallback } from "react";
import { useListInvestors } from "@workspace/api-client-react";
import { Search, ChevronDown, ChevronUp, ExternalLink, Mail, Zap, Globe, Database, Sparkles, Brain, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

interface InvestorStats {
  total: number;
  enrichment: { complete: number; partial: number; pending: number };
  avgFitScore: number;
  highFitCount: number;
  withGeography: number;
  byGeography: { geography: string; count: number }[];
  byStage: { stage: string; count: number }[];
  byTier: { tier: number; count: number }[];
}

interface NLSearchResult {
  query: string;
  description: string;
  filters: string;
  results: any[];
  count: number;
}

export default function Investors() {
  const { data: investors, isLoading, refetch } = useListInvestors();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [nlQuery, setNlQuery] = useState("");
  const [nlResults, setNlResults] = useState<NLSearchResult | null>(null);
  const [nlLoading, setNlLoading] = useState(false);
  const [stats, setStats] = useState<InvestorStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [activeFilters, setActiveFilters] = useState<{ geography?: string; stage?: string; tier?: string }>({});

  React.useEffect(() => {
    fetch(`${API_BASE}/investors/stats/summary`)
      .then(r => r.json())
      .then(setStats)
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, []);

  const handleNLSearch = useCallback(async () => {
    if (!nlQuery.trim()) return;
    setNlLoading(true);
    setNlResults(null);
    try {
      const res = await fetch(`${API_BASE}/investors/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: nlQuery }),
      });
      const data = await res.json();
      if (res.ok) {
        setNlResults(data);
      }
    } catch {}
    setNlLoading(false);
  }, [nlQuery]);

  const displayInvestors = nlResults ? nlResults.results : (investors || []);

  const filteredInvestors = displayInvestors.filter((inv: any) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      const matchesName = (inv.firmName || inv.firm_name || "").toLowerCase().includes(term) ||
        (inv.partnerName || inv.partner_name || "").toLowerCase().includes(term);
      if (!matchesName) return false;
    }
    return true;
  });

  const getField = (inv: any, camel: string, snake: string) => inv[camel] ?? inv[snake];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Investor Database</h1>
          <p className="text-muted-foreground mt-1">Global VC intelligence — research, enrich, and track.</p>
        </div>
      </div>

      {!statsLoading && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          <StatCard label="Total VCs Tracked" value={stats.total} icon={Database} accent />
          <StatCard label="Fully Enriched" value={stats.enrichment.complete} icon={Sparkles} />
          <StatCard label="Partially Enriched" value={stats.enrichment.partial} icon={Brain} />
          <StatCard label="Pending Research" value={stats.enrichment.pending} icon={Loader2} />
          <StatCard label="Avg Fit Score" value={stats.avgFitScore} icon={Zap} />
          <StatCard label="High Fit (80+)" value={stats.highFitCount} icon={Globe} />
        </div>
      )}

      <div className="glass rounded-xl p-4 border border-white/10">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-white">AI-Powered Search</span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Brain className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary/60" />
            <input
              type="text"
              placeholder='Try: "AI-focused VCs in Bay Area with check sizes over $5M" or "Tier 1 firms with fit score above 80"'
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleNLSearch()}
              className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <button
            onClick={handleNLSearch}
            disabled={nlLoading || !nlQuery.trim()}
            className="px-5 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-lg shadow-primary/20"
          >
            {nlLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </button>
          {nlResults && (
            <button
              onClick={() => { setNlResults(null); setNlQuery(""); }}
              className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white rounded-lg text-sm font-medium border border-white/10 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        {nlResults && (
          <div className="mt-3 flex items-center gap-3 text-sm">
            <span className="text-primary font-medium">{nlResults.count} results</span>
            <span className="text-muted-foreground">{nlResults.description}</span>
          </div>
        )}
      </div>

      <div className="flex gap-3 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Filter by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-card border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary w-full transition-all"
          />
        </div>
        <span className="text-sm text-muted-foreground">{filteredInvestors.length} investors</span>
      </div>

      <div className="glass rounded-xl overflow-hidden border border-white/10 shadow-xl shadow-black/20">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/40 border-b border-white/5">
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Firm / Partner</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tier</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Geography</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Stage</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fit Score</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Enrichment</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Research</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading && !nlResults ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">Loading database...</td>
                </tr>
              ) : filteredInvestors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-muted-foreground">No investors found.</td>
                </tr>
              ) : (
                filteredInvestors.map((inv: any) => {
                  const id = getField(inv, "id", "id");
                  const firmName = getField(inv, "firmName", "firm_name");
                  const partnerName = getField(inv, "partnerName", "partner_name");
                  const partnerTitle = getField(inv, "partnerTitle", "partner_title");
                  const firmTier = getField(inv, "firmTier", "firm_tier");
                  const geography = getField(inv, "geography", "geography");
                  const stageFocus = getField(inv, "stageFocus", "stage_focus");
                  const fitScore = getField(inv, "lyzrFitScore", "lyzr_fit_score");
                  const enrichmentStatus = getField(inv, "enrichmentStatus", "enrichment_status");
                  const researchStatus = getField(inv, "researchStatus", "research_status");
                  const checkSizeMin = getField(inv, "checkSizeMin", "check_size_min");
                  const checkSizeMax = getField(inv, "checkSizeMax", "check_size_max");
                  const investmentThesis = getField(inv, "investmentThesis", "investment_thesis");
                  const fitRationale = getField(inv, "fitRationale", "fit_rationale");
                  const focusAreas = getField(inv, "focusAreas", "focus_areas");
                  const portfolioCompanies = getField(inv, "portfolioCompanies", "portfolio_companies");
                  const partnerLinkedin = getField(inv, "partnerLinkedin", "partner_linkedin");
                  const fundSize = getField(inv, "fundSize", "fund_size");

                  return (
                    <React.Fragment key={id}>
                      <tr
                        className={cn(
                          "hover:bg-white/[0.02] transition-colors cursor-pointer group",
                          expandedId === id ? "bg-white/[0.02]" : ""
                        )}
                        onClick={() => setExpandedId(expandedId === id ? null : id)}
                      >
                        <td className="p-4">
                          <div className="font-semibold text-white">{firmName}</div>
                          <div className="text-sm text-muted-foreground mt-0.5">
                            {partnerName}
                            {partnerTitle && <span className="text-white/30 text-xs ml-1">({partnerTitle})</span>}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border",
                            firmTier === 1 ? "bg-primary/10 text-primary border-primary/20" :
                            firmTier === 2 ? "bg-white/10 text-white/80 border-white/10" :
                            "bg-white/5 text-white/50 border-white/5"
                          )}>
                            Tier {firmTier}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="text-sm text-white/70">{geography || "—"}</span>
                        </td>
                        <td className="p-4">
                          <span className="text-sm text-white/70">{stageFocus || "—"}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-medium text-white">{fitScore || 0}</span>
                            <div className="w-20 h-1.5 bg-black/50 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  (fitScore || 0) >= 80 ? "bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]" :
                                  (fitScore || 0) >= 60 ? "bg-yellow-500" : "bg-red-500"
                                )}
                                style={{ width: `${fitScore || 0}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <EnrichmentBadge status={enrichmentStatus || "pending"} />
                        </td>
                        <td className="p-4">
                          <StatusBadge status={researchStatus} />
                        </td>
                        <td className="p-4 text-right">
                          <div className="p-1.5 rounded bg-white/5 text-muted-foreground group-hover:text-white transition-colors inline-block">
                            {expandedId === id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </td>
                      </tr>

                      <AnimatePresence>
                        {expandedId === id && (
                          <tr className="bg-black/20">
                            <td colSpan={8} className="p-0">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden border-b border-primary/20"
                              >
                                <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
                                  <div className="space-y-4 lg:col-span-2">
                                    <div>
                                      <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">Thesis Analysis</h4>
                                      <p className="text-sm text-white/90 leading-relaxed bg-card p-4 rounded-lg border border-white/5">
                                        {investmentThesis || "No thesis extracted yet."}
                                      </p>
                                    </div>
                                    <div>
                                      <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">Fit Rationale</h4>
                                      <p className="text-sm text-white/90 leading-relaxed bg-card p-4 rounded-lg border border-white/5 border-l-4 border-l-primary">
                                        {fitRationale || "Pending scoring."}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="space-y-6">
                                    <div>
                                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Quick Facts</h4>
                                      <ul className="space-y-2 text-sm text-white/80">
                                        <li className="flex justify-between border-b border-white/5 pb-2">
                                          <span className="text-muted-foreground">Focus Areas</span>
                                          <span className="text-right truncate max-w-[150px]">{focusAreas || "—"}</span>
                                        </li>
                                        <li className="flex justify-between border-b border-white/5 pb-2">
                                          <span className="text-muted-foreground">Portfolio</span>
                                          <span className="text-right truncate max-w-[150px]">{portfolioCompanies || "—"}</span>
                                        </li>
                                        <li className="flex justify-between border-b border-white/5 pb-2">
                                          <span className="text-muted-foreground">Check Size</span>
                                          <span>{checkSizeMin && checkSizeMax ? `$${checkSizeMin}M – $${checkSizeMax}M` : "—"}</span>
                                        </li>
                                        <li className="flex justify-between border-b border-white/5 pb-2">
                                          <span className="text-muted-foreground">Fund Size</span>
                                          <span>{fundSize || "—"}</span>
                                        </li>
                                        <li className="flex justify-between border-b border-white/5 pb-2">
                                          <span className="text-muted-foreground">LinkedIn</span>
                                          {partnerLinkedin ? (
                                            <a href={partnerLinkedin} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1">View <ExternalLink className="w-3 h-3" /></a>
                                          ) : <span>—</span>}
                                        </li>
                                      </ul>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                      <button className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-white py-2 rounded-lg transition-colors border border-white/10 text-sm font-medium">
                                        <Zap className="w-4 h-4 text-yellow-400" />
                                        Run Deep Research
                                      </button>
                                      <button className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground py-2 rounded-lg transition-colors shadow-lg shadow-primary/20 text-sm font-medium">
                                        <Mail className="w-4 h-4" />
                                        Draft Peter Email
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, accent }: { label: string; value: number | string; icon: any; accent?: boolean }) {
  return (
    <div className={cn(
      "glass rounded-lg p-4 border border-white/10 transition-all",
      accent && "border-primary/30 shadow-[0_0_15px_rgba(59,130,246,0.1)]"
    )}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn("w-3.5 h-3.5", accent ? "text-primary" : "text-muted-foreground")} />
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
      </div>
      <span className={cn("text-2xl font-bold font-mono", accent ? "text-primary" : "text-white")}>{value}</span>
    </div>
  );
}

function EnrichmentBadge({ status }: { status: string }) {
  const config: Record<string, string> = {
    complete: "bg-green-500/10 text-green-400 border-green-500/20",
    partial: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    pending: "bg-white/5 text-white/40 border-white/5",
  };
  return (
    <span className={cn("inline-flex items-center px-2 py-1 rounded text-[11px] font-semibold uppercase tracking-wider border", config[status] || config.pending)}>
      {status}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  let colorClass = "bg-white/10 text-white/60 border-white/10";

  if (status?.toLowerCase().includes("complete") || status?.toLowerCase() === "sent") {
    colorClass = "bg-green-500/10 text-green-400 border-green-500/20";
  } else if (status?.toLowerCase().includes("progress") || status?.toLowerCase() === "draft") {
    colorClass = "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
  } else if (status?.toLowerCase() === "replied") {
    colorClass = "bg-primary/10 text-primary border-primary/20 shadow-[0_0_10px_rgba(59,130,246,0.3)]";
  }

  return (
    <span className={cn("inline-flex items-center px-2 py-1 rounded text-[11px] font-semibold uppercase tracking-wider border", colorClass)}>
      {status || "Pending"}
    </span>
  );
}
