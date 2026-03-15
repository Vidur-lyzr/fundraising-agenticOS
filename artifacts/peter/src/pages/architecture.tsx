import { useState } from "react";
import { useGetAgentFiles } from "@workspace/api-client-react";
import { Folder, FileText, ChevronRight, ChevronDown, Code2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Architecture() {
  const [selectedAgent, setSelectedAgent] = useState<"analyst" | "peter">("analyst");
  const { data: fileTree, isLoading } = useGetAgentFiles(selectedAgent);
  const [selectedFileContent, setSelectedFileContent] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>("");

  return (
    <div className="h-[calc(100vh-6rem)] max-w-7xl mx-auto flex flex-col">
      <div className="mb-6 flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">Agent Architecture</h1>
          <p className="text-muted-foreground mt-1">Browse Git Agent configuration and memory files.</p>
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

      <div className="flex-1 glass rounded-xl overflow-hidden flex shadow-md">
        <div className="w-1/3 border-r border-border bg-secondary/30 overflow-y-auto p-4">
          <div className="flex items-center gap-2 mb-4 px-2 text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            <Code2 className="w-4 h-4" /> Workspace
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
  const [isOpen, setIsOpen] = useState(true);
  const isDir = node.type === 'directory';

  return (
    <div>
      <div
        className={cn(
          "flex items-center gap-1.5 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-secondary text-sm font-mono transition-colors",
          !isDir && "text-foreground/80 hover:text-primary",
          isDir && "text-foreground font-medium"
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
            <Folder className="w-4 h-4 text-primary" />
            <span>{node.name}</span>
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
