import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/providers/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Search, ArrowLeft, Download, RotateCcw, Eye, Loader2, DollarSign, Phone, Image as ImageIcon, Ruler, BriefcaseBusiness } from "lucide-react";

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
  photo_count?: number;
}

const RESTORE_STATUS_OPTIONS = [
  { value: "new", label: "New", color: "bg-blue-500" },
  { value: "required initial contact", label: "Required Initial Contact", color: "bg-yellow-500" },
  { value: "requires site visit", label: "Requires Site Visit", color: "bg-orange-500" },
  { value: "quoting stage", label: "Quoting Stage", color: "bg-purple-500" },
  { value: "on hold", label: "On Hold", color: "bg-gray-500" },
];

export default function ArchivedLeads() {
  const navigate = useNavigate();
  const { profile } = useSession();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [restoreStatus, setRestoreStatus] = useState("new");

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    try {
      const { data, error } = await supabase
        .from("leads")
        .select(`
          *,
          industries(name),
          profiles!leads_created_by_fkey(full_name)
        `)
        .in("status", ["won", "lost"])
        .order("created_at", { ascending: false });

      if (error) throw error;

      const formattedLeads = (data || []).map((lead: any) => ({
        ...lead,
        industry_name: lead.industries?.name,
        created_by_name: lead.profiles?.full_name,
      }));

      // Fetch photo counts for all leads
      const leadIds = formattedLeads.map((l: Lead) => l.id);
      if (leadIds.length > 0) {
        const { data: photoData, error: photoError } = await supabase
          .from("lead_photos")
          .select("lead_id")
          .in("lead_id", leadIds);

        if (!photoError && photoData) {
          const photoCounts = photoData.reduce((acc: Record<number, number>, photo: any) => {
            acc[photo.lead_id] = (acc[photo.lead_id] || 0) + 1;
            return acc;
          }, {});

          formattedLeads.forEach((lead: Lead) => {
            lead.photo_count = photoCounts[lead.id] || 0;
          });
        }
      }

      setLeads(formattedLeads);
    } catch (error) {
      console.error("Error fetching leads:", error);
      toast.error("Failed to load archived leads");
    } finally {
      setLoading(false);
    }
  };

  const handleRestoreClick = (lead: Lead) => {
    setSelectedLead(lead);
    setRestoreStatus("new");
    setRestoreDialogOpen(true);
  };

  const handleRestore = async () => {
    if (!selectedLead) return;

    try {
      const { error } = await supabase
        .from("leads")
        .update({
          status: restoreStatus,
          // Clear won_value if status is changed from won/lost to active
          won_value: restoreStatus === "won" ? selectedLead.won_value : null
        })
        .eq("id", selectedLead.id);

      if (error) throw error;

      toast.success("Lead restored successfully");
      setRestoreDialogOpen(false);
      fetchLeads();
    } catch (error) {
      console.error("Error restoring lead:", error);
      toast.error("Failed to restore lead");
    }
  };

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (lead.customer_contact && lead.customer_contact.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (lead.customer_email && lead.customer_email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (lead.lead_source && lead.lead_source.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const color = status === "won" ? "bg-green-500" : "bg-red-500";
    return (
      <Badge className={`${color} text-white`}>
        {status === "won" ? "Won" : "Lost"}
      </Badge>
    );
  };

  const exportToCSV = () => {
    const headers = [
      "Status",
      "Project Name",
      "Project Size",
      "Customer Name",
      "Contact",
      "Budget",
      "Email",
      "Source",
      "Industry",
      "Won Value",
      "Created By",
      "Created At",
      "ID",
    ];

    const rows = filteredLeads.map((lead) => [
      lead.status,
      lead.site_name || "",
      lead.project_size || "",
      lead.customer_name,
      lead.customer_contact || "",
      lead.budget || "",
      lead.customer_email || "",
      lead.lead_source || "",
      lead.industry_name || "",
      lead.won_value || "",
      lead.created_by_name || "",
      new Date(lead.created_at).toLocaleDateString(),
      lead.id,
    ]);

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `archived-leads-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast.success("Leads exported successfully");
  };

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-4">
            <Button
              variant="ghost"
              onClick={() => navigate("/dashboard")}
              className="mb-2"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Button>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">Archived Leads</h1>
              </div>
              <p className="text-sm text-muted-foreground">
                View and manage leads that have been won or lost
              </p>
            </div>
          </div>

          {/* Filters */}
          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6">
              <div className="flex flex-col gap-3">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search archived leads..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="won">Won</SelectItem>
                      <SelectItem value="lost">Lost</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button onClick={exportToCSV} variant="outline" className="w-full">
                    <Download className="mr-2 h-4 w-4" />
                    Export CSV
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Leads Table */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle>Archived Leads ({filteredLeads.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No archived leads found
                </div>
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="sm:hidden space-y-3">
                    {filteredLeads.map((lead) => (
                      <Card key={lead.id} className="border-border/60 bg-background/60">
                        <CardContent className="p-4">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-base">{lead.customer_name}</h3>
                                {lead.site_name && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                    <BriefcaseBusiness className="h-3 w-3" />
                                    <span className="truncate">{lead.site_name}</span>
                                  </div>
                                )}
                                {lead.project_size && (
                                  <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                                    <Ruler className="h-3 w-3" />
                                    <span className="truncate">{lead.project_size}</span>
                                  </div>
                                )}
                              </div>
                              {getStatusBadge(lead.status)}
                            </div>

                            {lead.won_value && (
                              <div className="flex items-center gap-2 text-sm text-green-600 font-medium">
                                <DollarSign className="h-3 w-3" />
                                <span>Won Value: ${lead.won_value.toLocaleString()}</span>
                              </div>
                            )}

                            {lead.customer_contact && (
                              <div className="flex items-center gap-2 text-sm">
                                <Phone className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">{lead.customer_contact}</span>
                              </div>
                            )}

                            {lead.photo_count && lead.photo_count > 0 && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <ImageIcon className="h-3 w-3" />
                                <span>{lead.photo_count} photo{lead.photo_count !== 1 ? "s" : ""}</span>
                              </div>
                            )}

                            <div className="flex items-center justify-between pt-2 border-t border-border/60">
                              <span className="text-xs text-muted-foreground">
                                Created: {new Date(lead.created_at).toLocaleDateString()}
                              </span>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => navigate(`/leads/${lead.id}`)}
                                  className="h-8 w-8 p-0"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRestoreClick(lead)}
                                  className="h-8 w-8 p-0"
                                  title="Un-archive Lead"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden sm:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Status</TableHead>
                          <TableHead>Project</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Won Value</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredLeads.map((lead) => (
                          <TableRow key={lead.id}>
                            <TableCell>{getStatusBadge(lead.status)}</TableCell>
                            <TableCell className="font-medium">
                              <div className="flex flex-col">
                                <span className="truncate max-w-[18rem]">{lead.site_name || "—"}</span>
                                {lead.photo_count && lead.photo_count > 0 && (
                                  <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                                    <ImageIcon className="h-3 w-3" />
                                    {lead.photo_count} photo{lead.photo_count !== 1 ? "s" : ""}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{lead.customer_name}</TableCell>
                            <TableCell>
                              {lead.customer_contact ? (
                                <div className="flex items-center gap-2">
                                  <Phone className="h-3 w-3 text-muted-foreground" />
                                  <span>{lead.customer_contact}</span>
                                </div>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell>
                              {lead.won_value ? (
                                <span className="text-green-600 font-medium">
                                  ${lead.won_value.toLocaleString()}
                                </span>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => navigate(`/leads/${lead.id}`)}
                                  title="View lead"
                                >
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleRestoreClick(lead)}
                                  title="Un-archive Lead"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Restore Dialog */}
          <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Un-archive Lead</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <p className="text-sm text-muted-foreground">
                  Select a new status for this lead to move it back to the active dashboard.
                </p>
                <div className="space-y-2">
                  <Label htmlFor="restore-status">New Status</Label>
                  <Select
                    value={restoreStatus}
                    onValueChange={setRestoreStatus}
                  >
                    <SelectTrigger id="restore-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RESTORE_STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setRestoreDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleRestore}>Un-archive Lead</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </AppShell>
    </RequireAuth>
  );
}