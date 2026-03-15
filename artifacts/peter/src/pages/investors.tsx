import React, { useState, useCallback } from "react";
import { useListInvestors } from "@workspace/api-client-react";
import { Search, ChevronDown, ChevronUp, ExternalLink, Mail, Zap, Globe, Database, Sparkles, Brain, Loader2 } from "lucide-react";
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

function FitGauge({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(value / max, 1);
  const startAngle = -135;
  const sweepAngle = 270;
  const endAngle = startAngle + sweepAngle * pct;

  const r = 38;
  const cx = 50;
  const cy = 50;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const arcX = (deg: number) => cx + r * Math.cos(toRad(deg));
  const arcY = (deg: number) => cy + r * Math.sin(toRad(deg));

  const bgStart = { x: arcX(startAngle), y: arcY(startAngle) };
  const bgEnd = { x: arcX(startAngle + sweepAngle), y: arcY(startAngle + sweepAngle) };
  const valEnd = { x: arcX(endAngle), y: arcY(endAngle) };

  const largeArcBg = sweepAngle > 180 ? 1 : 0;
  const actualSweep = sweepAngle * pct;
  const largeArcVal = actualSweep > 180 ? 1 : 0;

  const bgPath = `M ${bgStart.x} ${bgStart.y} A ${r} ${r} 0 ${largeArcBg} 1 ${bgEnd.x} ${bgEnd.y}`;
  const valPath = pct > 0.01
    ? `M ${bgStart.x} ${bgStart.y} A ${r} ${r} 0 ${largeArcVal} 1 ${valEnd.x} ${valEnd.y}`
    : "";

  const needleAngle = startAngle + sweepAngle * pct;
  const needleLen = r - 8;
  const needleX = cx + needleLen * Math.cos(toRad(needleAngle));
  const needleY = cy + needleLen * Math.sin(toRad(needleAngle));

  const colorMap: Record<string, string> = {
    emerald: "#10b981",
    blue: "#3b82f6",
    amber: "#f59e0b",
    violet: "#8b5cf6",
  };
  const strokeColor = colorMap[color] || colorMap.emerald;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 100 70" className="w-full max-w-[110px]">
        <path d={bgPath} fill="none" stroke="currentColor" strokeWidth="6" className="text-border" strokeLinecap="round" />
        {valPath && (
          <motion.path
            d={valPath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="6"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          />
        )}
        <motion.line
          x1={cx}
          y1={cy}
          x2={needleX}
          y2={needleY}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ x2: cx + needleLen * Math.cos(toRad(startAngle)), y2: cy + needleLen * Math.sin(toRad(startAngle)) }}
          animate={{ x2: needleX, y2: needleY }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
        <circle cx={cx} cy={cy} r="3" fill={strokeColor} />
        <text x={cx} y={cy + 14} textAnchor="middle" className="text-[11px] font-bold fill-foreground font-mono">{value}/{max}</text>
      </svg>
      <span className="text-[10px] text-muted-foreground font-medium text-center mt-0.5 leading-tight">{label}</span>
    </div>
  );
}

function computeSubMetrics(fitScore: number, thesis: string, portfolio: string, focusAreas: string) {
  const score = fitScore || 0;
  const hasThesis = thesis && thesis.length > 20;
  const hasPortfolio = portfolio && portfolio.length > 5;
  const hasFocus = focusAreas && focusAreas.toLowerCase().includes("ai");

  const thesisAlignment = hasThesis ? Math.min(30, Math.round(score * 0.3)) : Math.round(score * 0.15);
  const portfolioAdj = hasPortfolio ? Math.min(25, Math.round(score * 0.25)) : Math.round(score * 0.1);
  const signalScore = Math.min(25, Math.round(score * 0.25 * (hasFocus ? 1.2 : 0.8)));
  const stageFit = Math.min(20, score - thesisAlignment - portfolioAdj - signalScore);

  return {
    thesisAlignment: Math.max(0, Math.min(30, thesisAlignment)),
    portfolioAdj: Math.max(0, Math.min(25, portfolioAdj)),
    signalScore: Math.max(0, Math.min(25, signalScore)),
    stageFit: Math.max(0, Math.min(20, Math.max(0, stageFit))),
  };
}

