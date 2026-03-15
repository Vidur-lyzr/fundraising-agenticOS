import { useListEmails, useSendEmail } from "@workspace/api-client-react";
import { Mail, Send, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function Campaigns() {
  const { data: emails, isLoading } = useListEmails();
  const sendMutation = useSendEmail();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleSend = (emailId: number) => {
    sendMutation.mutate({ emailId }, {
      onSuccess: () => {
        toast({
          title: "Email Sent",
          description: "The email has been queued via Instantly API.",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      },
      onError: (err: any) => {
        toast({
          variant: "destructive",
          title: "Failed to send",
          description: err.message || "An unknown error occurred.",
        });
      }
    });
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'draft': return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'sent': return <Send className="w-4 h-4 text-blue-400" />;
      case 'opened': return <CheckCircle2 className="w-4 h-4 text-green-400" />;
      case 'replied': return <CheckCircle2 className="w-4 h-4 text-primary" />;
      default: return <AlertCircle className="w-4 h-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Campaigns</h1>
        <p className="text-muted-foreground mt-1">Review and manage generated outreach sequences.</p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {isLoading ? (
          <div className="glass rounded-xl p-12 text-center text-muted-foreground">Loading campaigns...</div>
        ) : emails?.length === 0 ? (
          <div className="glass rounded-xl p-12 text-center text-muted-foreground">No emails found. Ask Peter to draft some.</div>
        ) : (
          emails?.map((email) => (
            <div key={email.id} className="glass rounded-xl overflow-hidden border border-white/10 flex flex-col group">
              {/* Email Header */}
              <div className="p-4 border-b border-white/5 bg-secondary/30 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-card border border-white/10 rounded-lg">
                    {getStatusIcon(email.status)}
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">{email.investorName} <span className="text-muted-foreground font-normal">@ {email.firmName}</span></h3>
                    <p className="text-xs font-mono text-muted-foreground mt-0.5">Status: <span className="text-white/80 uppercase">{email.status}</span></p>
                  </div>
                </div>
                
                {email.status.toLowerCase() === 'draft' && (
                  <button 
                    onClick={() => handleSend(email.id)}
                    disabled={sendMutation.isPending}
                    className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-all shadow-lg shadow-primary/20 font-medium text-sm disabled:opacity-50"
                  >
                    {sendMutation.isPending ? "Sending..." : "Approve & Send"}
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
              
              {/* Email Content */}
              <div className="p-6 bg-card">
                <div className="mb-4">
                  <p className="text-sm text-muted-foreground">Subject: <span className="text-white font-medium">{email.subject}</span></p>
                </div>
                <div className="prose prose-invert prose-sm max-w-none bg-black/20 p-4 rounded-lg border border-white/5">
                  <p className="whitespace-pre-wrap font-sans text-white/90 leading-relaxed">{email.body}</p>
                </div>
              </div>
              
              {/* Metadata */}
              <div className="px-6 py-3 bg-black/40 text-xs font-mono text-muted-foreground flex gap-6">
                <span>Created: {email.sentAt ? format(new Date(email.sentAt), "PPp") : "Pending"}</span>
                {email.openedAt && <span>Opened: {format(new Date(email.openedAt), "PPp")}</span>}
                {email.instantlyCampaignId && <span>Instantly ID: {email.instantlyCampaignId}</span>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
