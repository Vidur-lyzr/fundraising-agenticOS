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
          <h1 className="text-3xl font-bold text-white tracking-tight">Agent Architecture</h1>
          <p className="text-muted-foreground mt-1">Browse Git Agent configuration and memory files.</p>
        </div>
        <div className="flex bg-card border border-white/10 rounded-lg p-1">
          <button 
            onClick={() => { setSelectedAgent("analyst"); setSelectedFileContent(null); }}
            className={cn("px-4 py-1.5 rounded-md text-sm font-medium transition-colors", selectedAgent === "analyst" ? "bg-primary text-white" : "text-muted-foreground hover:text-white")}
          >
            Analyst
          </button>
          <button 
            onClick={() => { setSelectedAgent("peter"); setSelectedFileContent(null); }}
            className={cn("px-4 py-1.5 rounded-md text-sm font-medium transition-colors", selectedAgent === "peter" ? "bg-primary text-white" : "text-muted-foreground hover:text-white")}
          >
            Peter
          </button>
        </div>
      </div>

      <div className="flex-1 glass rounded-xl border border-white/10 overflow-hidden flex shadow-2xl">
        {/* Tree View */}
        <div className="w-1/3 border-r border-white/5 bg-secondary/20 overflow-y-auto p-4 custom-scrollbar">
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

        {/* Content View */}
        <div className="flex-1 bg-[#0d1117] flex flex-col">
          {selectedFileContent !== null ? (
            <>
              <div className="px-4 py-3 border-b border-white/5 bg-[#161b22] flex items-center gap-2">
                <FileText className="w-4 h-4 text-muted-foreground" />
                <span className="font-mono text-sm text-white/90">{selectedFileName}</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                <pre className="font-mono text-sm text-green-400/90 whitespace-pre-wrap leading-relaxed">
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

// Simple recursive component for the file tree
function FileNodeRenderer({ node, onSelectFile, level = 0 }: any) {
  const [isOpen, setIsOpen] = useState(true);
  const isDir = node.type === 'directory';

  return (
    <div>
      <div 
        className={cn(
          "flex items-center gap-1.5 py-1.5 px-2 rounded-lg cursor-pointer hover:bg-white/5 text-sm font-mono transition-colors",
          !isDir && "text-white/80 hover:text-primary",
          isDir && "text-white font-medium"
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
            <Folder className="w-4 h-4 text-blue-400" />
            <span>{node.name}</span>
          </>
        ) : (
          <>
            <div className="w-3.5" /> {/* Spacer */}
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
