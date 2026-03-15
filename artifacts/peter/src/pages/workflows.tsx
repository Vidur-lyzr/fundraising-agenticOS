import React, { useState, useEffect, useCallback } from "react";
import { Play, Pause, Clock, Workflow, RotateCcw, ChevronDown, ChevronUp, Loader2, Settings, ArrowRight, Zap } from "lucide-react";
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

function SkillFlowDiagram({ steps, flowName }: { steps: { skill: string; prompt: string }[]; flowName: string }) {
  return (
    <div className="py-4">
      <div className="flex items-center gap-2 mb-4">
        <Workflow className="w-4 h-4 text-primary" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">@{flowName} — Skill Pipeline</span>
        <span className="text-[10px] text-muted-foreground">({steps.length} steps)</span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="flex items-center gap-0 min-w-max">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-9 h-9 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center shrink-0"
          >
            <Play className="w-3.5 h-3.5 text-primary ml-0.5" />
          </motion.div>

          {steps.map((step, i) => {
            const promptPreview = step.prompt.trim().split("\n")[0].slice(0, 60);
            return (
              <React.Fragment key={i}>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.06 }}
                  className="flex items-center shrink-0"
                >
                  <div className="w-6 h-px bg-[#8B7355]" />
                  <ArrowRight className="w-3 h-3 text-[#8B7355] -ml-1.5" />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06 + 0.03 }}
                  className="shrink-0 w-[180px] rounded-lg border border-[#C4A882] bg-[#F5EDE0] hover:bg-[#EDE3D1] transition-colors overflow-hidden"
                >
                  <div className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold bg-[#8B7355] text-white shrink-0">{i + 1}</span>
                      <span className="font-semibold text-xs text-[#3C2A14] truncate">{formatSkillName(step.skill)}</span>
                    </div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#E8DBC8] text-[#6B5B4A] font-mono inline-block mb-1">{step.skill}</span>
                    <p className="text-[10px] text-[#8B7355] leading-snug line-clamp-2">{promptPreview}{step.prompt.length > 60 ? "..." : ""}</p>
                  </div>
                </motion.div>
              </React.Fragment>
            );
          })}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: steps.length * 0.06 + 0.03 }}
            className="flex items-center shrink-0"
          >
            <div className="w-6 h-px bg-[#8B7355]" />
            <ArrowRight className="w-3 h-3 text-[#8B7355] -ml-1.5" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: steps.length * 0.06 + 0.06 }}
            className="flex flex-col items-center shrink-0"
          >
            <div className="w-9 h-9 rounded-full bg-success/10 border-2 border-success/30 flex items-center justify-center">
              <div className="w-3 h-3 rounded-sm bg-success" />
            </div>
            <span className="text-[9px] text-muted-foreground mt-1 font-medium">Done</span>
          </motion.div>
        </div>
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
  const [togglingId, setTogglingId] = useState<string | null>(null);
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
    setTogglingId(id);
    try {
      const res = await fetch(`${API_BASE}/schedules/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) throw new Error();
      setSchedules(prev => prev.map(s => s.id === id ? { ...s, enabled } : s));
      toast({ title: enabled ? "Scheduler Enabled" : "Scheduler Disabled", description: `${formatScheduleId(id)} scheduler is now ${enabled ? "active — will run on schedule" : "paused — manual runs only"}.` });
    } catch {
      toast({ variant: "destructive", title: "Failed", description: "Could not update scheduler status." });
    } finally {
      setTogglingId(null);
    }
  };

  const saveCron = async (scheduleId: string) => {
    try {
      const res = await fetch(`${API_BASE}/schedules/${scheduleId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cron: cronInput }),
      });
      if (res.ok) {
        setSchedules(prev => prev.map(s => s.id === scheduleId ? { ...s, cron: cronInput } : s));
        toast({ title: "Schedule Updated", description: `Cron set to ${cronInput}` });
      } else {
        toast({ variant: "destructive", title: "Failed", description: "Could not update schedule." });
      }
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Network error updating schedule." });
    }
    setEditingCron(null);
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

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading skillflows...</div>;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Skillflows</h1>
        <p className="text-muted-foreground mt-1">Manage automated skill flows. All schedulers are paused by default — enable them when ready.</p>
      </div>

      <div className="space-y-3">
        {schedules.map(schedule => {
          const flow = matchedWorkflow(schedule.id);
          const isExpanded = expandedId === schedule.id;
          const isRunning = runningId === schedule.id;
          const isToggling = togglingId === schedule.id;

          return (
            <div key={schedule.id} className="glass rounded-xl overflow-hidden">
              <div className="p-5 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Workflow className="w-4 h-4 text-primary" />
                    <span className="font-serif font-semibold text-foreground">{formatScheduleId(schedule.id)}</span>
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
                            onKeyDown={e => e.key === "Enter" && saveCron(schedule.id)}
                            className="bg-background border border-border rounded px-2 py-1 text-xs font-mono w-28 focus:outline-none focus:border-primary"
                            placeholder="0 9 * * *"
                            autoFocus
                          />
                          <button onClick={() => saveCron(schedule.id)} className="text-xs text-primary font-medium hover:underline">Save</button>
                          <button onClick={() => setEditingCron(null)} className="text-xs text-muted-foreground hover:underline">Cancel</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingCron(schedule.id); setCronInput(schedule.cron); }}
                          className="font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 group"
                        >
                          {schedule.cron} <span className="text-muted-foreground/50">({cronToHuman(schedule.cron)})</span>
                          <Settings className="w-3 h-3 ml-1 opacity-0 group-hover:opacity-100 transition-opacity" />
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

                <div className="flex items-center gap-3 shrink-0">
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

                  <div className="flex flex-col items-center gap-0.5">
                    <button
                      onClick={() => toggleSchedule(schedule.id, !schedule.enabled)}
                      disabled={isToggling}
                      className={cn(
                        "relative w-10 h-[22px] rounded-full transition-colors duration-200 focus:outline-none",
                        schedule.enabled ? "bg-success" : "bg-border"
                      )}
                    >
                      <span className={cn(
                        "absolute top-[2px] left-[2px] w-[18px] h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200",
                        schedule.enabled ? "translate-x-[18px]" : "translate-x-0"
                      )} />
                    </button>
                    <span className={cn(
                      "text-[8px] font-semibold uppercase tracking-wider",
                      schedule.enabled ? "text-success" : "text-muted-foreground/60"
                    )}>
                      {schedule.enabled ? "Auto" : "Off"}
                    </span>
                  </div>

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
