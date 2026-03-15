import { Link, useLocation } from "wouter";
import { 
  Home, 
  Database, 
  Search, 
  Mail, 
  Send, 
  Code2, 
  Terminal, 
  Activity,
  UserCircle
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Dashboard", icon: Home },
    { href: "/investors", label: "Investor Database", icon: Database },
    { href: "/analyst", label: "Analyst Console", icon: Search },
    { href: "/peter", label: "Peter Console", icon: Mail },
    { href: "/campaigns", label: "Campaigns", icon: Send },
  ];

  const devItems = [
    { href: "/architecture", label: "Agent Architecture", icon: Code2 },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/5 bg-card/30 flex flex-col justify-between backdrop-blur-xl shrink-0">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center border border-primary/50 shadow-[0_0_15px_rgba(59,130,246,0.5)]">
              <span className="text-primary font-bold text-xl">P</span>
            </div>
            <span className="font-bold text-xl tracking-tight text-white">Peter.</span>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200 group",
                    isActive 
                      ? "bg-primary/10 text-primary border border-primary/20" 
                      : "text-muted-foreground hover:text-white hover:bg-white/5"
                  )}>
                    <item.icon className={cn("w-5 h-5", isActive ? "text-primary" : "text-muted-foreground group-hover:text-white")} />
                    <span className="font-medium text-sm">{item.label}</span>
                  </div>
                </Link>
              );
            })}

            <div className="my-6 border-t border-white/10" />

            {devItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200 group",
                    isActive 
                      ? "bg-accent/40 text-white border border-white/10" 
                      : "text-muted-foreground hover:text-white hover:bg-white/5"
                  )}>
                    <item.icon className="w-5 h-5" />
                    <span className="font-medium text-sm">{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Status Area */}
        <div className="p-6 border-t border-white/5 bg-black/20">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">System Status</span>
            <Activity className="w-4 h-4 text-green-500 animate-pulse-slow" />
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-muted-foreground" />
                <span className="text-white/80">Analyst Agent</span>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-green-400 bg-green-400/10 px-2 py-0.5 rounded border border-green-400/20">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span>
                Idle
              </span>
            </div>
            
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-muted-foreground" />
                <span className="text-white/80">Peter Agent</span>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-green-400 bg-green-400/10 px-2 py-0.5 rounded border border-green-400/20">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse"></span>
                Idle
              </span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <span className="text-[10px] text-muted-foreground/60">Powered by Lyzr + Git Claw</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Subtle background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-2xl h-[500px] bg-primary/5 blur-[120px] rounded-full pointer-events-none -z-10" />
        
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          {children}
        </div>
      </main>
    </div>
  );
}
