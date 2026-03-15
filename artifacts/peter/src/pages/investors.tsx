import React, { useState } from "react";
import { useListInvestors } from "@workspace/api-client-react";
import { Search, Filter, ChevronDown, ChevronUp, ExternalLink, Mail, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export default function Investors() {
  const { data: investors, isLoading } = useListInvestors();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const filteredInvestors = investors?.filter(inv => 
    inv.firmName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    inv.partnerName.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Investor Database</h1>
          <p className="text-muted-foreground mt-1">Analyzed targets and outreach tracking.</p>
        </div>
        
        <div className="flex gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input 
              type="text" 
              placeholder="Search firm or partner..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-card border border-white/10 rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary w-full md:w-64 transition-all"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-white/10 bg-card hover:bg-white/5 text-white text-sm font-medium transition-colors">
            <Filter className="w-4 h-4" />
            Filter
          </button>
        </div>
      </div>

      <div className="glass rounded-xl overflow-hidden border border-white/10 shadow-xl shadow-black/20">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-black/40 border-b border-white/5">
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Firm / Partner</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tier</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Fit Score</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Research</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Outreach</th>
                <th className="p-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">Loading database...</td>
                </tr>
              ) : filteredInvestors.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">No investors found.</td>
                </tr>
              ) : (
                filteredInvestors.map((inv) => (
                  <React.Fragment key={inv.id}>
                    <tr 
                      className={cn(
                        "hover:bg-white/[0.02] transition-colors cursor-pointer group",
                        expandedId === inv.id ? "bg-white/[0.02]" : ""
                      )}
                      onClick={() => setExpandedId(expandedId === inv.id ? null : inv.id)}
                    >
                      <td className="p-4">
                        <div className="font-semibold text-white">{inv.firmName}</div>
                        <div className="text-sm text-muted-foreground mt-0.5">{inv.partnerName} <span className="text-white/30 text-xs">({inv.partnerTitle})</span></div>
                      </td>
                      <td className="p-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-white/10 text-white/80 border border-white/10">
                          Tier {inv.firmTier}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-medium text-white">{inv.lyzrFitScore || 0}</span>
                          <div className="w-24 h-1.5 bg-black/50 rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full rounded-full",
                                (inv.lyzrFitScore || 0) >= 80 ? "bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]" : 
                                (inv.lyzrFitScore || 0) >= 60 ? "bg-yellow-500" : "bg-red-500"
                              )}
                              style={{ width: `${inv.lyzrFitScore || 0}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <StatusBadge status={inv.researchStatus} />
                      </td>
                      <td className="p-4">
                        <StatusBadge status={inv.outreachStatus} />
                      </td>
                      <td className="p-4 text-right">
                        <div className="p-1.5 rounded bg-white/5 text-muted-foreground group-hover:text-white transition-colors inline-block">
                          {expandedId === inv.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </div>
                      </td>
                    </tr>
                    
                    <AnimatePresence>
                      {expandedId === inv.id && (
                        <tr className="bg-black/20">
                          <td colSpan={6} className="p-0">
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
                                      {inv.investmentThesis || "No thesis extracted yet."}
                                    </p>
                                  </div>
                                  <div>
                                    <h4 className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">Fit Rationale</h4>
                                    <p className="text-sm text-white/90 leading-relaxed bg-card p-4 rounded-lg border border-white/5 border-l-4 border-l-primary">
                                      {inv.fitRationale || "Pending scoring."}
                                    </p>
                                  </div>
                                </div>
                                
                                <div className="space-y-6">
                                  <div>
                                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Quick Facts</h4>
                                    <ul className="space-y-2 text-sm text-white/80">
                                      <li className="flex justify-between border-b border-white/5 pb-2">
                                        <span className="text-muted-foreground">Focus Areas</span>
                                        <span className="text-right truncate max-w-[150px]">{inv.focusAreas || '-'}</span>
                                      </li>
                                      <li className="flex justify-between border-b border-white/5 pb-2">
                                        <span className="text-muted-foreground">Portfolio</span>
                                        <span className="text-right truncate max-w-[150px]">{inv.portfolioCompanies || '-'}</span>
                                      </li>
                                      <li className="flex justify-between border-b border-white/5 pb-2">
                                        <span className="text-muted-foreground">LinkedIn</span>
                                        {inv.partnerLinkedin ? (
                                          <a href={inv.partnerLinkedin} target="_blank" rel="noreferrer" className="text-primary hover:underline flex items-center gap-1">View <ExternalLink className="w-3 h-3"/></a>
                                        ) : <span>-</span>}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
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
