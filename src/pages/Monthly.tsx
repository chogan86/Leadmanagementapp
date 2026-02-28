import { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Loader2, DollarSign, Calendar, User } from "lucide-react";

interface Lead {
  id: number;
  customer_name: string;
  status: string;
  won_value: number | null;
  created_at: string;
  status_changed_at: string;
  created_by_name?: string;
  has_unanswered_questions?: boolean;
}

export default function Monthly() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    fetchLeads();
  }, [currentDate]);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      // Set endOfMonth to the end of the last day (23:59:59.999)
      const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
      endOfMonth.setHours(23, 59, 59, 999);

      console.log("Fetching leads for date range:", {
        startOfMonth: startOfMonth.toISOString(),
        endOfMonth: endOfMonth.toISOString(),
        startOfMonthLocal: startOfMonth.toLocaleString(),
        endOfMonthLocal: endOfMonth.toLocaleString(),
      });

      const { data, error } = await supabase
        .from("leads")
        .select(`
          *,
          profiles!leads_created_by_fkey(full_name)
        `)
        .gte("status_changed_at", startOfMonth.toISOString())
        .lte("status_changed_at", endOfMonth.toISOString())
        .in("status", ["won", "lost"])
        .order("status_changed_at", { ascending: false });

      if (error) throw error;

      console.log("Fetched leads:", data?.length, "leads");

      const formattedLeads = (data || []).map((lead: any) => ({
        ...lead,
        created_by_name: lead.profiles?.full_name,
      }));

      // Fetch unanswered questions for all leads
      const leadIds = formattedLeads.map((l) => l.id);
      if (leadIds.length > 0) {
        const { data: questionsData, error: questionsError } = await supabase
          .from("lead_notes")
          .select("lead_id")
          .in("lead_id", leadIds)
          .eq("is_question", true)
          .eq("is_answered", false);

        if (!questionsError && questionsData) {
          const leadsWithQuestions = new Set(questionsData.map((q: any) => q.lead_id));
          formattedLeads.forEach((lead: Lead) => {
            lead.has_unanswered_questions = leadsWithQuestions.has(lead.id);
          });
        }
      }

      setLeads(formattedLeads);
    } catch (error) {
      console.error("Error fetching monthly leads:", error);
    } finally {
      setLoading(false);
    }
  };

  const navigateMonth = (direction: "prev" | "next") => {
    const newDate = new Date(currentDate);
    if (direction === "prev") {
      newDate.setMonth(newDate.getMonth() - 1);
    } else {
      newDate.setMonth(newDate.getMonth() + 1);
    }
    setCurrentDate(newDate);
  };

  const wonLeads = leads.filter((l) => l.status === "won");
  const lostLeads = leads.filter((l) => l.status === "lost");
  const totalWonValue = wonLeads.reduce((sum, lead) => sum + (lead.won_value || 0), 0);
  const winRate = leads.length > 0 ? (wonLeads.length / leads.length) * 100 : 0;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-semibold tracking-tight">Monthly Won/Lost</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Navigate month-by-month and view totals
            </p>
          </div>

          {/* Month Selector */}
          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => navigateMonth("prev")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="text-center px-4">
                  <h2 className="text-xl sm:text-2xl font-bold">
                    {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                  </h2>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => navigateMonth("next")}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold">{wonLeads.length}</div>
                    <div className="text-sm text-muted-foreground">Won</div>
                  </div>
                  <TrendingUp className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold">{lostLeads.length}</div>
                    <div className="text-sm text-muted-foreground">Lost</div>
                  </div>
                  <TrendingDown className="h-8 w-8 text-red-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold text-green-600">
                      ${totalWonValue.toLocaleString()}
                    </div>
                    <div className="text-sm text-muted-foreground">Total Won Value</div>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-2xl font-bold">{winRate.toFixed(1)}%</div>
                    <div className="text-sm text-muted-foreground">Win Rate</div>
                  </div>
                  <TrendingUp className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Leads Table */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle>
                Leads ({leads.length}) - Status Changed This Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : leads.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No won or lost leads for this month
                </div>
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="sm:hidden space-y-3">
                    {leads.map((lead) => (
                      <Card key={lead.id} className="border-border/60 bg-background/60">
                        <CardContent className="p-4">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-semibold text-base">{lead.customer_name}</h3>
                                  {lead.has_unanswered_questions && (
                                    <Badge variant="destructive" className="text-xs">
                                      Needs Answer
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <Badge
                                className={
                                  lead.status === "won"
                                    ? "bg-green-500 text-white"
                                    : "bg-red-500 text-white"
                                }
                              >
                                {lead.status === "won" ? "Won" : "Lost"}
                              </Badge>
                            </div>

                            {lead.won_value && (
                              <div className="flex items-center gap-2 text-sm">
                                <DollarSign className="h-3 w-3 text-green-600" />
                                <span className="text-green-600 font-semibold">
                                  ${lead.won_value.toLocaleString()}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>Status Changed: {new Date(lead.status_changed_at).toLocaleDateString()}</span>
                            </div>

                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <User className="h-3 w-3" />
                              <span>Created By: {lead.created_by_name || "—"}</span>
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
                          <TableHead>Customer</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Value</TableHead>
                          <TableHead>Status Changed</TableHead>
                          <TableHead>Created By</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {leads.map((lead) => (
                          <TableRow key={lead.id}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-2">
                                <span>{lead.customer_name}</span>
                                {lead.has_unanswered_questions && (
                                  <Badge variant="destructive" className="text-xs">
                                    Needs Answer
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                className={
                                  lead.status === "won"
                                    ? "bg-green-500 text-white"
                                    : "bg-red-500 text-white"
                                }
                              >
                                {lead.status === "won" ? "Won" : "Lost"}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              {lead.won_value ? `$${lead.won_value.toLocaleString()}` : "-"}
                            </TableCell>
                            <TableCell>
                              {new Date(lead.status_changed_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell>{lead.created_by_name || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </RequireAuth>
  );
}