export default function Investors() {
  const { data: investors, isLoading } = useListInvestors();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [nlQuery, setNlQuery] = useState("");
  const [nlResults, setNlResults] = useState<NLSearchResult | null>(null);
  const [nlLoading, setNlLoading] = useState(false);
  const [stats, setStats] = useState<InvestorStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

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
      if (res.ok) setNlResults(data);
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
      <div>
        <h1 className="text-3xl font-bold text-foreground">Investor Database</h1>
        <p className="text-muted-foreground mt-1">Global VC intelligence — research, enrich, and track.</p>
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

      <div className="glass rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground font-serif">AI-Powered Search</span>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Brain className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-primary/50" />
            <input
              type="text"
              placeholder='Try: "AI-focused VCs in Bay Area with check sizes over $5M"'
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleNLSearch()}
              className="w-full bg-background border border-border rounded-lg pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
            />
          </div>
          <button
            onClick={handleNLSearch}
            disabled={nlLoading || !nlQuery.trim()}
            className="px-5 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-sm"
          >
            {nlLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </button>
          {nlResults && (
            <button
              onClick={() => { setNlResults(null); setNlQuery(""); }}
              className="px-4 py-2.5 bg-secondary hover:bg-secondary/80 text-foreground rounded-lg text-sm font-medium border border-border transition-colors"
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
            className="bg-card border border-border rounded-lg pl-9 pr-4 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary w-full transition-all"
          />
        </div>
        <span className="text-sm text-muted-foreground">{filteredInvestors.length} investors</span>
      </div>

      <div className="glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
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
            <tbody className="divide-y divide-border">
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

                  const subMetrics = computeSubMetrics(
                    fitScore || 0,
                    investmentThesis || "",
                    portfolioCompanies || "",
                    focusAreas || ""
                  );

                  return (
                    <React.Fragment key={id}>
                      <tr
                        className={cn(
                          "hover:bg-secondary/30 transition-colors cursor-pointer group",
                          expandedId === id ? "bg-secondary/30" : ""
                        )}
                        onClick={() => setExpandedId(expandedId === id ? null : id)}
                      >
                        <td className="p-4">
                          <div className="font-semibold text-foreground">{firmName}</div>
                          <div className="text-sm text-muted-foreground mt-0.5">
                            {partnerName}
                            {partnerTitle && <span className="text-muted-foreground/60 text-xs ml-1">({partnerTitle})</span>}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className={cn(
                            "inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border",
                            firmTier === 1 ? "bg-primary/10 text-primary border-primary/20" :
                            firmTier === 2 ? "bg-secondary text-foreground/70 border-border" :
                            "bg-secondary text-muted-foreground border-border"
                          )}>
                            Tier {firmTier}
                          </span>
                        </td>
                        <td className="p-4">
                          <span className="text-sm text-foreground/70">{geography || "—"}</span>
                        </td>
                        <td className="p-4">
                          <span className="text-sm text-foreground/70">{stageFocus || "—"}</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-medium text-foreground">{fitScore || 0}</span>
                            <div className="w-20 h-1.5 bg-secondary rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  (fitScore || 0) >= 80 ? "bg-success" :
                                  (fitScore || 0) >= 60 ? "bg-warning" : "bg-destructive"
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
                          <div className="p-1.5 rounded bg-secondary text-muted-foreground group-hover:text-foreground transition-colors inline-block">
                            {expandedId === id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </td>
                      </tr>

                      <AnimatePresence>
                        {expandedId === id && (
                          <tr className="bg-secondary/20">
                            <td colSpan={8} className="p-0">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden border-b border-primary/20"
                              >
                                <div className="p-6">
                                  <div className="grid grid-cols-4 gap-6 mb-6">
                                    <FitGauge label="Thesis Alignment" value={subMetrics.thesisAlignment} max={30} color="emerald" />
                                    <FitGauge label="Portfolio Adjacency" value={subMetrics.portfolioAdj} max={25} color="blue" />
                                    <FitGauge label="Interest Signals" value={subMetrics.signalScore} max={25} color="amber" />
                                    <FitGauge label="Stage Fit" value={subMetrics.stageFit} max={20} color="violet" />
                                  </div>

                                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    <div className="space-y-4 lg:col-span-2">
                                      <div>
                                        <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-2 font-serif">Thesis Analysis</h4>
                                        <p className="text-sm text-foreground/90 leading-relaxed bg-card p-4 rounded-lg border border-border">
                                          {investmentThesis || "No thesis extracted yet."}
                                        </p>
                                      </div>
                                      <div>
                                        <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-2 font-serif">Fit Rationale</h4>
                                        <p className="text-sm text-foreground/90 leading-relaxed bg-card p-4 rounded-lg border border-border border-l-4 border-l-primary">
                                          {fitRationale || "Pending scoring."}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="space-y-6">
                                      <div>
                                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 font-serif">Quick Facts</h4>
                                        <ul className="space-y-2 text-sm text-foreground/80">
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Focus Areas</span>
                                            <span className="text-right truncate max-w-[150px]">{focusAreas || "—"}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Portfolio</span>
                                            <span className="text-right truncate max-w-[150px]">{portfolioCompanies || "—"}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Check Size</span>
                                            <span>{checkSizeMin && checkSizeMax ? `$${checkSizeMin}M – $${checkSizeMax}M` : "—"}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Fund Size</span>
                                            <span>{fundSize || "—"}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">LinkedIn</span>
                                            {partnerLinkedin ? (
                                              <a href={partnerLinkedin} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1">View <ExternalLink className="w-3 h-3" /></a>
                                            ) : <span>—</span>}
                                          </li>
                                        </ul>
                                      </div>

                                      <div className="flex flex-col gap-2">
                                        <button className="w-full flex items-center justify-center gap-2 bg-secondary hover:bg-secondary/80 text-foreground py-2 rounded-lg transition-colors border border-border text-sm font-medium">
                                          <Zap className="w-4 h-4 text-warning" />
                                          Run Deep Research
                                        </button>
                                        <button className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground py-2 rounded-lg transition-colors shadow-sm text-sm font-medium">
                                          <Mail className="w-4 h-4" />
                                          Draft Peter Email
                                        </button>
                                      </div>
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
      "glass rounded-lg p-4 transition-all",
      accent && "border-primary/30 warm-glow"
    )}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className={cn("w-3.5 h-3.5", accent ? "text-primary" : "text-muted-foreground")} />
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
      </div>
      <span className={cn("text-2xl font-bold font-serif", accent ? "text-primary" : "text-foreground")}>{value}</span>
    </div>
  );
}

function EnrichmentBadge({ status }: { status: string }) {
  const config: Record<string, string> = {
    complete: "bg-success/10 text-success border-success/20",
    partial: "bg-warning/10 text-warning border-warning/20",
    pending: "bg-secondary text-muted-foreground border-border",
  };
  return (
    <span className={cn("inline-flex items-center px-2 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wider border", config[status] || config.pending)}>
      {status}
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  let colorClass = "bg-secondary text-muted-foreground border-border";

  if (status?.toLowerCase().includes("complete") || status?.toLowerCase() === "sent") {
    colorClass = "bg-success/10 text-success border-success/20";
  } else if (status?.toLowerCase().includes("progress") || status?.toLowerCase() === "draft") {
    colorClass = "bg-warning/10 text-warning border-warning/20";
  } else if (status?.toLowerCase() === "replied") {
    colorClass = "bg-primary/10 text-primary border-primary/20";
  }

  return (
    <span className={cn("inline-flex items-center px-2 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wider border", colorClass)}>
      {status || "Pending"}
    </span>
  );
}
