import React, { useState, useEffect, useCallback } from "react";
import {
  Play, Pause, Clock, Workflow, RotateCcw, ChevronDown, ChevronUp, Loader2,
  Settings, ArrowRight, Zap, Plus, Trash2, BookOpen, X, Save, AlertCircle,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

type Tab = "flows" | "schedulers" | "skills";

interface SkillFlowStep {
  skill: string;
  prompt: string;
  channel?: string;
}

interface WorkflowDef {
  name: string;
  description: string;
  filePath: string;
  format: "yaml" | "markdown";
  type?: "flow" | "basic";
  steps?: SkillFlowStep[];
}

interface Schedule {
  id: string;
  prompt: string;
  cron: string;
  mode: "repeat" | "once";
  runAt?: string;
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
  lastResult?: string;
}

interface SkillMeta {
  name: string;
  description: string;
  directory: string;
  filePath: string;
}

function SkillFlowDiagram({ steps, flowName }: { steps: SkillFlowStep[]; flowName: string }) {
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
                    {step.channel && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-mono inline-block mb-1 ml-1">#{step.channel}</span>
                    )}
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

function FlowEditor({ 
  analystSkills, peterSkills, onSave, onCancel, initial 
}: { 
  analystSkills: SkillMeta[];
  peterSkills: SkillMeta[];
  onSave: (flow: { name: string; description: string; steps: SkillFlowStep[]; agent: string }) => void;
  onCancel: () => void;
  initial?: WorkflowDef & { agent: string };
}) {
  const [name, setName] = useState(initial?.name || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [agent, setAgent] = useState<"analyst" | "peter">(initial?.agent as any || "analyst");
  const [steps, setSteps] = useState<SkillFlowStep[]>(initial?.steps || [{ skill: "", prompt: "" }]);

  const agentSkills = agent === "analyst" ? analystSkills : peterSkills;

  const addStep = () => setSteps(prev => [...prev, { skill: "", prompt: "" }]);
  const removeStep = (i: number) => setSteps(prev => prev.filter((_, idx) => idx !== i));
  const updateStep = (i: number, field: keyof SkillFlowStep, value: string) => {
    setSteps(prev => prev.map((s, idx) => idx === i ? { ...s, [field]: value } : s));
  };

  const valid = name.match(/^[a-z0-9]+(-[a-z0-9]+)*$/) && steps.length > 0 && steps.every(s => s.skill && s.prompt);

  return (
    <div className="glass rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif font-semibold text-foreground">{initial ? "Edit Skill Flow" : "New Skill Flow"}</h3>
        <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"><X className="w-4 h-4" /></button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-xs text-muted-foreground font-medium block mb-1">Name (kebab-case)</label>
          <input
            value={name}
            onChange={e => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="my-flow-name"
            disabled={!!initial}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary disabled:opacity-50"
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground font-medium block mb-1">Agent</label>
          <select
            value={agent}
            onChange={e => setAgent(e.target.value as any)}
            disabled={!!initial}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
          >
            <option value="analyst">Analyst</option>
            <option value="peter">Peter</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs text-muted-foreground font-medium block mb-1">Description</label>
        <input
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="What this flow does..."
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
        />
      </div>

      <div className="space-y-3">
        <label className="text-xs text-muted-foreground font-medium block">Steps</label>
        {steps.map((step, i) => (
          <div key={i} className="bg-secondary/30 rounded-lg p-3 border border-border/50">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold bg-[#8B7355] text-white shrink-0">{i + 1}</span>
              <select
                value={step.skill}
                onChange={e => updateStep(i, "skill", e.target.value)}
                className="flex-1 bg-background border border-border rounded px-2 py-1.5 text-xs font-mono focus:outline-none focus:border-primary"
              >
                <option value="">Select skill...</option>
                {agentSkills.map(s => (
                  <option key={s.name} value={s.name}>{s.name} — {s.description.slice(0, 60)}</option>
                ))}
              </select>
              {steps.length > 1 && (
                <button onClick={() => removeStep(i)} className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
            <textarea
              value={step.prompt}
              onChange={e => updateStep(i, "prompt", e.target.value)}
              placeholder="Prompt for this step..."
              rows={3}
              className="w-full bg-background border border-border rounded px-2 py-1.5 text-xs focus:outline-none focus:border-primary resize-none"
            />
          </div>
        ))}
        <button onClick={addStep} className="flex items-center gap-1 text-xs text-primary hover:underline">
          <Plus className="w-3 h-3" /> Add Step
        </button>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground">Cancel</button>
        <button
          onClick={() => valid && onSave({ name, description, steps, agent })}
          disabled={!valid}
          className={cn(
            "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
            valid ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-secondary text-muted-foreground cursor-not-allowed"
          )}
        >
          <Save className="w-3.5 h-3.5" /> Save Flow
        </button>
      </div>
    </div>
  );
}

function ScheduleEditor({
  onSave, onCancel,
}: {
  onSave: (schedule: { id: string; prompt: string; cron: string; mode: string }) => void;
  onCancel: () => void;
}) {
  const [id, setId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [cron, setCron] = useState("0 9 * * *");
  const [mode, setMode] = useState("repeat");

  const valid = id.match(/^[a-z0-9]+(-[a-z0-9]+)*$/) && prompt.trim() && cron.trim();

  return (
    <div className="glass rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-serif font-semibold text-foreground">New Schedule</h3>
        <button onClick={onCancel} className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"><X className="w-4 h-4" /></button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="text-xs text-muted-foreground font-medium block mb-1">ID (kebab-case)</label>
          <input
            value={id}
            onChange={e => setId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="daily-research"
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground font-medium block mb-1">Cron Expression</label>
          <input
            value={cron}
            onChange={e => setCron(e.target.value)}
            placeholder="0 9 * * *"
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-primary"
          />
        </div>
        <div>
          <label className="text-xs text-muted-foreground font-medium block mb-1">Mode</label>
          <select
            value={mode}
            onChange={e => setMode(e.target.value)}
            className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
          >
            <option value="repeat">Repeat</option>
            <option value="once">Once</option>
          </select>
        </div>
      </div>

      <div>
        <label className="text-xs text-muted-foreground font-medium block mb-1">Prompt</label>
        <textarea
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          placeholder="Run @deep-research for new investors..."
          rows={3}
          className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary resize-none"
        />
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <button onClick={onCancel} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground">Cancel</button>
        <button
          onClick={() => valid && onSave({ id, prompt, cron, mode })}
          disabled={!valid}
          className={cn(
            "flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors",
            valid ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-secondary text-muted-foreground cursor-not-allowed"
          )}
        >
          <Save className="w-3.5 h-3.5" /> Create Schedule
        </button>
      </div>
    </div>
  );
}

export default function Workflows() {
  const [tab, setTab] = useState<Tab>("flows");
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [analystFlows, setAnalystFlows] = useState<WorkflowDef[]>([]);
  const [peterFlows, setPeterFlows] = useState<WorkflowDef[]>([]);
  const [analystSkills, setAnalystSkills] = useState<SkillMeta[]>([]);
  const [peterSkills, setPeterSkills] = useState<SkillMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [editingCron, setEditingCron] = useState<string | null>(null);
  const [cronInput, setCronInput] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showFlowEditor, setShowFlowEditor] = useState(false);
  const [editingFlow, setEditingFlow] = useState<(WorkflowDef & { agent: string }) | null>(null);
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);
  const [deletingFlow, setDeletingFlow] = useState<string | null>(null);
  const [deletingSchedule, setDeletingSchedule] = useState<string | null>(null);
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const [sRes, aRes, pRes, asRes, psRes] = await Promise.all([
        fetch(`${API_BASE}/schedules`),
        fetch(`${API_BASE}/workflows/analyst`),
        fetch(`${API_BASE}/workflows/peter`),
        fetch(`${API_BASE}/skills/analyst`),
        fetch(`${API_BASE}/skills/peter`),
      ]);
      setSchedules(await sRes.json());
      setAnalystFlows(await aRes.json());
      setPeterFlows(await pRes.json());
      setAnalystSkills(await asRes.json());
      setPeterSkills(await psRes.json());
    } catch {} finally { setLoading(false); }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const allFlows = [
    ...analystFlows.filter(f => f.type === "flow").map(f => ({ ...f, agent: "analyst" })),
    ...peterFlows.filter(f => f.type === "flow").map(f => ({ ...f, agent: "peter" })),
  ];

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
      toast({ title: enabled ? "Scheduler Enabled" : "Scheduler Disabled", description: `${formatScheduleId(id)} is now ${enabled ? "active" : "paused"}.` });
    } catch {
      toast({ variant: "destructive", title: "Failed", description: "Could not update scheduler status." });
    } finally { setTogglingId(null); }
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
      toast({ variant: "destructive", title: "Error", description: "Network error." });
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

  const handleSaveFlow = async (flow: { name: string; description: string; steps: SkillFlowStep[]; agent: string }) => {
    try {
      const res = await fetch(`${API_BASE}/workflows/${flow.agent}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: flow.name, description: flow.description, steps: flow.steps }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      toast({ title: "Skill Flow Saved", description: `@${flow.name} saved to ${flow.agent} agent.` });
      setShowFlowEditor(false);
      setEditingFlow(null);
      loadData();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message || "Failed to save flow." });
    }
  };

  const handleDeleteFlow = async (agent: string, name: string) => {
    setDeletingFlow(name);
    try {
      const res = await fetch(`${API_BASE}/workflows/${agent}/${name}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast({ title: "Flow Deleted", description: `@${name} removed.` });
      loadData();
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete flow." });
    } finally { setDeletingFlow(null); }
  };

  const handleCreateSchedule = async (schedule: { id: string; prompt: string; cron: string; mode: string }) => {
    try {
      const res = await fetch(`${API_BASE}/schedules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...schedule, enabled: false }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
      toast({ title: "Schedule Created", description: `${formatScheduleId(schedule.id)} created (disabled by default).` });
      setShowScheduleEditor(false);
      loadData();
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: err.message || "Failed to create schedule." });
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    setDeletingSchedule(id);
    try {
      const res = await fetch(`${API_BASE}/schedules/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast({ title: "Schedule Deleted", description: `${formatScheduleId(id)} removed.` });
      loadData();
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete schedule." });
    } finally { setDeletingSchedule(null); }
  };

  const matchedWorkflow = (scheduleId: string): (WorkflowDef & { agent: string }) | undefined => {
    const schedule = schedules.find(s => s.id === scheduleId);
    const flowRef = schedule?.prompt.match(/@([a-z-]+)/)?.[1];
    if (!flowRef) return undefined;
    const aFlow = analystFlows.find(w => w.name === flowRef);
    if (aFlow) return { ...aFlow, agent: "analyst" };
    const pFlow = peterFlows.find(w => w.name === flowRef);
    if (pFlow) return { ...pFlow, agent: "peter" };
    return undefined;
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading skillflows...</div>;

  const allSkills = [
    ...analystSkills.map(s => ({ ...s, agent: "analyst" })),
    ...peterSkills.map(s => ({ ...s, agent: "peter" })),
  ];

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Skillflows</h1>
        <p className="text-muted-foreground mt-1">
          Multi-step skill pipelines, cron schedulers, and skills — all managed through gitclaw.
        </p>
      </div>

      <div className="flex gap-1 bg-secondary/50 rounded-xl p-1 w-fit">
        {([
          { id: "flows" as Tab, label: "Skill Flows", icon: Workflow, count: allFlows.length },
          { id: "schedulers" as Tab, label: "Schedulers", icon: Clock, count: schedules.length },
          { id: "skills" as Tab, label: "Skills", icon: BookOpen, count: allSkills.length },
        ]).map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              tab === t.id
                ? "bg-background text-foreground shadow-sm border border-border/50"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
            <span className={cn(
              "text-[10px] px-1.5 py-0.5 rounded-full",
              tab === t.id ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"
            )}>{t.count}</span>
          </button>
        ))}
      </div>

      {tab === "flows" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowFlowEditor(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Skill Flow
            </button>
          </div>

          <AnimatePresence>
            {(showFlowEditor || editingFlow) && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <FlowEditor
                  analystSkills={analystSkills}
                  peterSkills={peterSkills}
                  onSave={handleSaveFlow}
                  onCancel={() => { setShowFlowEditor(false); setEditingFlow(null); }}
                  initial={editingFlow || undefined}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {allFlows.length === 0 && !showFlowEditor && (
            <div className="glass rounded-xl p-8 text-center text-muted-foreground">
              <Workflow className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No skill flows defined yet. Create one to get started.</p>
            </div>
          )}

          {allFlows.map(flow => {
            const isExpanded = expandedId === `flow:${flow.name}`;
            return (
              <div key={`${flow.agent}:${flow.name}`} className="glass rounded-xl overflow-hidden">
                <div className="p-5 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Workflow className="w-4 h-4 text-primary" />
                      <span className="font-serif font-semibold text-foreground">@{flow.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold uppercase tracking-wider">
                        {flow.steps?.length || 0} Steps
                      </span>
                      <span className={cn(
                        "text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider",
                        flow.agent === "analyst" ? "bg-blue-500/10 text-blue-600 border border-blue-500/20" : "bg-amber-500/10 text-amber-700 border border-amber-500/20"
                      )}>
                        {flow.agent}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{flow.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-[10px] text-muted-foreground/60 font-mono">{flow.filePath}</span>
                      <span className="text-[10px] text-muted-foreground/60">·</span>
                      <span className="text-[10px] text-muted-foreground/60">{flow.format}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        try {
                          const res = await fetch(`${API_BASE}/workflows/${flow.agent}/${flow.name}`);
                          if (!res.ok) throw new Error();
                          const fullFlow = await res.json();
                          setEditingFlow({ ...flow, steps: fullFlow.steps, agent: flow.agent });
                        } catch {
                          setEditingFlow(flow);
                        }
                      }}
                      className="p-2 rounded-lg hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                      title="Edit flow"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteFlow(flow.agent, flow.name)}
                      disabled={deletingFlow === flow.name}
                      className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete flow"
                    >
                      {deletingFlow === flow.name ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : `flow:${flow.name}`)}
                      className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                {isExpanded && flow.steps && (
                  <div className="border-t border-border bg-secondary/10 px-5 py-2">
                    <SkillFlowDiagram steps={flow.steps} flowName={flow.name} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === "schedulers" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Cron-based schedulers that trigger prompts and skill flows. Managed via gitclaw's schedule-runner.
            </p>
            <button
              onClick={() => setShowScheduleEditor(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Schedule
            </button>
          </div>

          <AnimatePresence>
            {showScheduleEditor && (
              <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                <ScheduleEditor onSave={handleCreateSchedule} onCancel={() => setShowScheduleEditor(false)} />
              </motion.div>
            )}
          </AnimatePresence>

          {schedules.map(schedule => {
            const flow = matchedWorkflow(schedule.id);
            const isExpanded = expandedId === `sched:${schedule.id}`;
            const isRunning = runningId === schedule.id;
            const isToggling = togglingId === schedule.id;

            return (
              <div key={schedule.id} className="glass rounded-xl overflow-hidden">
                <div className="p-5 flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="w-4 h-4 text-primary" />
                      <span className="font-serif font-semibold text-foreground">{formatScheduleId(schedule.id)}</span>
                      {flow && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold uppercase tracking-wider">
                          → @{flow.name}
                        </span>
                      )}
                      <span className={cn(
                        "text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider",
                        schedule.mode === "once"
                          ? "bg-amber-500/10 text-amber-700 border border-amber-500/20"
                          : "bg-blue-500/10 text-blue-600 border border-blue-500/20"
                      )}>
                        {schedule.mode}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {flow?.description || schedule.prompt.slice(0, 120)}
                    </p>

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
                      {schedule.lastResult && (
                        <span className={cn(
                          "text-[10px] px-1.5 py-0.5 rounded",
                          schedule.lastResult === "success" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
                        )}>
                          {schedule.lastResult}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground/40">
                        Created {format(new Date(schedule.createdAt), "MMM d")}
                      </span>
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
                      onClick={() => handleDeleteSchedule(schedule.id)}
                      disabled={deletingSchedule === schedule.id}
                      className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete schedule"
                    >
                      {deletingSchedule === schedule.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </button>

                    {flow?.steps && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : `sched:${schedule.id}`)}
                        className="p-2 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    )}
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
      )}

      {tab === "skills" && (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Available skills from agents/{"{agent}"}/skills/ — discovered by gitclaw's discoverSkills(). These are the building blocks used in skill flows.
          </p>

          {["analyst", "peter"].map(agentName => {
            const skills = agentName === "analyst" ? analystSkills : peterSkills;
            if (skills.length === 0) return null;
            return (
              <div key={agentName}>
                <div className="flex items-center gap-2 mb-3">
                  <span className={cn(
                    "text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider",
                    agentName === "analyst" ? "bg-blue-500/10 text-blue-600 border border-blue-500/20" : "bg-amber-500/10 text-amber-700 border border-amber-500/20"
                  )}>
                    {agentName} Agent
                  </span>
                  <span className="text-xs text-muted-foreground">{skills.length} skills</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {skills.map(skill => (
                    <div key={`${agentName}:${skill.name}`} className="glass rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-1.5">
                        <BookOpen className="w-4 h-4 text-primary" />
                        <span className="font-medium text-sm text-foreground">{formatSkillName(skill.name)}</span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground inline-block mb-1.5">{skill.name}</span>
                      <p className="text-xs text-muted-foreground line-clamp-2">{skill.description}</p>
                      <span className="text-[10px] text-muted-foreground/40 mt-1 block">{skill.filePath}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="glass rounded-xl p-4">
        <p className="text-[10px] text-muted-foreground/60 leading-relaxed">
          <strong>Powered by gitclaw 1.1.0</strong> — Skill flows use <code className="text-[10px]">saveFlowDefinition()</code> / <code className="text-[10px]">loadFlowDefinition()</code> / <code className="text-[10px]">deleteFlowDefinition()</code>.
          Schedulers use <code className="text-[10px]">startScheduler()</code> / <code className="text-[10px]">saveSchedule()</code> / <code className="text-[10px]">deleteSchedule()</code> / <code className="text-[10px]">updateScheduleMeta()</code>.
          Skills discovered via <code className="text-[10px]">discoverSkills()</code>.
          All YAML files persisted under agents/{"{agent}"}/workflows/ and agents/{"{agent}"}/schedules/.
        </p>
      </div>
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
  if (dow === "*" && hour !== "*") return `Daily ${hour}:${min.padStart(2, "0")}`;
  return cron;
}
