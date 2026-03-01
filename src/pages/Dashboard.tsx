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
import { Search, Filter, Download, Edit2, Eye, Loader2, DollarSign, Phone, Mail, Plus, Image as ImageIcon, Users as UsersIcon, Ruler, BriefcaseBusiness, Archive } from "lucide-react";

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

const STATUS_OPTIONS = [
  { value: "new", label: "New", color: "bg-blue-500" },
  { value: "required initial contact", label: "Required Initial Contact", color: "bg-yellow-500" },
  { value: "requires site visit", label: "Requires Site Visit", color: "bg-orange-500" },
  { value: "quoting stage", label: "Quoting Stage", color: "bg-purple-500" },
  { value: "on hold", label: "On Hold", color: "bg-gray-500" },
  { value: "won", label: "Won", color: "bg-green-500" },
  { value: "lost", label: "Lost", color: "bg-red-500" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { profile } = useSession();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    won: 0,
    lost: 0,
    new: 0,
    active: 0
  });
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    status: "",
    won_value: "",
  });
  const [unansweredQuestions, setUnansweredQuestions] = useState(0);
  const [leadsWithUnanswered, setLeadsWithUnanswered] = useState<Set<number>>(new Set());
  const [showOnlyUnanswered, setShowOnlyUnanswered] = useState(false);

  useEffect(() => {
    fetchLeads();
    fetchUnansweredQuestions();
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
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Calculate stats from all leads
      const allLeads = data || [];
      const newStats = {
        total: allLeads.length,
        won: allLeads.filter((l: any) => l.status === "won").length,
        lost: allLeads.filter((l: any) => l.status === "lost").length,
        new: allLeads.filter((l: any) => l.status === "new").length,
        active: allLeads.filter((l: any) => l.status !== "won" && l.status !== "lost").length
      };
      setStats(newStats);

      // Filter out won and lost leads for the main dashboard
      const activeLeads = allLeads.filter(
        (lead: any) => lead.status !== "won" && lead.status !== "lost"
      );

      const formattedLeads = activeLeads.map((lead: any) => ({
        ...lead,
        industry_name: lead.industries?.name,
        created_by_name: lead.profiles?.full_name,
      }));

      // Fetch photo counts for all leads
      const leadIds = formattedLeads.map((l) => l.id);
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

        // Fetch unanswered questions for all leads
        const { data: questionsData, error: questionsError } = await supabase
          .from("lead_notes")
          .select("lead_id")
          .in("lead_id", leadIds)
          .eq("is_question", true)
          .eq("is_answered", false);

        if (!questionsError && questionsData) {
          const leadsWithQuestions = new Set(questionsData.map((q: any) => q.lead_id));
          setLeadsWithUnanswered(leadsWithQuestions);
        } else {
          setLeadsWithUnanswered(new Set());
        }
      }

      setLeads(formattedLeads);
    } catch (error) {
      console.error("Error fetching leads:", error);
      toast.error("Failed to load leads");
    } finally {
      setLoading(false);
    }
  };

  const fetchUnansweredQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from("lead_notes")
        .select("lead_id")
        .eq("is_question", true)
        .eq("is_answered", false);

      if (error) throw error;
      setUnansweredQuestions(data?.length || 0);
    } catch (error) {
      console.error("Error fetching unanswered questions:", error);
    }
  };

  const handleEditClick = (lead: Lead) => {
    setSelectedLead(lead);
    setEditForm({
      status: lead.status,
      won_value: lead.won_value ? lead.won_value.toString() : "",
    });
    setEditDialogOpen(true);
  };

  const handleStatusUpdate = async () => {
    if (!selectedLead) return;

    try {
      const updateData: any = {
        status: editForm.status,
      };

      if (editForm.status === "won" && editForm.won_value) {
        updateData.won_value = parseFloat(editForm.won_value);
      } else if (editForm.status !== "won") {
        updateData.won_value = null;
      }

      console.log("Updating lead with data:", updateData);

      const { error } = await supabase
        .from("leads")
        .update(updateData)
        .eq("id", selectedLead.id);

      if (error) throw error;

      console.log("Lead updated successfully");
      toast.success("Lead updated successfully");
      setEditDialogOpen(false);
      fetchLeads();
    } catch (error) {
      console.error("Error updating lead:", error);
      toast.error("Failed to update lead");
    }
  };

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      lead.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (lead.customer_contact && lead.customer_contact.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (lead.customer_email && lead.customer_email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (lead.lead_source && lead.lead_source.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
    const matchesUnanswered = !showOnlyUnanswered || leadsWithUnanswered.has(lead.id);

    return matchesSearch && matchesStatus && matchesUnanswered;
  });

  const getStatusBadge = (status: string) => {
    const statusOption = STATUS_OPTIONS.find((s) => s.value === status);
    return (
      <Badge className={`${statusOption?.color || "bg-gray-500"} text-white`}>
        {statusOption?.label || status}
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
    a.download = `leads-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast.success("Leads exported successfully");
  };

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Filter className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-semibold tracking-tight">Lead Dashboard</h1>
                {unansweredQuestions > 0 && (
                  <Badge variant="destructive" className="ml-2">
                    {unansweredQuestions} unanswered question{unansweredQuestions !== 1 ? "s" : ""}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Filter, progress, export, and report on leads
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              {profile?.role === "admin" && (
                <Button onClick={() => navigate("/users")} variant="outline" className="w-full sm:w-auto">
                  <UsersIcon className="mr-2 h-4 w-4" />
                  Manage Users
                </Button>
              )}
              <Button onClick={() => navigate("/archived-leads")} variant="outline" className="w-full sm:w-auto">
                <Archive className="mr-2 h-4 w-4" />
                Archived Leads
              </Button>
              <Button onClick={() => navigate("/capture")} className="w-full sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Capture Lead
              </Button>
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
                      placeholder="Search by name, contact, email, or source..."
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
                      {STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant={showOnlyUnanswered ? "default" : "outline"}
                    onClick={() => setShowOnlyUnanswered(!showOnlyUnanswered)}
                    className={showOnlyUnanswered ? "bg-red-600 hover:bg-red-700" : ""}
                  >
                    {showOnlyUnanswered ? "Show All" : "Needs Answer"}
                  </Button>
                </div>
                <Button onClick={exportToCSV} variant="outline" className="w-full sm:w-auto">
                  <Download className="mr-2 h-4 w-4" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{stats.active}</div>
                <div className="text-sm text-muted-foreground">Active Leads</div>
              </CardContent>
            </Card>
            <Card 
              className="border-border/60 bg-background/60 cursor-pointer hover:bg-background/80 transition-colors"
              onClick={() => navigate("/archived-leads")}
            >
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-green-600">
                  {stats.won}
                </div>
                <div className="text-sm text-muted-foreground">Won</div>
              </CardContent>
            </Card>
            <Card 
              className="border-border/60 bg-background/60 cursor-pointer hover:bg-background/80 transition-colors"
              onClick={() => navigate("/archived-leads")}
            >
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-red-600">
                  {stats.lost}
                </div>
                <div className="text-sm text-muted-foreground">Lost</div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-blue-600">
                  {stats.new}
                </div>
                <div className="text-sm text-muted-foreground">New</div>
              </CardContent>
            </Card>
          </div>

          {/* Leads Table */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle>Leads ({filteredLeads.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No leads found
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
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-semibold text-base">{lead.customer_name}</h3>
                                  {leadsWithUnanswered.has(lead.id) && (
                                    <Badge variant="destructive" className="text-xs">
                                      Needs Answer
                                    </Badge>
                                  )}
                                </div>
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

                            {lead.customer_contact && (
                              <div className="flex items-center gap-2 text-sm">
                                <Phone className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">{lead.customer_contact}</span>
                              </div>
                            )}

                            {lead.budget && (
                              <div className="flex items-center gap-2 text-sm">
                                <DollarSign className="h-3 w-3 text-muted-foreground" />
                                <span className="text-muted-foreground">Budget: ${lead.budget.toLocaleString()}</span>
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
                                  onClick={() => handleEditClick(lead)}
                                  className="h-8 w-8 p-0"
                                >
                                  <Edit2 className="h-4 w-4" />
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
                          <TableHead>Size</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Budget</TableHead>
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
                            <TableCell>{lead.project_size || "—"}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{lead.customer_name}</span>
                                {leadsWithUnanswered.has(lead.id) && (
                                  <Badge variant="destructive" className="text-xs">
                                    Needs Answer
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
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
                              {lead.budget ? `$${lead.budget.toLocaleString()}` : "—"}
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
                                  onClick={() => handleEditClick(lead)}
                                  title="Update status"
                                >
                                  <Edit2 className="h-4 w-4" />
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

          {/* Edit Dialog */}
          <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Update Lead Status</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                {selectedLead && (
                  <div className="space-y-2">
                    <div className="text-sm font-medium">Customer: {selectedLead.customer_name}</div>
                    <div className="text-sm text-muted-foreground">
                      Created: {new Date(selectedLead.created_at).toLocaleDateString()}
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={editForm.status}
                    onValueChange={(value) => setEditForm({ ...editForm, status: value })}
                  >
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {editForm.status === "won" && (
                  <div className="space-y-2">
                    <Label htmlFor="won_value" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Won Value
                    </Label>
                    <Input
                      id="won_value"
                      type="number"
                      step="0.01"
                      placeholder="Enter the final contract value"
                      value={editForm.won_value}
                      onChange={(e) =>
                        setEditForm({ ...editForm, won_value: e.target.value })
                      }
                    />
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleStatusUpdate}>Update Lead</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </AppShell>
    </RequireAuth>
  );
}