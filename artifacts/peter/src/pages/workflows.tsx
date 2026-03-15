import React, { useState, useEffect, useCallback } from "react";
import { Play, Pause, Clock, Workflow, RotateCcw, ChevronDown, ChevronUp, Loader2, Settings, ArrowDown, Zap } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

interface Schedule {
  id: string;
  prompt: string;
  cron: string;
  mode: string;
  enabled: boolean;
  lastRunAt?: string;
  lastResult?: string;
}

interface WorkflowDef {
  name: string;
  description: string;
  filePath: string;
  type?: string;
  steps?: { skill: string; prompt: string }[];
}

const SKILL_COLORS: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  "populate-database": { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-800", icon: "text-emerald-500" },
  "research-vc-firm": { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-800", icon: "text-blue-500" },
  "score-fit": { bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-800", icon: "text-amber-500" },
  "read-database": { bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-800", icon: "text-violet-500" },
  "build-investment-memo": { bg: "bg-rose-50", border: "border-rose-200", text: "text-rose-800", icon: "text-rose-500" },
  "craft-opening-email": { bg: "bg-cyan-50", border: "border-cyan-200", text: "text-cyan-800", icon: "text-cyan-500" },
  "craft-followup": { bg: "bg-indigo-50", border: "border-indigo-200", text: "text-indigo-800", icon: "text-indigo-500" },
};

const DEFAULT_SKILL_COLOR = { bg: "bg-secondary", border: "border-border", text: "text-foreground", icon: "text-primary" };

function SkillFlowDiagram({ steps, flowName }: { steps: { skill: string; prompt: string }[]; flowName: string }) {
  return (
    <div className="py-4">
      <div className="flex items-center gap-2 mb-5">
        <Workflow className="w-4 h-4 text-primary" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">@{flowName} — Visual Pipeline</span>
        <span className="text-[10px] text-muted-foreground">({steps.length} steps)</span>
      </div>

      <div className="flex flex-col items-center gap-0">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-10 h-10 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center"
        >
          <Play className="w-4 h-4 text-primary ml-0.5" />
        </motion.div>

        {steps.map((step, i) => {
          const colors = SKILL_COLORS[step.skill] || DEFAULT_SKILL_COLOR;
          const promptPreview = step.prompt.trim().split("\n")[0].slice(0, 80);

          return (
            <React.Fragment key={i}>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.08 }}
                className="flex flex-col items-center"
              >
                <div className="w-px h-5 bg-border" />
                <ArrowDown className="w-3.5 h-3.5 text-border -my-1" />
                <div className="w-px h-2 bg-border" />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 + 0.04 }}
                className={cn(
                  "w-full max-w-xl rounded-lg border-2 overflow-hidden transition-all hover:shadow-md",
                  colors.border, colors.bg
                )}
              >
                <div className="px-4 py-3 flex items-start gap-3">
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm border",
                    colors.border, "bg-white/60"
                  )}>
                    <span className={colors.text}>{i + 1}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Zap className={cn("w-3.5 h-3.5", colors.icon)} />
                      <span className={cn("font-semibold text-sm", colors.text)}>{formatSkillName(step.skill)}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/80 border border-current/10 text-muted-foreground font-mono">{step.skill}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">{promptPreview}{step.prompt.length > 80 ? "..." : ""}</p>
                  </div>
                </div>
              </motion.div>
            </React.Fragment>
          );
        })}

        <div className="flex flex-col items-center">
          <div className="w-px h-5 bg-border" />
          <ArrowDown className="w-3.5 h-3.5 text-border -my-1" />
          <div className="w-px h-2 bg-border" />
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: steps.length * 0.08 + 0.1 }}
          className="w-10 h-10 rounded-full bg-success/10 border-2 border-success/30 flex items-center justify-center"
        >
          <div className="w-3 h-3 rounded-sm bg-success" />
        </motion.div>
        <span className="text-[10px] text-muted-foreground mt-1 font-medium">Complete</span>
      </div>
    </div>
  );
}

