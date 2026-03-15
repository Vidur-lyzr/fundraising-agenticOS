import { useState, useEffect } from "react";
import { useGetAgentFiles } from "@workspace/api-client-react";
import { Folder, FileText, ChevronRight, ChevronDown, Code2, Cpu, Database, GitBranch, Layers, MessageSquare, Workflow, Shield, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const API_BASE = import.meta.env.VITE_API_URL || "/api";

interface WorkflowDef {
  name: string;
  description: string;
  steps?: { skill: string; prompt: string }[];
  type?: string;
}

export default function Architecture() {
  const [selectedAgent, setSelectedAgent] = useState<"analyst" | "peter">("analyst");
  const { data: fileTree, isLoading } = useGetAgentFiles(selectedAgent);
  const [selectedFileContent, setSelectedFileContent] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");
  const [workflows, setWorkflows] = useState<WorkflowDef[]>([]);
  const [peterWorkflows, setPeterWorkflows] = useState<WorkflowDef[]>([]);

  useEffect(() => {
    Promise.all([
      fetch(`${API_BASE}/workflows/analyst`).then(r => r.json()).catch(() => []),
      fetch(`${API_BASE}/workflows/peter`).then(r => r.json()).catch(() => []),
    ]).then(([a, p]) => {
      setWorkflows(a);
      setPeterWorkflows(p);
    });
  }, []);

  const currentWorkflows = selectedAgent === "analyst" ? workflows : peterWorkflows;

  return (
    <div className="h-[calc(100vh-6rem)] max-w-7xl mx-auto flex flex-col">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Agent Architecture</h1>
          <p className="text-muted-foreground mt-1">System overview — agents, skill flows, schedules, and file structure.</p>
        </div>
        <div className="flex bg-card border border-border rounded-lg p-1">
          <button
            onClick={() => { setSelectedAgent("analyst"); setSelectedFileContent(null); }}
            className={cn("px-4 py-1.5 rounded-md text-sm font-medium transition-colors", selectedAgent === "analyst" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            Analyst
          </button>
          <button
            onClick={() => { setSelectedAgent("peter"); setSelectedFileContent(null); }}
            className={cn("px-4 py-1.5 rounded-md text-sm font-medium transition-colors", selectedAgent === "peter" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            Peter
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-5">
        <div className="glass rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Cpu className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">System</span>
          </div>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2 text-foreground/80">
              <MessageSquare className="w-3.5 h-3.5 text-primary" /> SSE-streamed agent chat
            </li>
            <li className="flex items-center gap-2 text-foreground/80">
              <GitBranch className="w-3.5 h-3.5 text-primary" /> gitclaw 1.1.0 engine
            </li>
            <li className="flex items-center gap-2 text-foreground/80">
              <Shield className="w-3.5 h-3.5 text-primary" /> Human-in-the-loop controls
            </li>
          </ul>
        </div>

        <div className="glass rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Workflow className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Skill Flows</span>
          </div>
          <ul className="space-y-2 text-sm">
            {currentWorkflows.filter(w => w.type === "flow").map(w => (
              <li key={w.name} className="flex items-center gap-2 text-foreground/80">
                <Layers className="w-3.5 h-3.5 text-primary" />
                <span className="font-mono text-xs">@{w.name}</span>
                <span className="text-muted-foreground/50 text-xs">({w.steps?.length || 0} steps)</span>
              </li>
            ))}
            {currentWorkflows.filter(w => w.type === "flow").length === 0 && (
              <li className="text-muted-foreground text-xs">No flows discovered</li>
            )}
          </ul>
        </div>

        <div className="glass rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <Database className="w-4 h-4 text-primary" />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Data</span>
          </div>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2 text-foreground/80">
              <Database className="w-3.5 h-3.5 text-primary" /> PostgreSQL investor DB
            </li>
            <li className="flex items-center gap-2 text-foreground/80">
              <Clock className="w-3.5 h-3.5 text-primary" /> Enrichment tracking
            </li>
            <li className="flex items-center gap-2 text-foreground/80">
              <Layers className="w-3.5 h-3.5 text-primary" /> Agent activity logs
            </li>
          </ul>
        </div>
      </div>

      <div className="flex-1 glass rounded-xl overflow-hidden flex shadow-md min-h-0">
        <div className="w-1/3 border-r border-border bg-secondary/30 overflow-y-auto p-4">
          <div className="flex items-center gap-2 mb-4 px-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            <Code2 className="w-4 h-4" /> {selectedAgent} workspace
          </div>
          {isLoading ? (
            <div className="p-4 text-sm text-muted-foreground">Loading files...</div>
          ) : (
            fileTree && fileTree.files.map((node: any, i: number) => (
              <FileNodeRenderer
                key={i}
                node={node}
                onSelectFile={(name: string, content: string) => {
                   setSelectedFileName(name);
                   setSelectedFileContent(content);
                }}
              />
            ))
          )}
        </div>

        <div className="flex-1 bg-card flex flex-col">
          {selectedFileContent !== null ? (
            <>
              <div className="px-4 py-3 border-b border-border bg-secondary/40 flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span className="font-mono text-sm text-foreground">{selectedFileName}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                <pre className="font-mono text-sm text-primary/90 whitespace-pre-wrap leading-relaxed">
                  {selectedFileContent}
                </pre>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4">
              <Code2 className="w-12 h-12 opacity-20" />
              <p>Select a file to view its contents.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FileNodeRenderer({ node, onSelectFile, level = 0 }: any) {
  const [isOpen, setIsOpen] = useState(level < 2);
  const isDir = node.type === 'directory';

  const isImportant = isDir && (node.name === "workflows" || node.name === "skills" || node.name === "schedules");

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1.5 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-secondary text-sm font-mono transition-colors",
          !isDir && "text-foreground/80 hover:text-primary",
          isDir && "text-foreground font-medium",
          isImportant && "text-primary font-semibold"
        )}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => {
          if (isDir) setIsOpen(!isOpen);
          else onSelectFile(node.name, node.content || "// Empty file");
        }}
      >
        {isDir ? (
          <>
            {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
            <Folder className={cn("w-4 h-4", isImportant ? "text-primary" : "text-primary/60")} />
            <span>{node.name}</span>
            {isImportant && (
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 ml-1">
                {node.name === "workflows" ? "flows" : node.name === "skills" ? "skills" : "cron"}
              </span>
            )}
          </>
        ) : (
          <>
            <div className="w-3.5" />
            <FileText className="w-4 h-4 text-muted-foreground" />
            <span>{node.name}</span>
          </>
        )}
      </div>
      {isDir && isOpen && node.children && (
        <div>
          {node.children.map((child: any, i: number) => (
            <FileNodeRenderer key={i} node={child} onSelectFile={onSelectFile} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
