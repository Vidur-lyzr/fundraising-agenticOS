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
  UserCircle,
  Workflow
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/investors", label: "Investor Database", icon: Database },
    { href: "/workflows", label: "Workflows", icon: Workflow },
    { href: "/analyst", label: "Analyst Console", icon: Search },
    { href: "/peter", label: "Peter Console", icon: Mail },
    { href: "/campaigns", label: "Campaigns", icon: Send },
  ];

  const devItems = [
    { href: "/architecture", label: "Agent Architecture", icon: Code2 },
  ];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <aside className="w-72 border-r border-border bg-card flex flex-col justify-between shrink-0">
        <div className="p-6">
          <div className="flex items-center gap-4 mb-10">
            <img
              src={`${import.meta.env.BASE_URL}peter-avatar.png`}
              alt="Agent Peter"
              className="w-14 h-14 rounded-full border-2 border-primary/20 shadow-md"
            />
            <div className="flex flex-col">
              <span className="font-serif font-bold text-xl tracking-tight text-foreground leading-tight">Agent Peter</span>
              <span className="text-xs text-muted-foreground font-medium tracking-wide mt-0.5">Lyzr Fundraising AgenticOS</span>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200 group",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}>
                    <item.icon className={cn("w-4.5 h-4.5", isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
                    <span className="font-medium text-sm">{item.label}</span>
                  </div>
                </Link>
              );
            })}

            <div className="my-5 border-t border-border" />

            {devItems.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href}>
                  <div className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200 group",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}>
                    <item.icon className="w-4.5 h-4.5" />
                    <span className="font-medium text-sm">{item.label}</span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-6 border-t border-border bg-secondary/40">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">System Status</span>
            <Activity className="w-4 h-4 text-success animate-pulse-slow" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-muted-foreground" />
                <span className="text-foreground/80">Analyst Agent</span>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-success bg-success/10 px-2 py-0.5 rounded-md border border-success/20">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span>
                Idle
              </span>
            </div>

            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-muted-foreground" />
                <span className="text-foreground/80">Peter Agent</span>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-medium text-success bg-success/10 px-2 py-0.5 rounded-md border border-success/20">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span>
                Idle
              </span>
            </div>
          </div>

          <div className="mt-6 text-center">
            <span className="text-[10px] text-muted-foreground/60 font-medium">Powered by Lyzr + gitclaw</span>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          {children}
        </div>
      </main>
    </div>
  );
}