export default function Workflows() {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowDef[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [editingCron, setEditingCron] = useState<string | null>(null);
  const [cronInput, setCronInput] = useState("");
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [sRes, wRes] = await Promise.all([
        fetch(`${API_BASE}/schedules`),
        fetch(`${API_BASE}/workflows/analyst`)
      ]);
      setSchedules(await sRes.json());
      setWorkflows(await wRes.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const toggleSchedule = async (id: string, enabled: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/schedules/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) throw new Error();
      setSchedules(prev => prev.map(s => s.id === id ? { ...s, enabled } : s));
      toast({ title: enabled ? "Workflow Enabled" : "Workflow Paused", description: `${formatScheduleId(id)} is now ${enabled ? "active" : "paused"}.` });
    } catch {
      toast({ variant: "destructive", title: "Failed", description: "Could not update workflow status." });
    }
  };

  const runNow = async (schedule: Schedule) => {
    setRunningId(schedule.id);
    toast({ title: "Running...", description: `Executing ${formatScheduleId(schedule.id)} now.` });
    try {
      const res = await fetch(`${API_BASE}/agent/analyst/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: schedule.prompt }),
      });
      if (res.ok) {
        toast({ title: "Complete", description: `${formatScheduleId(schedule.id)} finished.` });
      } else {
        toast({ variant: "destructive", title: "Error", description: "Workflow returned an error." });
      }
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Workflow execution failed." });
    } finally { setRunningId(null); }
  };

  const matchedWorkflow = (scheduleId: string): WorkflowDef | undefined => {
    const flowRef = schedules.find(s => s.id === scheduleId)?.prompt.match(/@([a-z-]+)/)?.[1];
    return workflows.find(w => w.name === flowRef);
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading workflows...</div>;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Workflows</h1>
        <p className="text-muted-foreground mt-1">Manage automated skill flows. All workflows are paused by default — enable them when ready.</p>
      </div>

      <div className="space-y-3">
        {schedules.map(schedule => {
          const flow = matchedWorkflow(schedule.id);
          const isExpanded = expandedId === schedule.id;
          const isRunning = runningId === schedule.id;

          return (
            <div key={schedule.id} className="glass rounded-xl overflow-hidden">
              <div className="p-5 flex items-start gap-4">
                <button
                  onClick={() => toggleSchedule(schedule.id, !schedule.enabled)}
                  className={cn(
                    "p-2.5 rounded-lg border transition-colors shrink-0 mt-0.5",
                    schedule.enabled
                      ? "bg-success/10 border-success/20 text-success hover:bg-success/20"
                      : "bg-secondary border-border text-muted-foreground hover:bg-secondary/80"
                  )}
                >
                  {schedule.enabled ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Workflow className="w-4 h-4 text-primary" />
                    <span className="font-serif font-semibold text-foreground">{formatScheduleId(schedule.id)}</span>
                    <span className={cn(
                      "text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider",
                      schedule.enabled ? "bg-success/10 text-success border border-success/20" : "bg-secondary text-muted-foreground border border-border"
                    )}>
                      {schedule.enabled ? "Active" : "Paused"}
                    </span>
                    {flow?.type === "flow" && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold uppercase tracking-wider">
                        Skill Flow
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{flow?.description || schedule.prompt.slice(0, 120)}</p>

                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                      {editingCron === schedule.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={cronInput}
                            onChange={e => setCronInput(e.target.value)}
                            className="bg-background border border-border rounded px-2 py-1 text-xs font-mono w-28 focus:outline-none focus:border-primary"
                            placeholder="0 9 * * *"
                          />
                          <button onClick={async () => {
                            try {
                              const res = await fetch(`${API_BASE}/schedules/${schedule.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ cron: cronInput }),
                              });
                              if (res.ok) {
                                setSchedules(prev => prev.map(s => s.id === schedule.id ? { ...s, cron: cronInput } : s));
                                toast({ title: "Schedule Updated", description: `Cron set to ${cronInput}` });
                              } else {
                                toast({ variant: "destructive", title: "Failed", description: "Could not update schedule." });
                              }
                            } catch {
                              toast({ variant: "destructive", title: "Error", description: "Network error updating schedule." });
                            }
                            setEditingCron(null);
                          }} className="text-xs text-primary font-medium hover:underline">Save</button>
                          <button onClick={() => setEditingCron(null)} className="text-xs text-muted-foreground hover:underline">Cancel</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingCron(schedule.id); setCronInput(schedule.cron); }}
                          className="font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
                        >
                          {schedule.cron} <span className="text-muted-foreground/50">({cronToHuman(schedule.cron)})</span>
                          <Settings className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100" />
                        </button>
                      )}
                    </div>

                    {schedule.lastRunAt && (
                      <span className="text-xs text-muted-foreground/60">
                        Last: {format(new Date(schedule.lastRunAt), "MMM d, HH:mm")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => runNow(schedule)}
                    disabled={isRunning}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors border",
                      isRunning
                        ? "bg-secondary border-border text-muted-foreground"
                        : "bg-primary/10 border-primary/20 text-primary hover:bg-primary/20"
                    )}
                  >
                    {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    {isRunning ? "Running..." : "Run Now"}
                  </button>
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : schedule.id)}
                    className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isExpanded && flow?.steps && (
                <div className="border-t border-border bg-secondary/10 px-5 py-2">
                  <SkillFlowDiagram steps={flow.steps} flowName={flow.name} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {workflows.length > 0 && (
        <div className="glass rounded-xl p-5">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Available Skill Flows</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {workflows.filter(w => w.type === "flow").map(w => (
              <div key={w.name} className="bg-secondary/50 rounded-lg p-4 border border-border">
                <div className="flex items-center gap-2 mb-1">
                  <Workflow className="w-4 h-4 text-primary" />
                  <span className="font-medium text-foreground text-sm">@{w.name}</span>
                  <span className="text-[10px] text-muted-foreground">{w.steps?.length || 0} steps</span>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{w.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function formatScheduleId(id: string): string {
  return id.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function formatSkillName(name: string): string {
  return name.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function cronToHuman(cron: string): string {
  const parts = cron.split(" ");
  if (parts.length !== 5) return cron;
  const [min, hour, , , dow] = parts;
  if (dow === "1") return `Mon ${hour}:${min.padStart(2, "0")}`;
  return `Daily ${hour}:${min.padStart(2, "0")}`;
}
