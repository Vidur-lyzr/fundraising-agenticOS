import { useState } from "react";
import { useListEmails, useSendEmail, useUpdateEmail } from "@workspace/api-client-react";
import { Mail, Send, CheckCircle2, Clock, AlertCircle, Pencil, Save, X, ShieldAlert, Eye, Code2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const GUARDRAIL_RECIPIENT = "vidur@lyzr.ai";

export default function Campaigns() {
  const { data: emails, isLoading } = useListEmails();
  const sendMutation = useSendEmail();
  const updateMutation = useUpdateEmail();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");
  const [previewMode, setPreviewMode] = useState(false);

  const startEdit = (email: any) => {
    setEditingId(email.id);
    setEditSubject(email.subject || "");
    setEditBody(email.body || "");
    setPreviewMode(false);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditSubject("");
    setEditBody("");
    setPreviewMode(false);
  };

  const saveEdit = (emailId: number) => {
    updateMutation.mutate(
      { emailId, data: { subject: editSubject, body: editBody } },
      {
        onSuccess: () => {
          toast({ title: "Draft Updated", description: "Your changes have been saved." });
          queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
          cancelEdit();
        },
        onError: (err: any) => {
          toast({ variant: "destructive", title: "Failed to save", description: err.message || "An unknown error occurred." });
        }
      }
    );
  };

  const handleSend = (emailId: number) => {
    sendMutation.mutate({ emailId }, {
      onSuccess: () => {
        toast({
          title: "Email Sent (Demo Mode)",
          description: `Email delivered to ${GUARDRAIL_RECIPIENT} — guardrail active.`,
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
      case 'draft': return <Clock className="w-4 h-4 text-warning" />;
      case 'sent': return <Send className="w-4 h-4 text-primary" />;
      case 'opened': return <CheckCircle2 className="w-4 h-4 text-success" />;
      case 'replied': return <CheckCircle2 className="w-4 h-4 text-primary" />;
      default: return <AlertCircle className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: "bg-yellow-100 text-yellow-800 border-yellow-200",
      sent: "bg-blue-100 text-blue-800 border-blue-200",
      opened: "bg-green-100 text-green-800 border-green-200",
      replied: "bg-purple-100 text-purple-800 border-purple-200",
    };
    return styles[status.toLowerCase()] || "bg-gray-100 text-gray-800 border-gray-200";
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight font-serif">Campaigns</h1>
          <p className="text-muted-foreground text-sm mt-1">Review, edit, and manage generated outreach emails.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
          <ShieldAlert className="w-4 h-4 text-yellow-600 shrink-0" />
          <div>
            <span className="font-semibold text-yellow-800">Demo Guardrail Active</span>
            <p className="text-yellow-700 mt-0.5">All emails route to <span className="font-mono font-semibold">{GUARDRAIL_RECIPIENT}</span></p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          <div className="glass rounded-xl p-12 text-center text-muted-foreground">Loading campaigns...</div>
        ) : !emails?.length ? (
          <div className="glass rounded-xl p-12 text-center">
            <Mail className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">No emails yet</p>
            <p className="text-sm text-muted-foreground/60 mt-1">Ask Peter to draft outreach emails for your investors.</p>
          </div>
        ) : (
          emails.map((email) => {
            const isEditing = editingId === email.id;
            const isDraft = email.status?.toLowerCase() === "draft";

            return (
              <div key={email.id} className="glass rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border bg-secondary/30 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 bg-card border border-border rounded-md">
                      {getStatusIcon(email.status)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground text-sm">{email.investorName || "Unknown"}</h3>
                        <span className="text-muted-foreground text-xs">@ {email.firmName || "Unknown Firm"}</span>
                        <span className={cn("text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border", getStatusBadge(email.status))}>
                          {email.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {email.emailType === "opening" ? "Opening Email" : email.emailType === "followup" ? "Follow-up" : email.emailType}
                        {email.sentAt && ` · Sent ${format(new Date(email.sentAt), "MMM d, yyyy 'at' h:mm a")}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isDraft && !isEditing && (
                      <>
                        <button
                          onClick={() => startEdit(email)}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          onClick={() => handleSend(email.id)}
                          disabled={sendMutation.isPending}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm disabled:opacity-50"
                        >
                          <Send className="w-3 h-3" />
                          {sendMutation.isPending ? "Sending..." : "Approve & Send"}
                        </button>
                      </>
                    )}
                    {isEditing && (
                      <>
                        <button
                          onClick={cancelEdit}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium text-foreground hover:bg-secondary transition-colors"
                        >
                          <X className="w-3 h-3" />
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(email.id)}
                          disabled={updateMutation.isPending}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-medium transition-colors shadow-sm disabled:opacity-50"
                        >
                          <Save className="w-3 h-3" />
                          {updateMutation.isPending ? "Saving..." : "Save Draft"}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-5 bg-card">
                  {isEditing ? (
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 block">Subject</label>
                        <input
                          type="text"
                          value={editSubject}
                          onChange={e => setEditSubject(e.target.value)}
                          className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm text-foreground focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Body (Markdown)</label>
                          <div className="flex items-center gap-1 border border-border rounded-lg overflow-hidden">
                            <button
                              onClick={() => setPreviewMode(false)}
                              className={cn(
                                "flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium transition-colors",
                                !previewMode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <Code2 className="w-3 h-3" />
                              Edit
                            </button>
                            <button
                              onClick={() => setPreviewMode(true)}
                              className={cn(
                                "flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium transition-colors",
                                previewMode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                              )}
                            >
                              <Eye className="w-3 h-3" />
                              Preview
                            </button>
                          </div>
                        </div>
                        {!previewMode ? (
                          <textarea
                            value={editBody}
                            onChange={e => setEditBody(e.target.value)}
                            rows={14}
                            className="w-full px-4 py-3 border border-border rounded-lg bg-background text-sm text-foreground font-mono leading-relaxed focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 resize-y"
                          />
                        ) : (
                          <div className="border border-border rounded-lg bg-background p-4 min-h-[200px]">
                            <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-foreground/90 prose-strong:text-foreground prose-a:text-primary prose-li:text-foreground/90 prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground prose-code:text-primary prose-code:bg-primary/5 prose-code:px-1 prose-code:py-0.5 prose-code:rounded">
                              <ReactMarkdown remarkPlugins={[remarkGfm]}>{editBody || "*No content yet*"}</ReactMarkdown>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mb-3">
                        <span className="text-xs text-muted-foreground font-medium">Subject:</span>
                        <p className="text-sm font-medium text-foreground mt-0.5">{email.subject || "No subject"}</p>
                      </div>
                      <div className="border border-border rounded-lg bg-secondary/20 p-4">
                        <div className="prose prose-sm max-w-none prose-headings:text-foreground prose-p:text-foreground/90 prose-strong:text-foreground prose-a:text-primary prose-li:text-foreground/90 prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground prose-code:text-primary prose-code:bg-primary/5 prose-code:px-1 prose-code:py-0.5 prose-code:rounded">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{email.body || "*No content*"}</ReactMarkdown>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {isDraft && (
                  <div className="px-5 py-2.5 bg-yellow-50/50 border-t border-yellow-100 flex items-center gap-2 text-xs text-yellow-700">
                    <ShieldAlert className="w-3.5 h-3.5 text-yellow-600 shrink-0" />
                    <span>Demo guardrail: sending will deliver to <span className="font-mono font-semibold">{GUARDRAIL_RECIPIENT}</span>, not to {email.investorName || "the investor"}</span>
                  </div>
                )}

                {!isDraft && (
                  <div className="px-5 py-2.5 bg-secondary/40 border-t border-border text-xs text-muted-foreground flex gap-6">
                    {email.sentAt && <span>Sent: {format(new Date(email.sentAt), "PPp")}</span>}
                    {email.openedAt && <span>Opened: {format(new Date(email.openedAt), "PPp")}</span>}
                    {email.instantlyCampaignId && <span>Campaign: {email.instantlyCampaignId}</span>}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
