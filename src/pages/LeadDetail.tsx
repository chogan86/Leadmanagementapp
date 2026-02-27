import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth, RequireRole } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Phone, Mail, Building2, FileText, DollarSign, Calendar, Check, X, Loader2 } from "lucide-react";

interface Lead {
  id: number;
  lead_source: string | null;
  customer_name: string;
  customer_contact: string | null;
  customer_email: string | null;
  project_description: string | null;
  project_size: string | null;
  power_required: boolean;
  rubbish_removal: boolean;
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

const STATUS_OPTIONS = [
  { value: "new", label: "New", color: "bg-blue-500" },
  { value: "contacted", label: "Contacted", color: "bg-yellow-500" },
  { value: "qualified", label: "Qualified", color: "bg-purple-500" },
  { value: "proposal", label: "Proposal", color: "bg-orange-500" },
  { value: "won", label: "Won", color: "bg-green-500" },
  { value: "lost", label: "Lost", color: "bg-red-500" },
];

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchLead(id);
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
          <RequireRole allow={["admin"]} />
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
          <RequireRole allow={["admin"]} />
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
        <RequireRole allow={["admin"]} />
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
          </div>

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
      </AppShell>
    </RequireAuth>
  );
}