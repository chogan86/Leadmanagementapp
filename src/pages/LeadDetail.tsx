import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/providers/SessionProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { toast } from "sonner";
import { ArrowLeft, Phone, Mail, Building2, FileText, DollarSign, Calendar, Check, X, Loader2, Trash2, Image as ImageIcon, Edit2, MessageSquare, HelpCircle, Send, Download, Archive, Info } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

interface Lead {
  id: number;
  lead_source: string | null;
  customer_name: string;
  site_name: string | null;
  site_address: string | null;
  customer_contact: string | null;
  customer_email: string | null;
  project_description: string | null;
  project_size: string | null;
  power_required: boolean;
  rubbish_removal: boolean;
  construction_site: boolean;
  night_works: boolean;
  weekend_works: boolean;
  budget: number | null;
  timeframe: string | null;
  industry_id: number | null;
  status: string;
  won_value: number | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  status_changed_at: string;
  industry_name?: string;
  created_by_name?: string;
}

interface LeadPhoto {
  id: string;
  photo_url: string;
  created_at: string;
}

interface LeadNote {
  id: string;
  lead_id: number;
  user_id: string;
  content: string;
  is_question: boolean;
  is_answered: boolean;
  answered_at: string | null;
  answered_by: string | null;
  created_at: string;
  user_name?: string;
  answered_by_name?: string;
}

