import { useGetDashboardStats, useGetActivity } from "@workspace/api-client-react";
import { Users, Mail, Reply, Calendar, Activity, ArrowRight, Layers } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: activity, isLoading: activityLoading } = useGetActivity({ limit: 10 });

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Command Center</h1>
        <p className="text-muted-foreground mt-1">Real-time intelligence on Series B fundraising efforts.</p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard 
          title="Investors Researched" 
          value={statsLoading ? "-" : stats?.researchedCount || 0}
          total={statsLoading ? "-" : stats?.totalInvestors || 0}
          icon={Users} 
          trend="+12% this week"
        />
        <MetricCard 
          title="Emails Sent / Opened" 
          value={statsLoading ? "-" : `${stats?.emailsSent || 0} / ${stats?.emailsOpened || 0}`}
          icon={Mail} 
          trend={`${statsLoading ? 0 : Math.round(((stats?.emailsOpened || 0) / (stats?.emailsSent || 1)) * 100)}% open rate`}
        />
        <MetricCard 
          title="Average Fit Score" 
          value={statsLoading ? "-" : `${Math.round(stats?.averageFitScore || 0)}/100`}
          icon={Activity} 
          trend="Based on Lyzr thesis"
          highlight={true}
        />
        <MetricCard 
          title="Meetings Scheduled" 
          value={statsLoading ? "-" : stats?.meetingsScheduled || 0}
          icon={Calendar} 
          trend="4 pending replies"
          accent="text-green-400"
        />
      </div>

      {/* Pipeline Funnel */}
      <div className="glass rounded-xl p-6 relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
        <div className="flex items-center gap-2 mb-6">
          <Layers className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-white">Investor Pipeline</h2>
        </div>
        
        {statsLoading ? (
          <div className="h-24 flex items-center justify-center text-muted-foreground">Loading pipeline...</div>
        ) : (
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2 md:gap-0">
            {stats?.pipelineStages.map((stage, i) => (
              <div key={stage.stage} className="flex items-center flex-1">
                <div className="flex-1 bg-secondary/50 border border-white/5 rounded-lg p-4 relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-primary/50" />
                  <p className="text-sm font-medium text-muted-foreground mb-1">{stage.stage}</p>
                  <p className="text-2xl font-mono text-white">{stage.count}</p>
                </div>
                {i < (stats.pipelineStages.length - 1) && (
                  <ArrowRight className="w-5 h-5 text-white/20 mx-2 hidden md:block shrink-0" />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity Feed */}
      <div className="glass rounded-xl overflow-hidden">
        <div className="p-6 border-b border-white/5 bg-secondary/20">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold text-white">Live Agent Activity</h2>
          </div>
        </div>
        
        <div className="p-0">
          {activityLoading ? (
            <div className="p-8 text-center text-muted-foreground">Monitoring agents...</div>
          ) : (
            <div className="divide-y divide-white/5 font-mono text-sm">
              {activity?.map((entry, i) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  key={entry.id} 
                  className="p-4 flex gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="text-muted-foreground shrink-0 w-24">
                    {format(new Date(entry.createdAt), "HH:mm:ss")}
                  </div>
                  <div className="flex-1">
                    <span className="text-primary font-semibold">[{entry.agent}]</span>
                    <span className="text-white ml-2">{entry.action}</span>
                    {entry.details && (
                      <p className="text-muted-foreground/80 mt-1 pl-1 border-l border-white/10">{entry.details}</p>
                    )}
                  </div>
                </motion.div>
              ))}
              {(!activity || activity.length === 0) && (
                <div className="p-8 text-center text-muted-foreground">No recent activity</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value, total, icon: Icon, trend, highlight = false, accent }: any) {
  return (
    <div className={`glass rounded-xl p-6 relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 ${highlight ? 'border-primary/30 shadow-[0_0_20px_rgba(59,130,246,0.1)]' : ''}`}>
      {highlight && <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-[40px] -translate-y-1/2 translate-x-1/2" />}
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <div className={`p-2 rounded-lg ${highlight ? 'bg-primary/20 text-primary' : 'bg-white/5 text-white/60'}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold tracking-tight ${accent || 'text-white'}`}>{value}</span>
        {total !== undefined && <span className="text-sm text-muted-foreground">/ {total}</span>}
      </div>
      {trend && <p className="text-xs text-muted-foreground mt-2 font-medium">{trend}</p>}
    </div>
  );
}
