import React, { useState, useCallback, useRef, useEffect } from "react";
import { useListInvestors } from "@workspace/api-client-react";
import { Search, ChevronDown, ChevronUp, ExternalLink, Mail, Zap, Globe, Database, Sparkles, Brain, Loader2, HelpCircle, X, Maximize2, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Settings2, Check, StopCircle, FileText, Wrench, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useInlineAgent } from "@/hooks/use-inline-agent";
import type { ThinkingStep } from "@/hooks/use-sse-chat";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

interface ColumnDef {
  key: string;
  label: string;
  defaultVisible: boolean;
  render: (inv: any, getField: (inv: any, c: string, s: string) => any) => React.ReactNode;
}

const ALL_COLUMNS: ColumnDef[] = [
  {
    key: "firmPartner",
    label: "Firm / Partner",
    defaultVisible: true,
    render: (inv, gf) => {
      const firmName = gf(inv, "firmName", "firm_name");
      const partnerName = gf(inv, "partnerName", "partner_name");
      const partnerTitle = gf(inv, "partnerTitle", "partner_title");
      return (
        <td className="p-4 min-w-[200px]">
          <div className="font-semibold text-foreground">{firmName}</div>
          <div className="text-sm text-muted-foreground mt-0.5">
            {partnerName}
            {partnerTitle && <span className="text-muted-foreground/60 text-xs ml-1">({partnerTitle})</span>}
          </div>
        </td>
      );
    },
  },
  {
    key: "category",
    label: "Category",
    defaultVisible: true,
    render: (inv, gf) => {
      const firmType = gf(inv, "firmType", "firm_type") || "vc";
      return (
        <td className="p-4">
          <span className="text-xs font-medium text-foreground/70 uppercase">{firmType}</span>
        </td>
      );
    },
  },
  {
    key: "geography",
    label: "Geography",
    defaultVisible: true,
    render: (inv, gf) => (
      <td className="p-4">
        <span className="text-sm text-foreground/70">{gf(inv, "geography", "geography") || "—"}</span>
      </td>
    ),
  },
  {
    key: "fundSize",
    label: "AUM / Fund Size",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4">
        <span className="text-sm text-foreground/70">{gf(inv, "fundSize", "fund_size") || "—"}</span>
      </td>
    ),
  },
  {
    key: "checkSize",
    label: "Check Size",
    defaultVisible: false,
    render: (inv, gf) => {
      const min = gf(inv, "checkSizeMin", "check_size_min");
      const max = gf(inv, "checkSizeMax", "check_size_max");
      return (
        <td className="p-4">
          <span className="text-sm text-foreground/70">
            {min && max ? `$${min}–${max}M` : "—"}
          </span>
        </td>
      );
    },
  },
  {
    key: "stage",
    label: "Stage Focus",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4">
        <span className="text-sm text-foreground/70">{gf(inv, "stageFocus", "stage_focus") || "—"}</span>
      </td>
    ),
  },
  {
    key: "thesis",
    label: "AI/Enterprise Thesis",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[250px]">
        <span className="text-xs text-foreground/70 line-clamp-2">{gf(inv, "investmentThesis", "investment_thesis") || "—"}</span>
      </td>
    ),
  },
  {
    key: "portfolio",
    label: "Notable AI Portfolio",
    defaultVisible: false,
    render: (inv, gf) => {
      const val = gf(inv, "portfolioCompanies", "portfolio_companies");
      if (!val) return <td className="p-4"><span className="text-sm text-muted-foreground/40">—</span></td>;
      const items = val.split(/[,;]+/).map((s: string) => s.trim()).filter(Boolean).slice(0, 4);
      return (
        <td className="p-4">
          <div className="flex flex-wrap gap-1">
            {items.map((c: string, i: number) => (
              <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary text-foreground/70 border border-border">{c}</span>
            ))}
            {val.split(/[,;]+/).length > 4 && <span className="text-[10px] text-muted-foreground">+{val.split(/[,;]+/).length - 4}</span>}
          </div>
        </td>
      );
    },
  },
  {
    key: "fitScore",
    label: "Fit Score",
    defaultVisible: true,
    render: (inv, gf) => {
      const fitScore = gf(inv, "lyzrFitScore", "lyzr_fit_score") || 0;
      return (
        <td className="p-4">
          <div className="flex items-center gap-2">
            <span className="font-mono font-medium text-foreground text-sm">{fitScore}</span>
            <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full",
                  fitScore >= 80 ? "bg-success" : fitScore >= 60 ? "bg-warning" : "bg-destructive"
                )}
                style={{ width: `${fitScore}%` }}
              />
            </div>
          </div>
        </td>
      );
    },
  },
  {
    key: "hasAiInfraBet",
    label: "AI Infra Bet?",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[150px]">
        <span className="text-xs text-foreground/70 line-clamp-1">{gf(inv, "hasAiInfraBet", "has_ai_infra_bet") || "—"}</span>
      </td>
    ),
  },
  {
    key: "whiteSpace",
    label: "White Space",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[200px]">
        <span className="text-xs text-foreground/70 line-clamp-2">{gf(inv, "whiteSpaceForLyzr", "white_space_for_lyzr") || "—"}</span>
      </td>
    ),
  },
  {
    key: "outreachChannel",
    label: "Outreach Channel",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4">
        <span className="text-xs text-foreground/70">{gf(inv, "primaryOutreachChannel", "primary_outreach_channel") || "—"}</span>
      </td>
    ),
  },
  {
    key: "socialHandles",
    label: "Social Handles",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[150px]">
        <span className="text-xs text-primary/80 font-mono line-clamp-1">{gf(inv, "partnerTwitter", "partner_twitter") || "—"}</span>
      </td>
    ),
  },
  {
    key: "pitchAngle",
    label: "Pitch Angle",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[250px]">
        <span className="text-xs text-foreground/70 line-clamp-2">{gf(inv, "fitRationale", "fit_rationale") || "—"}</span>
      </td>
    ),
  },
  {
    key: "warmIntro",
    label: "Warm Intro Path",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[200px]">
        <span className="text-xs text-foreground/70 line-clamp-2">{gf(inv, "warmIntroPath", "warm_intro_path") || "—"}</span>
      </td>
    ),
  },
  {
    key: "tier",
    label: "Priority Tier",
    defaultVisible: true,
    render: (inv, gf) => {
      const firmTier = gf(inv, "firmTier", "firm_tier");
      return (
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
      );
    },
  },
  {
    key: "teamOwner",
    label: "Team Owner",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4">
        <span className="text-sm text-foreground/70">{gf(inv, "teamOwner", "team_owner") || "—"}</span>
      </td>
    ),
  },
  {
    key: "notes",
    label: "Notes",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4 max-w-[250px]">
        <span className="text-xs text-foreground/70 line-clamp-2">{gf(inv, "notes", "notes") || "—"}</span>
      </td>
    ),
  },
  {
    key: "enrichment",
    label: "Enrichment",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4"><EnrichmentBadge status={gf(inv, "enrichmentStatus", "enrichment_status") || "pending"} /></td>
    ),
  },
  {
    key: "research",
    label: "Research",
    defaultVisible: false,
    render: (inv, gf) => (
      <td className="p-4"><StatusBadge status={gf(inv, "researchStatus", "research_status")} /></td>
    ),
  },
];