const STATUS_OPTIONS = [
  { value: "new", label: "New", color: "bg-blue-500" },
  { value: "required initial contact", label: "Required Initial Contact", color: "bg-yellow-500" },
  { value: "requires site visit", label: "Requires Site Visit", color: "bg-orange-500" },
  { value: "quoting stage", label: "Quoting Stage", color: "bg-purple-500" },
  { value: "on hold", label: "On Hold", color: "bg-gray-500" },
  { value: "won", label: "Won", color: "bg-green-500" },
  { value: "lost", label: "Lost", color: "bg-red-500" },
];

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useSession();
  const [lead, setLead] = useState<Lead | null>(null);
  const [photos, setPhotos] = useState<LeadPhoto[]>([]);
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editing, setEditing] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [isQuestion, setIsQuestion] = useState(false);
  const [submittingNote, setSubmittingNote] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [editForm, setEditForm] = useState({
    customer_name: "",
    site_name: "",
    site_address: "",
    customer_contact: "",
    customer_email: "",
    lead_source: "",
    project_description: "",
    project_size: "",
    budget: "",
    timeframe: "",
    industry_id: "",
    power_required: false,
    rubbish_removal: false,
    construction_site: false,
    night_works: false,
    weekend_works: false,
  });

  useEffect(() => {
    if (id) {
      fetchLead(id);
      fetchPhotos(id);
      fetchNotes(id);
    }
  }, [id]);

  const fetchLead = async (leadId: string) => {
    try {
      const { data, error } = await supabase
        .from("leads")
        .select(`
          *,
          industries(name),
          profiles!leads_created_by_fkey(full_name)
        `)
        .eq("id", parseInt(leadId))
        .single();

      if (error) throw error;

      const formattedLead = {
        ...data,
        industry_name: data.industries?.name,
        created_by_name: data.profiles?.full_name,
      } as Lead;

      setLead(formattedLead);
    } catch (error) {
      console.error("Error fetching lead:", error);
      toast.error("Failed to load lead");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const fetchPhotos = async (leadId: string) => {
    try {
      const { data, error } = await supabase
        .from("lead_photos")
        .select("*")
        .eq("lead_id", parseInt(leadId))
        .order("created_at", { ascending: true });

      if (error) throw error;
      setPhotos(data || []);
    } catch (error) {
      console.error("Error fetching photos:", error);
    }
  };

  const fetchNotes = async (leadId: string) => {
    try {
      const { data, error } = await supabase
        .from("lead_notes")
        .select("*")
        .eq("lead_id", parseInt(leadId))
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Fetch user names separately
      const userIds = [...new Set((data || []).map((note: any) => note.user_id).filter(Boolean))];
      const answeredByIds = [...new Set((data || []).map((note: any) => note.answered_by).filter(Boolean))];

      const allUserIds = [...new Set([...userIds, ...answeredByIds])];
      const userNames: Record<string, string> = {};

      if (allUserIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name")
          .in("id", allUserIds);

        if (profiles) {
          profiles.forEach((profile: any) => {
            userNames[profile.id] = profile.full_name || "Unknown";
          });
        }
      }

      const formattedNotes = (data || []).map((note: any) => ({
        ...note,
        user_name: userNames[note.user_id] || "Unknown",
        answered_by_name: note.answered_by ? (userNames[note.answered_by] || "Unknown") : null,
      }));

      setNotes(formattedNotes);
    } catch (error) {
      console.error("Error fetching notes:", error);
    }
  };

  const generatePDF = async () => {
    if (!lead) return;
    setGeneratingPdf(true);

    try {
      const doc = new jsPDF();
      
      // Header
      doc.setFontSize(20);
      doc.text("Lead Details", 14, 20);
      doc.setFontSize(12);
      doc.setTextColor(100);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 14, 28);
      doc.setTextColor(0);

      let yPos = 35;

      // Status Badge
      doc.setFontSize(10);
      doc.setFillColor(200, 200, 200); // Gray background for badge-like look
      doc.rect(14, yPos - 5, 40, 8, "F");
      doc.text(`Status: ${lead.status.toUpperCase()}`, 16, yPos);
      yPos += 15;

      // Customer Info
      doc.setFontSize(14);
      doc.text("Customer Information", 14, yPos);
      yPos += 5;

      autoTable(doc, {
        startY: yPos,
        head: [['Field', 'Value']],
        body: [
          ['Customer Name', lead.customer_name],
          ['Contact', lead.customer_contact || '—'],
          ['Email', lead.customer_email || '—'],
          ['Industry', lead.industry_name || '—'],
          ['Lead Source', lead.lead_source || '—'],
        ],
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185] },
      });

      yPos = (doc as any).lastAutoTable.finalY + 15;

      // Site & Project Info
      doc.setFontSize(14);
      doc.text("Site & Project Details", 14, yPos);
      yPos += 5;

      autoTable(doc, {
        startY: yPos,
        head: [['Field', 'Value']],
        body: [
          ['Site Name', lead.site_name || '—'],
          ['Site Address', lead.site_address || '—'],
          ['Project Size', lead.project_size || '—'],
          ['Budget', lead.budget ? `$${lead.budget.toLocaleString()}` : '—'],
          ['Timeframe', lead.timeframe || '—'],
          ['Won Value', lead.won_value ? `$${lead.won_value.toLocaleString()}` : '—'],
        ],
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185] },
      });

      yPos = (doc as any).lastAutoTable.finalY + 15;

      // Description
      if (lead.project_description) {
        doc.setFontSize(14);
        doc.text("Description", 14, yPos);
        yPos += 5;
        doc.setFontSize(10);
        const splitDescription = doc.splitTextToSize(lead.project_description, 180);
        doc.text(splitDescription, 14, yPos);
        yPos += splitDescription.length * 5 + 10;
      }

      // Requirements
      doc.setFontSize(14);
      doc.text("Requirements & Conditions", 14, yPos);
      yPos += 5;

      const requirements = [
        ['Power Required', lead.power_required ? 'Yes' : 'No'],
        ['Rubbish Removal', lead.rubbish_removal ? 'Yes' : 'No'],
        ['Construction Site', lead.construction_site ? 'Yes' : 'No'],
        ['Night Works', lead.night_works ? 'Yes' : 'No'],
        ['Weekend Works', lead.weekend_works ? 'Yes' : 'No'],
      ];

      autoTable(doc, {
        startY: yPos,
        body: requirements,
        theme: 'plain',
        styles: { cellPadding: 1, fontSize: 10 },
      });

      yPos = (doc as any).lastAutoTable.finalY + 15;

      // Notes
      if (notes.length > 0) {
        doc.addPage();
        yPos = 20;
        doc.setFontSize(14);
        doc.text("Notes & Questions", 14, yPos);
        yPos += 5;

        const noteRows = notes.map(note => [
          new Date(note.created_at).toLocaleDateString(),
          note.user_name || 'Unknown',
          note.is_question ? 'Question' : 'Note',
          note.content
        ]);

        autoTable(doc, {
          startY: yPos,
          head: [['Date', 'User', 'Type', 'Content']],
          body: noteRows,
          theme: 'striped',
          headStyles: { fillColor: [41, 128, 185] },
          columnStyles: {
            3: { cellWidth: 80 } // Wrap content column
          }
        });
      }

      // Photos
      if (photos.length > 0) {
        doc.addPage();
        yPos = 20;
        doc.setFontSize(14);
        doc.text("Photos", 14, yPos);
        yPos += 10;

        for (const photo of photos) {
          try {
            const response = await fetch(photo.photo_url);
            const blob = await response.blob();
            const base64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });

            const imgProps = doc.getImageProperties(base64);
            const pdfWidth = doc.internal.pageSize.getWidth();
            const margin = 14;
            const availableWidth = pdfWidth - (margin * 2);
            
            // Calculate height maintaining aspect ratio
            const imgHeight = (imgProps.height * availableWidth) / imgProps.width;

            // Check if we need a new page
            if (yPos + imgHeight > 280) {
              doc.addPage();
              yPos = 20;
            }

            doc.addImage(base64, 'JPEG', margin, yPos, availableWidth, imgHeight);
            yPos += imgHeight + 10;
          } catch (err) {
            console.error("Error adding photo to PDF:", err);
          }
        }
      }

      // Save
      doc.save(`lead-${lead.id}-${lead.customer_name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.pdf`);
      toast.success("PDF downloaded successfully");
    } catch (error) {
      console.error("Error generating PDF:", error);
      toast.error("Failed to generate PDF");
    } finally {
      setGeneratingPdf(false);
    }
  };

  const handleDelete = async () => {
    if (!lead) return;

    setDeleting(true);

    try {
      const { error } = await supabase
        .from("leads")
        .delete()
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead deleted successfully");
      navigate("/dashboard");
    } catch (error) {
      console.error("Error deleting lead:", error);
      toast.error("Failed to delete lead");
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const canDelete = () => {
    if (!lead || !session?.user?.id) return false;
    return lead.created_by === session.user.id;
  };

  const canEdit = () => {
    if (!lead || !session?.user?.id) return false;
    return lead.created_by === session.user.id;
  };

  const handleEditClick = () => {
    if (!lead) return;
    setEditForm({
      customer_name: lead.customer_name,
      site_name: lead.site_name || "",
      site_address: lead.site_address || "",
      customer_contact: lead.customer_contact || "",
      customer_email: lead.customer_email || "",
      lead_source: lead.lead_source || "",
      project_description: lead.project_description || "",
      project_size: lead.project_size || "",
      budget: lead.budget ? lead.budget.toString() : "",
      timeframe: lead.timeframe || "",
      industry_id: lead.industry_id ? lead.industry_id.toString() : "",
      power_required: lead.power_required,
      rubbish_removal: lead.rubbish_removal,
      construction_site: lead.construction_site,
      night_works: lead.night_works,
      weekend_works: lead.weekend_works,
    });
    setShowEditDialog(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lead) return;

    setEditing(true);

    try {
      const { error } = await supabase
        .from("leads")
        .update({
          customer_name: editForm.customer_name.trim(),
          site_name: editForm.site_name.trim() || null,
          site_address: editForm.site_address.trim() || null,
          customer_contact: editForm.customer_contact.trim() || null,
          customer_email: editForm.customer_email.trim() || null,
          lead_source: editForm.lead_source.trim() || null,
          project_description: editForm.project_description.trim() || null,
          project_size: editForm.project_size.trim() || null,
          budget: editForm.budget ? parseFloat(editForm.budget) : null,
          timeframe: editForm.timeframe.trim() || null,
          industry_id: editForm.industry_id ? parseInt(editForm.industry_id) : null,
          power_required: editForm.power_required,
          rubbish_removal: editForm.rubbish_removal,
          construction_site: editForm.construction_site,
          night_works: editForm.night_works,
          weekend_works: editForm.weekend_works,
        })
        .eq("id", lead.id);

      if (error) throw error;

      toast.success("Lead updated successfully");
      setShowEditDialog(false);
      fetchLead(id);
    } catch (error) {
      console.error("Error updating lead:", error);
      toast.error("Failed to update lead");
    } finally {
      setEditing(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !lead || !session?.user?.id) return;

    setSubmittingNote(true);

    try {
      const { error } = await supabase
        .from("lead_notes")
        .insert({
          lead_id: lead.id,
          user_id: session.user.id,
          content: newNote.trim(),
          is_question: isQuestion,
        });

      if (error) throw error;

      toast.success(isQuestion ? "Question added successfully" : "Note added successfully");
      setNewNote("");
      setIsQuestion(false);
      fetchNotes(id);
    } catch (error) {
      console.error("Error adding note:", error);
      toast.error("Failed to add note");
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleAnswerQuestion = async (noteId: string) => {
    if (!session?.user?.id) return;

    try {
      const { error } = await supabase
        .from("lead_notes")
        .update({
          is_answered: true,
          answered_at: new Date().toISOString(),
          answered_by: session.user.id,
        })
        .eq("id", noteId);

      if (error) throw error;

      toast.success("Question marked as answered");
      fetchNotes(id);
    } catch (error) {
      console.error("Error answering question:", error);
      toast.error("Failed to mark question as answered");
    }
  };

  const getStatusBadge = (status: string) => {
    const statusOption = STATUS_OPTIONS.find((s) => s.value === status);
    return (
      <Badge className={`${statusOption?.color || "bg-gray-500"} text-white`}>
        {statusOption?.label || status}
      </Badge>
    );
  };

  if (loading) {
    return (
      <RequireAuth>
        <AppShell>
          <div className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </AppShell>
      </RequireAuth>
    );
  }

  if (!lead) {
    return (
      <RequireAuth>
        <AppShell>
          <div className="text-center py-8 text-muted-foreground">
            Lead not found
          </div>
        </AppShell>
      </RequireAuth>
    );
  }

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          {/* Header */}
          <div className="space-y-4">
            <Button
              variant="ghost"
              onClick={() => navigate("/dashboard")}
              className="mb-2"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {lead.customer_name}
                </h1>
                {getStatusBadge(lead.status)}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={generatePDF}
                  disabled={generatingPdf}
                  className="flex-1 sm:flex-none"
                >
                  {generatingPdf ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="mr-2 h-4 w-4" />
                  )}
                  PDF
                </Button>
                {canEdit() && (
                  <Button
                    variant="outline"
                    onClick={handleEditClick}
                    disabled={editing}
                    className="flex-1 sm:flex-none"
                  >
                    <Edit2 className="mr-2 h-4 w-4" />
                    Edit Lead
                  </Button>
                )}
                {canDelete() && (
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteDialog(true)}
                    disabled={deleting}
                    className="flex-1 sm:flex-none"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete Lead
                  </Button>
                )}
              </div>
            </div>
          </div>

          {(lead.status === "won" || lead.status === "lost") && (
            <Alert variant="default" className="bg-muted border-border">
              <Archive className="h-4 w-4" />
              <AlertTitle>Archived Lead</AlertTitle>
              <AlertDescription>
                This lead has been marked as <strong>{lead.status}</strong> and is archived. 
                You can restore it to an active status by editing the lead or using the restore function in the Archived Leads section.
              </AlertDescription>
            </Alert>
          )}

          {/* Photos */}
          {photos.length > 0 && (
            <Card className="border-border/60 bg-background/60">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ImageIcon className="h-5 w-5" />
                  Photos ({photos.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="aspect-square rounded-lg overflow-hidden border border-border hover:border-primary/50 transition-colors cursor-pointer"
                      onClick={() => window.open(photo.photo_url, '_blank')}
                    >
                      <img
                        src={photo.photo_url}
                        alt="Lead photo"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Notes & Questions */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Notes & Questions ({notes.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Add Note Form */}
              <form onSubmit={handleAddNote} className="space-y-3">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="is_question"
                    checked={isQuestion}
                    onCheckedChange={(checked) => setIsQuestion(checked as boolean)}
                  />
                  <Label htmlFor="is_question" className="cursor-pointer flex items-center gap-2">
                    <HelpCircle className="h-4 w-4" />
                    Mark as question (needs answer)
                  </Label>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Textarea
                    placeholder={isQuestion ? "Ask a question about this lead..." : "Add a note about this lead..."}
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    rows={2}
                    disabled={submittingNote}
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={!newNote.trim() || submittingNote}
                    className="sm:self-end"
                  >
                    {submittingNote ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </form>

              {/* Notes List */}
              {notes.length === 0 ? (
                <div className="text-center py-4 text-sm text-muted-foreground">
                  No notes or questions yet
                </div>
              ) : (
                <div className="space-y-3">
                  {notes.map((note) => (
                    <div
                      key={note.id}
                      className={`p-3 rounded-lg border ${
                        note.is_question && !note.is_answered
                          ? "bg-yellow-50 border-yellow-200 dark:bg-yellow-950 dark:border-yellow-800"
                          : "bg-muted/50 border-border"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          {note.is_question && (
                            <HelpCircle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" />
                          )}
                          <span className="text-sm font-medium">{note.user_name || "Unknown"}</span>
                          {note.is_question && !note.is_answered && (
                            <Badge variant="outline" className="text-xs">
                              Needs Answer
                            </Badge>
                          )}
                          {note.is_question && note.is_answered && (
                            <Badge variant="outline" className="text-xs bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400">
                              Answered
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(note.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm">{note.content}</p>
                      {note.is_answered && note.answered_by_name && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          Answered by {note.answered_by_name} on {new Date(note.answered_at!).toLocaleString()}
                        </div>
                      )}
                      {note.is_question && !note.is_answered && session?.user?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="mt-2 h-7 text-xs"
                          onClick={() => handleAnswerQuestion(note.id)}
                        >
                          Mark as Answered
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Customer Information */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle className="text-lg">Customer Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lead.customer_contact && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span>{lead.customer_contact}</span>
                  </div>
                )}
                {lead.customer_email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <span>{lead.customer_email}</span>
                  </div>
                )}
                {lead.site_name && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>Site: {lead.site_name}</span>
                  </div>
                )}
                {lead.site_address && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>Address: {lead.site_address}</span>
                  </div>
                )}
                {lead.lead_source && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>Source: {lead.lead_source}</span>
                  </div>
                )}
                {lead.industry_name && (
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-muted-foreground" />
                    <span>Industry: {lead.industry_name}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Project Details */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle className="text-lg">Project Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {lead.project_description && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <FileText className="h-4 w-4" />
                    Description
                  </div>
                  <p className="text-sm text-muted-foreground pl-6">
                    {lead.project_description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lead.project_size && (
                  <div className="space-y-1">
                    <div className="text-sm font-medium">Project Size</div>
                    <div className="text-sm text-muted-foreground">
                      {lead.project_size}
                    </div>
                  </div>
                )}
                {lead.budget && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <DollarSign className="h-4 w-4" />
                      Budget
                    </div>
                    <div className="text-sm text-muted-foreground">
                      ${lead.budget.toLocaleString()}
                    </div>
                  </div>
                )}
                {lead.timeframe && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Calendar className="h-4 w-4" />
                      Timeframe
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {lead.timeframe}
                    </div>
                  </div>
                )}
                {lead.won_value && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      Won Value
                    </div>
                    <div className="text-sm text-green-600 font-semibold">
                      ${lead.won_value.toLocaleString()}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4 pt-2">
                <div className="flex items-center gap-2">
                  {lead.power_required ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Power Required</span>
                </div>
                <div className="flex items-center gap-2">
                  {lead.rubbish_removal ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Rubbish Removal Required</span>
                </div>
                <div className="flex items-center gap-2">
                  {lead.construction_site ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Construction Site</span>
                </div>
                <div className="flex items-center gap-2">
                  {lead.night_works ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Night Works</span>
                </div>
                <div className="flex items-center gap-2">
                  {lead.weekend_works ? (
                    <Check className="h-4 w-4 text-green-600" />
                  ) : (
                    <X className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm">Weekend Works</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Timeline */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle className="text-lg">Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Created</span>
                <span>{new Date(lead.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Last Updated</span>
                <span>{new Date(lead.updated_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Status Changed</span>
                <span>{new Date(lead.status_changed_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Created By</span>
                <span>{lead.created_by_name || "—"}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Edit Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Lead</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleEditSubmit}>
              <div className="space-y-4 py-4">
                {/* Customer Name */}
                <div className="space-y-2">
                  <Label htmlFor="edit_customer_name">Customer Name <span className="text-destructive">*</span></Label>
                  <Input
                    id="edit_customer_name"
                    value={editForm.customer_name}
                    onChange={(e) => setEditForm({ ...editForm, customer_name: e.target.value })}
                    required
                  />
                </div>

                {/* Site Name */}
                <div className="space-y-2">
                  <Label htmlFor="edit_site_name">Site Name</Label>
                  <Input
                    id="edit_site_name"
                    value={editForm.site_name}
                    onChange={(e) => setEditForm({ ...editForm, site_name: e.target.value })}
                  />
                </div>

                {/* Site Address */}
                <div className="space-y-2">
                  <Label htmlFor="edit_site_address">Site Address</Label>
                  <Input
                    id="edit_site_address"
                    value={editForm.site_address}
                    onChange={(e) => setEditForm({ ...editForm, site_address: e.target.value })}
                  />
                </div>

                {/* Customer Contact */}
                <div className="space-y-2">
                  <Label htmlFor="edit_customer_contact">Contact Number</Label>
                  <Input
                    id="edit_customer_contact"
                    value={editForm.customer_contact}
                    onChange={(e) => setEditForm({ ...editForm, customer_contact: e.target.value })}
                  />
                </div>

                {/* Customer Email */}
                <div className="space-y-2">
                  <Label htmlFor="edit_customer_email">Email Address</Label>
                  <Input
                    id="edit_customer_email"
                    type="email"
                    value={editForm.customer_email}
                    onChange={(e) => setEditForm({ ...editForm, customer_email: e.target.value })}
                  />
                </div>

                {/* Lead Source */}
                <div className="space-y-2">
                  <Label htmlFor="edit_lead_source">Lead Source</Label>
                  <Input
                    id="edit_lead_source"
                    value={editForm.lead_source}
                    onChange={(e) => setEditForm({ ...editForm, lead_source: e.target.value })}
                  />
                </div>

                {/* Project Description */}
                <div className="space-y-2">
                  <Label htmlFor="edit_project_description">Project Description</Label>
                  <Textarea
                    id="edit_project_description"
                    value={editForm.project_description}
                    onChange={(e) => setEditForm({ ...editForm, project_description: e.target.value })}
                    rows={3}
                  />
                </div>

                {/* Project Size */}
                <div className="space-y-2">
                  <Label htmlFor="edit_project_size">Project Size</Label>
                  <Input
                    id="edit_project_size"
                    value={editForm.project_size}
                    onChange={(e) => setEditForm({ ...editForm, project_size: e.target.value })}
                  />
                </div>

                {/* Budget */}
                <div className="space-y-2">
                  <Label htmlFor="edit_budget">Budget</Label>
                  <Input
                    id="edit_budget"
                    type="number"
                    step="0.01"
                    value={editForm.budget}
                    onChange={(e) => setEditForm({ ...editForm, budget: e.target.value })}
                  />
                </div>

                {/* Timeframe */}
                <div className="space-y-2">
                  <Label htmlFor="edit_timeframe">Timeframe</Label>
                  <Input
                    id="edit_timeframe"
                    value={editForm.timeframe}
                    onChange={(e) => setEditForm({ ...editForm, timeframe: e.target.value })}
                  />
                </div>

                {/* Checkboxes */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit_power_required"
                      checked={editForm.power_required}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, power_required: checked as boolean })}
                    />
                    <Label htmlFor="edit_power_required" className="cursor-pointer">
                      Power Required
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit_rubbish_removal"
                      checked={editForm.rubbish_removal}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, rubbish_removal: checked as boolean })}
                    />
                    <Label htmlFor="edit_rubbish_removal" className="cursor-pointer">
                      Rubbish Removal Required
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit_construction_site"
                      checked={editForm.construction_site}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, construction_site: checked as boolean })}
                    />
                    <Label htmlFor="edit_construction_site" className="cursor-pointer">
                      Construction Site?
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit_night_works"
                      checked={editForm.night_works}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, night_works: checked as boolean })}
                    />
                    <Label htmlFor="edit_night_works" className="cursor-pointer">
                      Night Works?
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="edit_weekend_works"
                      checked={editForm.weekend_works}
                      onCheckedChange={(checked) => setEditForm({ ...editForm, weekend_works: checked as boolean })}
                    />
                    <Label htmlFor="edit_weekend_works" className="cursor-pointer">
                      Weekend Works?
                    </Label>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowEditDialog(false)}
                  disabled={editing}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={editing}>
                  {editing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Lead</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this lead? This action cannot be undone.
                All associated photos will also be deleted.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </AppShell>
    </RequireAuth>
  );
}