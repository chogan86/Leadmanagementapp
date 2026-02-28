import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/providers/SessionProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { toast } from "sonner";
import { ArrowLeft, Phone, Mail, Building2, FileText, DollarSign, Calendar, Check, X, Loader2, Trash2, Image as ImageIcon } from "lucide-react";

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
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  useEffect(() => {
    if (id) {
      fetchLead(id);
      fetchPhotos(id);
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
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <Button
                variant="ghost"
                onClick={() => navigate("/dashboard")}
                className="mb-2"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Dashboard
              </Button>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {lead.customer_name}
                </h1>
                {getStatusBadge(lead.status)}
              </div>
            </div>
            {canDelete() && (
              <Button
                variant="destructive"
                onClick={() => setShowDeleteDialog(true)}
                disabled={deleting}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Lead
              </Button>
            )}
          </div>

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