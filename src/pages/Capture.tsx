import { useState, useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/providers/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, Save, Building2, User, Mail, Phone, FileText, DollarSign, Calendar } from "lucide-react";

interface Industry {
  id: number;
  name: string;
}

export default function Capture() {
  const { session } = useSession();
  const [loading, setLoading] = useState(false);
  const [fetchingIndustries, setFetchingIndustries] = useState(true);
  const [industries, setIndustries] = useState<Industry[]>([]);

  const [formData, setFormData] = useState({
    lead_source: "",
    customer_name: "",
    customer_contact: "",
    customer_email: "",
    project_description: "",
    project_size: "",
    power_required: false,
    rubbish_removal: false,
    budget: "",
    timeframe: "",
    industry_id: "",
  });

  useEffect(() => {
    fetchIndustries();
  }, []);

  const fetchIndustries = async () => {
    try {
      const { data, error } = await supabase
        .from("industries")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setIndustries(data || []);
    } catch (error) {
      console.error("Error fetching industries:", error);
      toast.error("Failed to load industries");
    } finally {
      setFetchingIndustries(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customer_name.trim()) {
      toast.error("Customer name is required");
      return;
    }

    if (!session?.user?.id) {
      toast.error("You must be logged in to capture leads");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.from("leads").insert({
        lead_source: formData.lead_source || null,
        customer_name: formData.customer_name.trim(),
        customer_contact: formData.customer_contact.trim() || null,
        customer_email: formData.customer_email.trim() || null,
        project_description: formData.project_description.trim() || null,
        project_size: formData.project_size.trim() || null,
        power_required: formData.power_required,
        rubbish_removal: formData.rubbish_removal,
        budget: formData.budget ? parseFloat(formData.budget) : null,
        timeframe: formData.timeframe.trim() || null,
        industry_id: formData.industry_id ? parseInt(formData.industry_id) : null,
        created_by: session.user.id,
      });

      if (error) throw error;

      toast.success("Lead captured successfully!");

      // Reset form
      setFormData({
        lead_source: "",
        customer_name: "",
        customer_contact: "",
        customer_email: "",
        project_description: "",
        project_size: "",
        power_required: false,
        rubbish_removal: false,
        budget: "",
        timeframe: "",
        industry_id: "",
      });
    } catch (error) {
      console.error("Error capturing lead:", error);
      toast.error("Failed to capture lead. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <FileText className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-semibold tracking-tight">Capture a Lead</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Mobile-first form for on-site lead capture
            </p>
          </div>

          <Card className="border-border/60 bg-background/60">
            <CardHeader>
              <CardTitle className="text-lg">Lead Information</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Lead Source */}
                <div className="space-y-2">
                  <Label htmlFor="lead_source" className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Lead Source
                  </Label>
                  <Input
                    id="lead_source"
                    placeholder="e.g., Trade show, Referral, Website"
                    value={formData.lead_source}
                    onChange={(e) =>
                      setFormData({ ...formData, lead_source: e.target.value })
                    }
                  />
                </div>

                {/* Customer Name */}
                <div className="space-y-2">
                  <Label htmlFor="customer_name" className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Customer Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="customer_name"
                    placeholder="Enter customer name"
                    value={formData.customer_name}
                    onChange={(e) =>
                      setFormData({ ...formData, customer_name: e.target.value })
                    }
                    required
                  />
                </div>

                {/* Customer Contact */}
                <div className="space-y-2">
                  <Label htmlFor="customer_contact" className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Contact Number
                  </Label>
                  <Input
                    id="customer_contact"
                    placeholder="Enter phone number"
                    value={formData.customer_contact}
                    onChange={(e) =>
                      setFormData({ ...formData, customer_contact: e.target.value })
                    }
                  />
                </div>

                {/* Customer Email */}
                <div className="space-y-2">
                  <Label htmlFor="customer_email" className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    Email Address
                  </Label>
                  <Input
                    id="customer_email"
                    type="email"
                    placeholder="Enter email address"
                    value={formData.customer_email}
                    onChange={(e) =>
                      setFormData({ ...formData, customer_email: e.target.value })
                    }
                  />
                </div>

                {/* Industry */}
                <div className="space-y-2">
                  <Label htmlFor="industry_id" className="flex items-center gap-2">
                    <Building2 className="h-4 w-4" />
                    Industry
                  </Label>
                  <Select
                    value={formData.industry_id}
                    onValueChange={(value) =>
                      setFormData({ ...formData, industry_id: value })
                    }
                    disabled={fetchingIndustries}
                  >
                    <SelectTrigger id="industry_id">
                      <SelectValue placeholder="Select industry" />
                    </SelectTrigger>
                    <SelectContent>
                      {industries.map((industry) => (
                        <SelectItem key={industry.id} value={industry.id.toString()}>
                          {industry.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Project Description */}
                <div className="space-y-2">
                  <Label htmlFor="project_description" className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Project Description
                  </Label>
                  <Textarea
                    id="project_description"
                    placeholder="Describe the project..."
                    rows={3}
                    value={formData.project_description}
                    onChange={(e) =>
                      setFormData({ ...formData, project_description: e.target.value })
                    }
                  />
                </div>

                {/* Project Size */}
                <div className="space-y-2">
                  <Label htmlFor="project_size">Project Size</Label>
                  <Input
                    id="project_size"
                    placeholder="e.g., Small, Medium, Large"
                    value={formData.project_size}
                    onChange={(e) =>
                      setFormData({ ...formData, project_size: e.target.value })
                    }
                  />
                </div>

                {/* Budget */}
                <div className="space-y-2">
                  <Label htmlFor="budget" className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    Budget
                  </Label>
                  <Input
                    id="budget"
                    type="number"
                    step="0.01"
                    placeholder="Enter budget amount"
                    value={formData.budget}
                    onChange={(e) =>
                      setFormData({ ...formData, budget: e.target.value })
                    }
                  />
                </div>

                {/* Timeframe */}
                <div className="space-y-2">
                  <Label htmlFor="timeframe" className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Timeframe
                  </Label>
                  <Input
                    id="timeframe"
                    placeholder="e.g., ASAP, Next month, Q3 2025"
                    value={formData.timeframe}
                    onChange={(e) =>
                      setFormData({ ...formData, timeframe: e.target.value })
                    }
                  />
                </div>

                {/* Checkboxes */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="power_required"
                      checked={formData.power_required}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, power_required: checked as boolean })
                      }
                    />
                    <Label htmlFor="power_required" className="cursor-pointer">
                      Power Required
                    </Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="rubbish_removal"
                      checked={formData.rubbish_removal}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, rubbish_removal: checked as boolean })
                      }
                    />
                    <Label htmlFor="rubbish_removal" className="cursor-pointer">
                      Rubbish Removal Required
                    </Label>
                  </div>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading}
                  size="lg"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save Lead
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </RequireAuth>
  );
}