const DEFAULT_VISIBLE = ALL_COLUMNS.filter(c => c.defaultVisible).map(c => c.key);

function ColumnChooser({ visibleColumns, onChange }: { visibleColumns: string[]; onChange: (cols: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (key: string) => {
    if (key === "firmPartner") return;
    onChange(
      visibleColumns.includes(key)
        ? visibleColumns.filter(k => k !== key)
        : [...visibleColumns, key]
    );
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
      >
        <Settings2 className="w-3.5 h-3.5" />
        Columns
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-30 bg-card border border-border rounded-xl shadow-xl w-[240px] max-h-[400px] overflow-y-auto">
          <div className="p-3 border-b border-border flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Toggle Columns</span>
            <button
              onClick={() => onChange(DEFAULT_VISIBLE)}
              className="text-[10px] text-primary hover:underline font-medium"
            >
              Reset
            </button>
          </div>
          <div className="p-1.5">
            {ALL_COLUMNS.map(col => (
              <button
                key={col.key}
                onClick={() => toggle(col.key)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors text-left",
                  col.key === "firmPartner" ? "opacity-50 cursor-not-allowed" : "hover:bg-secondary cursor-pointer"
                )}
              >
                <div className={cn(
                  "w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors",
                  visibleColumns.includes(col.key)
                    ? "bg-primary border-primary"
                    : "border-border"
                )}>
                  {visibleColumns.includes(col.key) && <Check className="w-3 h-3 text-primary-foreground" />}
                </div>
                <span className={cn("text-sm", visibleColumns.includes(col.key) ? "text-foreground font-medium" : "text-muted-foreground")}>{col.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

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

const METRIC_DESCRIPTIONS: Record<string, string> = {
  "Thesis Alignment": "Measures how closely the investor's stated thesis, focus areas, and published views match Lyzr's AI infrastructure positioning. Based on thesis text analysis, blog posts, and public statements.",
  "Portfolio Adjacency": "Evaluates overlap between the investor's existing portfolio companies and Lyzr's space. Higher scores indicate investments in adjacent AI/developer tools companies.",
  "Interest Signals": "Tracks recent public activity signals — social posts about AI, conference talks, new fund announcements, or engagement with related topics that suggest active interest.",
  "Stage Fit": "Assesses whether the investor's typical check size, fund stage focus, and investment patterns align with Lyzr's Series B parameters.",
};

function FitGauge({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.max(0, Math.min(value / max, 1));
  const startAngle = 135;
  const totalSweep = 270;
  const valueAngle = totalSweep * pct;

  const r = 32;
  const cx = 42;
  const cy = 42;
  const strokeW = 7;

  const toRad = (d: number) => (d * Math.PI) / 180;
  const polarToCart = (angleDeg: number, radius: number) => ({
    x: cx + radius * Math.cos(toRad(angleDeg)),
    y: cy + radius * Math.sin(toRad(angleDeg)),
  });

  const bgStartPt = polarToCart(startAngle, r);
  const bgEndPt = polarToCart(startAngle + totalSweep, r);
  const bgLarge = totalSweep > 180 ? 1 : 0;
  const bgArc = `M ${bgStartPt.x} ${bgStartPt.y} A ${r} ${r} 0 ${bgLarge} 1 ${bgEndPt.x} ${bgEndPt.y}`;

  let valArc = "";
  if (pct > 0.005) {
    const valEndPt = polarToCart(startAngle + valueAngle, r);
    const valLarge = valueAngle > 180 ? 1 : 0;
    valArc = `M ${bgStartPt.x} ${bgStartPt.y} A ${r} ${r} 0 ${valLarge} 1 ${valEndPt.x} ${valEndPt.y}`;
  }

  const needleAngle = startAngle + valueAngle;
  const needleLen = r - 8;
  const needlePt = polarToCart(needleAngle, needleLen);

  const brownShades: Record<string, string> = {
    emerald: "#6B5B4A",
    blue: "#8B7355",
    amber: "#A0845C",
    violet: "#5C4A3A",
  };
  const fillColor = brownShades[color] || "#8B7355";
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="flex flex-col items-center relative" style={{ width: 120 }}>
      <svg viewBox="0 0 84 56" width="100" height="67">
        <path d={bgArc} fill="none" stroke="#E8DBC8" strokeWidth={strokeW} strokeLinecap="round" />
        {valArc && (
          <path d={valArc} fill="none" stroke={fillColor} strokeWidth={strokeW} strokeLinecap="round" />
        )}
        <line x1={cx} y1={cy} x2={needlePt.x} y2={needlePt.y} stroke={fillColor} strokeWidth="2" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="3" fill={fillColor} />
        <circle cx={cx} cy={cy} r="1.5" fill="white" />
      </svg>
      <div className="flex items-center gap-0.5 -mt-1">
        <span className="text-sm font-bold font-mono text-foreground">{value}</span>
        <span className="text-[10px] text-muted-foreground/60 font-mono">/{max}</span>
      </div>
      <div className="flex items-center gap-1 mt-0.5">
        <span className="text-[10px] text-muted-foreground font-medium text-center leading-tight">{label}</span>
        <span
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          className="text-muted-foreground/40 hover:text-primary transition-colors shrink-0 cursor-help"
        >
          <HelpCircle className="w-2.5 h-2.5" />
        </span>
      </div>
      {showTooltip && (
        <div
          className="absolute z-20 top-full mt-1 left-1/2 -translate-x-1/2 bg-card border border-border rounded-lg shadow-lg p-3 w-[220px] text-xs text-muted-foreground leading-relaxed pointer-events-none"
        >
          {METRIC_DESCRIPTIONS[label] || "No description available."}
        </div>
      )}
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

function QuickFactsModal({ data, onClose }: { data: any; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h3 className="font-serif font-semibold text-foreground text-lg">
            {data.firmName} — Quick Facts
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <FactRow label="Firm Name" value={data.firmName} />
          <FactRow label="Partner" value={data.partnerName} />
          <FactRow label="Title" value={data.partnerTitle} />
          <FactRow label="Tier" value={data.firmTier ? `Tier ${data.firmTier}` : null} />
          <FactRow label="Geography" value={data.geography} />
          <FactRow label="Stage Focus" value={data.stageFocus} />
          <FactRow label="Focus Areas" value={data.focusAreas} tags />
          <FactRow label="Portfolio Companies" value={data.portfolioCompanies} tags />
          <FactRow label="Check Size" value={data.checkSizeMin && data.checkSizeMax ? `$${data.checkSizeMin}M – $${data.checkSizeMax}M` : null} />
          <FactRow label="Fund Size" value={data.fundSize} />
          <FactRow label="Fit Score" value={data.fitScore ? `${data.fitScore} / 100` : null} />
          <FactRow label="Enrichment" value={data.enrichmentStatus} />
          <FactRow label="Research Status" value={data.researchStatus} />
          <FactRow label="AI Infra Bet?" value={data.hasAiInfraBet} full />
          <FactRow label="White Space for Lyzr" value={data.whiteSpaceForLyzr} full />
          <FactRow label="Outreach Channel" value={data.primaryOutreachChannel} />
          <FactRow label="Warm Intro Path" value={data.warmIntroPath} full />
          <FactRow label="Team Owner" value={data.teamOwner} />
          <FactRow label="Notes" value={data.notes} full />
          {data.partnerLinkedin && (
            <div className="flex justify-between items-center py-2 border-b border-border last:border-0">
              <span className="text-sm text-muted-foreground">LinkedIn</span>
              <a href={data.partnerLinkedin} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1">
                View Profile <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function FactRow({ label, value, full, tags }: { label: string; value: any; full?: boolean; tags?: boolean }) {
  if (!value) return (
    <div className="flex justify-between items-start py-2 border-b border-border last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm text-muted-foreground/40">—</span>
    </div>
  );
  if (tags && typeof value === "string") {
    const items = value.split(/[,;]+/).map((s: string) => s.trim()).filter(Boolean);
    const isPortfolio = label.toLowerCase().includes("portfolio");
    return (
      <div className="flex flex-col gap-1.5 py-2 border-b border-border last:border-0">
        <span className="text-sm text-muted-foreground">{label}</span>
        <div className="flex flex-wrap gap-1">
          {items.map((item: string, i: number) => (
            <span key={i} className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border",
              isPortfolio
                ? "bg-secondary text-foreground/70 border-border"
                : "bg-primary/10 text-primary border-primary/20"
            )}>
              {item}
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={cn("py-2 border-b border-border last:border-0", full ? "flex flex-col gap-1" : "flex justify-between items-start")}>
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className={cn("text-sm text-foreground", full ? "leading-relaxed" : "text-right")}>{String(value)}</span>
    </div>
  );
}

interface UploadResult {
  totalRows: number;
  created: number;
  skipped: number;
  errors: string[];
  detectedColumns: string[];
  mappedColumns: string[];
}

const STEP_ICONS: Record<string, typeof Brain> = {
  thinking: Brain,
  research: Globe,
  database: Database,
  analysis: Lightbulb,
  writing: FileText,
  action: Wrench,
  done: CheckCircle2,
};

const STEP_COLORS: Record<string, { color: string; bg: string }> = {
  thinking: { color: "text-primary", bg: "bg-primary/10" },
  research: { color: "text-blue-600", bg: "bg-blue-50" },
  database: { color: "text-emerald-600", bg: "bg-emerald-50" },
  analysis: { color: "text-amber-600", bg: "bg-amber-50" },
  writing: { color: "text-violet-600", bg: "bg-violet-50" },
  action: { color: "text-primary", bg: "bg-primary/10" },
  done: { color: "text-success", bg: "bg-success/10" },
};

function InlineStepFeed({ steps, isActive }: { steps: ThinkingStep[]; isActive: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [steps.length]);

  if (steps.length === 0 && isActive) {
    return (
      <div className="flex items-center gap-2 py-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
        <span className="text-xs text-muted-foreground">Connecting to agent...</span>
      </div>
    );
  }

  return (
    <div className="border-l-2 border-primary/20 ml-1 max-h-[350px] overflow-y-auto">
      <AnimatePresence initial={false}>
        {steps.map((step, i) => {
          const cfg = STEP_COLORS[step.category] || STEP_COLORS.action;
          const Icon = STEP_ICONS[step.category] || Wrench;
          const isLast = i === steps.length - 1 && isActive;

          return (
            <motion.div
              key={step.step}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.15 }}
              className="pl-3 py-1"
            >
              <div className="flex items-start gap-2">
                <div className={cn("w-4.5 h-4.5 rounded flex items-center justify-center shrink-0 mt-0.5", cfg.bg)}>
                  {isLast ? (
                    <Loader2 className={cn("w-3 h-3 animate-spin", cfg.color)} />
                  ) : (
                    <Icon className={cn("w-3 h-3", cfg.color)} />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-medium text-foreground/80">{step.action}</span>
                    {step.tool && (
                      <code className="text-[9px] font-mono text-muted-foreground/50 bg-secondary/60 px-1 py-0.5 rounded">{step.tool}</code>
                    )}
                  </div>
                  {step.detail && (
                    <span className="text-[10px] text-muted-foreground block mt-0.5 truncate max-w-[400px]">{step.detail}</span>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
      <div ref={endRef} />
    </div>
  );
}

export default function Investors() {
  const { data: investors, isLoading } = useListInvestors();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const researchAgent = useInlineAgent();
  const emailAgent = useInlineAgent();
  const [researchingId, setResearchingId] = useState<number | null>(null);
  const [draftingEmailId, setDraftingEmailId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [nlQuery, setNlQuery] = useState("");
  const [nlResults, setNlResults] = useState<NLSearchResult | null>(null);
  const [nlLoading, setNlLoading] = useState(false);
  const [stats, setStats] = useState<InvestorStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [factsModal, setFactsModal] = useState<any | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("investor-columns");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((k: unknown) => typeof k === "string" && ALL_COLUMNS.some(c => c.key === k))) {
          return parsed.length > 0 ? parsed : DEFAULT_VISIBLE;
        }
      }
    } catch {}
    return DEFAULT_VISIBLE;
  });

  const handleColumnChange = (cols: string[]) => {
    setVisibleColumns(cols);
    localStorage.setItem("investor-columns", JSON.stringify(cols));
  };

  const activeColumns = ALL_COLUMNS.filter(c => visibleColumns.includes(c.key));

  React.useEffect(() => {
    fetch(`${API_BASE}/investors/stats/summary`)
      .then(r => r.json())
      .then(setStats)
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, []);

  const handleCSVUpload = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      alert("Please upload a .csv file");
      return;
    }
    setUploading(true);
    setUploadResult(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/investors/bulk-upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setUploadResult(data);
        queryClient.invalidateQueries({ queryKey: ["/api/investors"] });
        fetch(`${API_BASE}/investors/stats/summary`)
          .then(r => r.json())
          .then(setStats)
          .catch(() => {});
      } else {
        setUploadResult({ totalRows: 0, created: 0, skipped: 0, errors: [data.error || "Upload failed"], detectedColumns: [], mappedColumns: [] });
      }
    } catch (err: any) {
      setUploadResult({ totalRows: 0, created: 0, skipped: 0, errors: [err.message || "Upload failed"], detectedColumns: [], mappedColumns: [] });
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleCSVUpload(file);
  };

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
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Investor Database</h1>
          <p className="text-muted-foreground mt-1">Global VC intelligence — research, enrich, and track.</p>
        </div>
        <button
          onClick={() => { setShowUpload(true); setUploadResult(null); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors shadow-sm"
        >
          <Upload className="w-4 h-4" />
          Upload CSV
        </button>
      </div>

      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
            onClick={() => setShowUpload(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-lg mx-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-5 border-b border-border">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-primary" />
                  <h3 className="font-serif font-semibold text-foreground text-lg">Bulk Import Investors</h3>
                </div>
                <button onClick={() => setShowUpload(false)} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {!uploadResult ? (
                  <>
                    <div
                      className={cn(
                        "border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer",
                        dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
                      )}
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleCSVUpload(file);
                        }}
                      />
                      {uploading ? (
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 className="w-8 h-8 text-primary animate-spin" />
                          <p className="text-sm font-medium text-foreground">Processing CSV...</p>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-2">
                          <Upload className="w-8 h-8 text-muted-foreground/40" />
                          <p className="text-sm font-medium text-foreground">Drop your CSV file here</p>
                          <p className="text-xs text-muted-foreground">or click to browse</p>
                        </div>
                      )}
                    </div>

                    <div className="bg-secondary/30 rounded-lg p-3 border border-border">
                      <p className="text-xs font-semibold text-foreground mb-2">Supported CSV columns:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {["firm_name*", "partner_name*", "email", "title", "tier", "geography", "stage", "focus_areas", "thesis", "linkedin", "check_size_min", "check_size_max", "fund_size", "portfolio"].map(col => (
                          <span key={col} className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded font-mono",
                            col.endsWith("*") ? "bg-primary/10 text-primary border border-primary/20 font-semibold" : "bg-secondary text-muted-foreground border border-border"
                          )}>
                            {col}
                          </span>
                        ))}
                      </div>
                      <p className="text-[10px] text-muted-foreground mt-2">* Required fields. Column names are flexible (e.g. "company" or "vc_firm" also work for firm_name).</p>
                    </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className={cn(
                      "rounded-lg p-4 border flex items-start gap-3",
                      uploadResult.created > 0 ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"
                    )}>
                      {uploadResult.created > 0 ? (
                        <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          {uploadResult.created > 0
                            ? `Successfully imported ${uploadResult.created} investor${uploadResult.created === 1 ? "" : "s"}`
                            : "No investors were imported"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {uploadResult.totalRows} rows processed, {uploadResult.skipped} skipped
                        </p>
                      </div>
                    </div>

                    {uploadResult.detectedColumns.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground mb-1.5">Detected columns:</p>
                        <div className="flex flex-wrap gap-1">
                          {uploadResult.detectedColumns.map(col => (
                            <span key={col} className={cn(
                              "text-[10px] px-1.5 py-0.5 rounded font-mono border",
                              uploadResult.mappedColumns.includes(col)
                                ? "bg-green-50 text-green-700 border-green-200"
                                : "bg-secondary text-muted-foreground border-border"
                            )}>
                              {col} {uploadResult.mappedColumns.includes(col) ? "✓" : ""}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {uploadResult.errors.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-red-700 mb-1.5">Errors ({uploadResult.errors.length}):</p>
                        <div className="max-h-32 overflow-y-auto bg-red-50 border border-red-200 rounded-lg p-2 space-y-1">
                          {uploadResult.errors.map((err, i) => (
                            <p key={i} className="text-[11px] text-red-700 font-mono">{err}</p>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button
                        onClick={() => setUploadResult(null)}
                        className="flex-1 px-4 py-2 border border-border rounded-lg text-sm font-medium text-foreground hover:bg-secondary transition-colors"
                      >
                        Upload Another
                      </button>
                      <button
                        onClick={() => setShowUpload(false)}
                        className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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
        <ColumnChooser visibleColumns={visibleColumns} onChange={handleColumnChange} />
      </div>

      <div className="glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
                {activeColumns.map(col => (
                  <th key={col.key} className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">{col.label}</th>
                ))}
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && !nlResults ? (
                <tr>
                  <td colSpan={activeColumns.length + 1} className="p-8 text-center text-muted-foreground">Loading database...</td>
                </tr>
              ) : filteredInvestors.length === 0 ? (
                <tr>
                  <td colSpan={activeColumns.length + 1} className="p-8 text-center text-muted-foreground">No investors found.</td>
                </tr>
              ) : (
                filteredInvestors.map((inv: any) => {
                  const id = getField(inv, "id", "id");
                  const firmName = getField(inv, "firmName", "firm_name");
                  const partnerName = getField(inv, "partnerName", "partner_name");
                  const partnerTitle = getField(inv, "partnerTitle", "partner_title");
                  const firmTier = getField(inv, "firmTier", "firm_tier");
                  const geography = getField(inv, "geography", "geography");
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

                  const lastResearchedAt = getField(inv, "lastResearchedAt", "last_researched_at");
                  const recentPosts = getField(inv, "recentPosts", "recent_posts");
                  const partnerTwitter = getField(inv, "partnerTwitter", "partner_twitter");

                  const factsData = {
                    firmName, partnerName, partnerTitle, firmTier, geography,
                    stageFocus: getField(inv, "stageFocus", "stage_focus"),
                    focusAreas, portfolioCompanies, checkSizeMin, checkSizeMax, fundSize,
                    fitScore, enrichmentStatus, researchStatus, partnerLinkedin,
                    hasAiInfraBet: getField(inv, "hasAiInfraBet", "has_ai_infra_bet"),
                    whiteSpaceForLyzr: getField(inv, "whiteSpaceForLyzr", "white_space_for_lyzr"),
                    primaryOutreachChannel: getField(inv, "primaryOutreachChannel", "primary_outreach_channel"),
                    warmIntroPath: getField(inv, "warmIntroPath", "warm_intro_path"),
                    teamOwner: getField(inv, "teamOwner", "team_owner"),
                    notes: getField(inv, "notes", "notes"),
                  };

                  return (
                    <React.Fragment key={id}>
                      <tr
                        className={cn(
                          "hover:bg-secondary/30 transition-colors cursor-pointer group",
                          expandedId === id ? "bg-secondary/30" : ""
                        )}
                        onClick={() => setExpandedId(expandedId === id ? null : id)}
                      >
                        {activeColumns.map(col => (
                          <React.Fragment key={col.key}>{col.render(inv, getField)}</React.Fragment>
                        ))}
                        <td className="p-4 text-right">
                          <div className="p-1.5 rounded bg-secondary text-muted-foreground group-hover:text-foreground transition-colors inline-block">
                            {expandedId === id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </td>
                      </tr>

                      <AnimatePresence>
                        {expandedId === id && (
                          <tr className="bg-secondary/20">
                            <td colSpan={activeColumns.length + 1} className="p-0">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden border-b border-primary/20"
                              >
                                <div className="p-6">
                                  <div className="bg-card rounded-xl border border-border p-5 mb-6">
                                    <div className="flex items-center justify-between mb-4">
                                      <h4 className="text-xs font-semibold text-primary uppercase tracking-wider font-serif">Fit Score Breakdown</h4>
                                      <span className="text-sm font-mono font-bold text-foreground">{fitScore || 0} <span className="text-muted-foreground font-normal">/ 100</span></span>
                                    </div>
                                    <div className="flex items-start justify-center gap-8 relative">
                                      <FitGauge label="Thesis Alignment" value={subMetrics.thesisAlignment} max={30} color="emerald" />
                                      <FitGauge label="Portfolio Adjacency" value={subMetrics.portfolioAdj} max={25} color="blue" />
                                      <FitGauge label="Interest Signals" value={subMetrics.signalScore} max={25} color="amber" />
                                      <FitGauge label="Stage Fit" value={subMetrics.stageFit} max={20} color="violet" />
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                    <div className="space-y-4 lg:col-span-2">
                                      {researchingId === id && researchAgent.isRunning ? (
                                        <div className="bg-card rounded-lg border border-primary/20 p-4">
                                          <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                              <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center">
                                                <Zap className="w-3 h-3 text-primary" />
                                              </div>
                                              <h4 className="text-xs font-semibold text-primary uppercase tracking-wider font-serif">Deep Research — {firmName}</h4>
                                            </div>
                                            <button
                                              onClick={(e) => { e.stopPropagation(); researchAgent.stop(); setResearchingId(null); }}
                                              className="flex items-center gap-1 px-2 py-1 text-[10px] text-destructive hover:bg-destructive/10 rounded transition-colors"
                                            >
                                              <StopCircle className="w-3 h-3" />
                                              Stop
                                            </button>
                                          </div>
                                          <InlineStepFeed steps={researchAgent.steps} isActive={true} />
                                        </div>
                                      ) : researchingId === id && !researchAgent.isRunning && researchAgent.steps.length > 0 ? (
                                        <div className="bg-card rounded-lg border border-success/20 p-4">
                                          <div className="flex items-center gap-2 mb-3">
                                            <CheckCircle2 className="w-4 h-4 text-success" />
                                            <h4 className="text-xs font-semibold text-success uppercase tracking-wider font-serif">Research Complete — {firmName}</h4>
                                          </div>
                                          <InlineStepFeed steps={researchAgent.steps} isActive={false} />
                                          {researchAgent.error && (
                                            <div className="mt-2 text-xs text-destructive bg-destructive/5 rounded p-2">{researchAgent.error}</div>
                                          )}
                                        </div>
                                      ) : (
                                        <>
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
                                        </>
                                      )}

                                      {draftingEmailId === id && emailAgent.isRunning ? (
                                        <div className="bg-card rounded-lg border border-violet-300/30 p-4">
                                          <div className="flex items-center justify-between mb-3">
                                            <div className="flex items-center gap-2">
                                              <div className="w-5 h-5 rounded bg-violet-100 flex items-center justify-center">
                                                <Mail className="w-3 h-3 text-violet-600" />
                                              </div>
                                              <h4 className="text-xs font-semibold text-violet-600 uppercase tracking-wider font-serif">Drafting Email — {firmName}</h4>
                                            </div>
                                            <button
                                              onClick={(e) => { e.stopPropagation(); emailAgent.stop(); setDraftingEmailId(null); }}
                                              className="flex items-center gap-1 px-2 py-1 text-[10px] text-destructive hover:bg-destructive/10 rounded transition-colors"
                                            >
                                              <StopCircle className="w-3 h-3" />
                                              Stop
                                            </button>
                                          </div>
                                          <InlineStepFeed steps={emailAgent.steps} isActive={true} />
                                        </div>
                                      ) : null}

                                      <ResearchSourcesPanel
                                        enrichmentStatus={enrichmentStatus}
                                        lastResearchedAt={lastResearchedAt}
                                        firmName={firmName}
                                        partnerLinkedin={partnerLinkedin}
                                        partnerTwitter={partnerTwitter}
                                        recentPosts={recentPosts}
                                        investmentThesis={investmentThesis}
                                        portfolioCompanies={portfolioCompanies}
                                      />
                                    </div>

                                    <div className="space-y-5">
                                      <div>
                                        <div className="flex items-center justify-between mb-3">
                                          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider font-serif">Quick Facts</h4>
                                          <button
                                            onClick={(e) => { e.stopPropagation(); setFactsModal(factsData); }}
                                            className="text-xs text-primary hover:underline flex items-center gap-1 font-medium"
                                          >
                                            <Maximize2 className="w-3 h-3" />
                                            View All
                                          </button>
                                        </div>
                                        <ul className="space-y-2 text-sm text-foreground/80">
                                          <li className="flex flex-col gap-1.5 border-b border-border pb-2">
                                            <span className="text-muted-foreground text-xs font-medium">Focus Areas</span>
                                            {focusAreas ? (
                                              <div className="flex flex-wrap gap-1">
                                                {focusAreas.split(/[,;]+/).map((area: string) => area.trim()).filter(Boolean).map((area: string, i: number) => (
                                                  <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
                                                    {area}
                                                  </span>
                                                ))}
                                              </div>
                                            ) : <span className="text-muted-foreground/40">—</span>}
                                          </li>
                                          <li className="flex flex-col gap-1.5 border-b border-border pb-2">
                                            <span className="text-muted-foreground text-xs font-medium">Portfolio</span>
                                            {portfolioCompanies ? (
                                              <div className="flex flex-wrap gap-1">
                                                {portfolioCompanies.split(/[,;]+/).map((c: string) => c.trim()).filter(Boolean).map((c: string, i: number) => (
                                                  <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-secondary text-foreground/70 border border-border">
                                                    {c}
                                                  </span>
                                                ))}
                                              </div>
                                            ) : <span className="text-muted-foreground/40">—</span>}
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Check Size</span>
                                            <span>{checkSizeMin && checkSizeMax ? `$${checkSizeMin}M – $${checkSizeMax}M` : (fundSize ? fundSize : "—")}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">Fund Size</span>
                                            <span>{fundSize || "—"}</span>
                                          </li>
                                          <li className="flex justify-between border-b border-border pb-2">
                                            <span className="text-muted-foreground">LinkedIn</span>
                                            {partnerLinkedin ? (
                                              <a href={partnerLinkedin} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-primary hover:underline flex items-center gap-1">View <ExternalLink className="w-3 h-3" /></a>
                                            ) : <span>—</span>}
                                          </li>
                                          {factsData.warmIntroPath && (
                                            <li className="flex flex-col gap-1 border-b border-border pb-2">
                                              <span className="text-muted-foreground text-xs font-medium">Warm Intro Path</span>
                                              <span className="text-xs text-foreground/80">{factsData.warmIntroPath}</span>
                                            </li>
                                          )}
                                          {factsData.teamOwner && (
                                            <li className="flex justify-between border-b border-border pb-2">
                                              <span className="text-muted-foreground">Team Owner</span>
                                              <span>{factsData.teamOwner}</span>
                                            </li>
                                          )}
                                          {factsData.notes && (
                                            <li className="flex flex-col gap-1">
                                              <span className="text-muted-foreground text-xs font-medium">Notes</span>
                                              <span className="text-xs text-foreground/80 leading-relaxed">{factsData.notes}</span>
                                            </li>
                                          )}
                                        </ul>
                                      </div>

                                      <div className="flex flex-col gap-2">
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setResearchingId(id);
                                            researchAgent.reset();
                                            researchAgent.run(
                                              "analyst",
                                              `Run the @deep-research skill flow for ${firmName}. Research their firm, partners, thesis, portfolio, LinkedIn and Twitter activity of partners, blog posts, and score their fit for Lyzr's Series B.`,
                                              () => {
                                                queryClient.invalidateQueries({ queryKey: ["/api/investors"] });
                                              }
                                            );
                                          }}
                                          disabled={researchAgent.isRunning || emailAgent.isRunning}
                                          className="w-full flex items-center justify-center gap-2 bg-secondary hover:bg-secondary/80 disabled:opacity-50 text-foreground py-2 rounded-lg transition-colors border border-border text-sm font-medium"
                                        >
                                          <Zap className="w-4 h-4 text-warning" />
                                          {researchingId === id && researchAgent.isRunning ? "Researching..." : "Run Deep Research"}
                                        </button>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setDraftingEmailId(id);
                                            emailAgent.reset();
                                            emailAgent.run(
                                              "peter",
                                              `Draft a personalized outreach email to ${partnerName || "the lead partner"} at ${firmName}. Use their investment thesis, recent LinkedIn activity, Twitter posts, blog posts, and recent talks to craft a compelling pitch for Lyzr's Series B. Save the draft email to the database.`,
                                              () => {
                                                queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
                                                setTimeout(() => navigate("/campaigns"), 1500);
                                              }
                                            );
                                          }}
                                          disabled={researchAgent.isRunning || emailAgent.isRunning}
                                          className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground py-2 rounded-lg transition-colors shadow-sm text-sm font-medium"
                                        >
                                          <Mail className="w-4 h-4" />
                                          {draftingEmailId === id && emailAgent.isRunning ? "Drafting..." : "Draft Email"}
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

      <AnimatePresence>
        {factsModal && <QuickFactsModal data={factsModal} onClose={() => setFactsModal(null)} />}
      </AnimatePresence>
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

function ResearchSourcesPanel({
  enrichmentStatus,
  lastResearchedAt,
  firmName,
  partnerLinkedin,
  partnerTwitter,
  recentPosts,
  investmentThesis,
  portfolioCompanies,
}: {
  enrichmentStatus: string;
  lastResearchedAt: string | null;
  firmName: string;
  partnerLinkedin: string | null;
  partnerTwitter: string | null;
  recentPosts: string | null;
  investmentThesis: string | null;
  portfolioCompanies: string | null;
}) {
  const sources = [
    { label: "Firm Website", icon: Globe, fetched: !!investmentThesis, detail: `${firmName} official site`, url: null as string | null },
    { label: "Google Search", icon: Search, fetched: !!investmentThesis || !!portfolioCompanies, detail: "Firm profile, news, portfolio", url: null as string | null },
    { label: "Crunchbase / PitchBook", icon: Database, fetched: !!portfolioCompanies, detail: "Funding rounds, portfolio data", url: null as string | null },
    { label: "LinkedIn", icon: ExternalLink, fetched: !!partnerLinkedin, detail: partnerLinkedin || "Partner profile", url: partnerLinkedin && /^https?:\/\//i.test(partnerLinkedin) ? partnerLinkedin : null },
    { label: "Twitter / X", icon: ExternalLink, fetched: !!partnerTwitter, detail: partnerTwitter || "Social signals", url: partnerTwitter && /^https?:\/\//i.test(partnerTwitter) ? partnerTwitter : null },
    { label: "Blog Posts & Talks", icon: Sparkles, fetched: !!recentPosts, detail: recentPosts ? "Recent content found" : "Thesis articles, talks", url: null as string | null },
  ];

  const fetchedCount = sources.filter(s => s.fetched).length;
  const isComplete = enrichmentStatus === "complete";
  const isPending = enrichmentStatus === "pending";

  return (
    <div className="bg-card rounded-lg border border-border p-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-semibold text-primary uppercase tracking-wider font-serif">Research Sources</h4>
        <div className="flex items-center gap-2">
          {lastResearchedAt && (
            <span className="text-[10px] text-muted-foreground">
              Last: {new Date(lastResearchedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
          )}
          <span className={cn(
            "text-[10px] px-2 py-0.5 rounded-full font-semibold",
            isComplete ? "bg-success/10 text-success" : isPending ? "bg-secondary text-muted-foreground" : "bg-warning/10 text-warning"
          )}>
            {fetchedCount}/{sources.length} sources
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {sources.map((src, i) => {
          const inner = (
            <>
              {src.fetched ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />
              ) : isPending ? (
                <div className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground/30 shrink-0" />
              ) : (
                <Loader2 className="w-3.5 h-3.5 text-warning animate-spin shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span className={cn("font-medium block", src.fetched ? "text-foreground" : "text-muted-foreground")}>{src.label}</span>
                <span className="text-[10px] text-muted-foreground/70 truncate block">{src.detail}</span>
              </div>
              {src.url && src.fetched && (
                <ExternalLink className="w-3 h-3 text-primary shrink-0" />
              )}
            </>
          );

          if (src.url && src.fetched) {
            return (
              <a
                key={i}
                href={src.url}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-all",
                  "border-success/20 bg-success/5 hover:bg-success/10 hover:border-success/40 cursor-pointer"
                )}
              >
                {inner}
              </a>
            );
          }

          return (
            <div
              key={i}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-md border text-xs transition-all",
                src.fetched
                  ? "border-success/20 bg-success/5"
                  : "border-border bg-secondary/30"
              )}
            >
              {inner}
            </div>
          );
        })}
      </div>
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
