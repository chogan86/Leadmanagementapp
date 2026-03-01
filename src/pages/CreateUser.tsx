import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

export default function CreateUser() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      console.log("Creating user with:", { email, password, fullName });

      // Step 1: Create the user
      const { data: userData, error: userError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: 'admin'
          }
        }
      });

      if (userError) {
        console.error("Error creating user:", userError);
        throw userError;
      }

      console.log("User created:", userData);

      if (!userData.user) {
        throw new Error("No user data returned");
      }

      // Step 2: Wait a moment for the trigger
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Step 3: Check if profile was created
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userData.user.id)
        .maybeSingle();

      console.log("Profile data:", profileData);

      // Step 4: If profile wasn't created, create it manually
      if (!profileData) {
        console.log("Profile not created by trigger, creating manually");
        const { error: insertError } = await supabase
          .from("profiles")
          .insert({
            id: userData.user.id,
            full_name: fullName,
            role: 'admin',
          });

        if (insertError) {
          console.error("Error creating profile:", insertError);
          throw insertError;
        }
      }

      toast.success("User created successfully!");
      
      // Step 5: Sign in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        console.error("Error signing in:", signInError);
        throw signInError;
      }

      toast.success("Signed in successfully!");
      navigate("/dashboard");

    } catch (error: any) {
      console.error("Error:", error);
      toast.error(error.message || "Failed to create user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background p-8 flex items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Create Admin User</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@qepoxy.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="admin123"
                required
                minLength={6}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Admin User"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating..." : "Create User & Sign In"}
            </Button>
          </form>
          <div className="mt-4 text-sm text-muted-foreground">
            <p>This will:</p>
            <ol className="list-decimal list-inside mt-2 space-y-1">
              <li>Create a new user account</li>
              <li>Create a profile with admin role</li>
              <li>Sign you in automatically</li>
              <li>Redirect to the dashboard</li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}