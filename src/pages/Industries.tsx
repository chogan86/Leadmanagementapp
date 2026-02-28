import { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Plus, Edit2, Trash2, Loader2, Building2 } from "lucide-react";

interface Industry {
  id: number;
  name: string;
  created_at: string;
}

export default function Industries() {
  const [industries, setIndustries] = useState<Industry[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingIndustry, setEditingIndustry] = useState<Industry | null>(null);
  const [deletingIndustry, setDeletingIndustry] = useState<Industry | null>(null);
  const [formData, setFormData] = useState({
    name: "",
  });

  useEffect(() => {
    fetchIndustries();
  }, []);

  const fetchIndustries = async () => {
    try {
      const { data, error } = await supabase
        .from("industries")
        .select("*")
        .order("name");

      if (error) throw error;
      setIndustries(data || []);
    } catch (error) {
      console.error("Error fetching industries:", error);
      toast.error("Failed to load industries");
    } finally {
      setLoading(false);
    }
  };

  const handleAddClick = () => {
    setEditingIndustry(null);
    setFormData({ name: "" });
    setDialogOpen(true);
  };

  const handleEditClick = (industry: Industry) => {
    setEditingIndustry(industry);
    setFormData({ name: industry.name });
    setDialogOpen(true);
  };

  const handleDeleteClick = (industry: Industry) => {
    setDeletingIndustry(industry);
    setDeleteDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Industry name is required");
      return;
    }

    try {
      if (editingIndustry) {
        // Update existing industry
        const { error } = await supabase
          .from("industries")
          .update({ name: formData.name.trim() })
          .eq("id", editingIndustry.id);

        if (error) throw error;
        toast.success("Industry updated successfully");
      } else {
        // Add new industry
        const { error } = await supabase
          .from("industries")
          .insert({ name: formData.name.trim() });

        if (error) throw error;
        toast.success("Industry added successfully");
      }

      setDialogOpen(false);
      fetchIndustries();
    } catch (error) {
      console.error("Error saving industry:", error);
      toast.error("Failed to save industry");
    }
  };

  const handleDelete = async () => {
    if (!deletingIndustry) return;

    try {
      const { error } = await supabase
        .from("industries")
        .delete()
        .eq("id", deletingIndustry.id);

      if (error) throw error;
      toast.success("Industry deleted successfully");
      setDeleteDialogOpen(false);
      fetchIndustries();
    } catch (error) {
      console.error("Error deleting industry:", error);
      toast.error("Failed to delete industry");
    }
  };

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-semibold tracking-tight">Industries</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Manage the industries dropdown used in lead capture
            </p>
          </div>

          {/* Add Industry Card */}
          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6">
              <Button onClick={handleAddClick} className="w-full sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Add Industry
              </Button>
            </CardContent>
          </Card>

          {/* Industries Table */}
          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle>Industries ({industries.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : industries.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No industries found. Add your first industry to get started.
                </div>
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="sm:hidden space-y-3">
                    {industries.map((industry) => (
                      <Card key={industry.id} className="border-border/60 bg-background/60">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                <h3 className="font-semibold">{industry.name}</h3>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                Created: {new Date(industry.created_at).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEditClick(industry)}
                                className="h-8 w-8 p-0"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteClick(industry)}
                                className="h-8 w-8 p-0"
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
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
                          <TableHead>Name</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {industries.map((industry) => (
                          <TableRow key={industry.id}>
                            <TableCell className="font-medium">{industry.name}</TableCell>
                            <TableCell>
                              {new Date(industry.created_at).toLocaleDateString()}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEditClick(industry)}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteClick(industry)}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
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

          {/* Add/Edit Dialog */}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingIndustry ? "Edit Industry" : "Add Industry"}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Industry Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Construction, Manufacturing, Healthcare"
                      value={formData.name}
                      onChange={(e) =>
                        setFormData({ ...formData, name: e.target.value })
                      }
                      autoFocus
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">
                    {editingIndustry ? "Update" : "Add"} Industry
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {/* Delete Confirmation Dialog */}
          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete Industry</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete "{deletingIndustry?.name}"? This action
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </AppShell>
    </RequireAuth>
  );
}