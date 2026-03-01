import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function AuthDebug() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("admin@qepoxy.com");
  const [password, setPassword] = useState("admin123");
  const [fullName, setFullName] = useState("Admin User");

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      setSession(sessionData.session);

      if (sessionData.session?.user) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", sessionData.session.user.id)
          .maybeSingle();
        setProfile(profileData);
      }
    } catch (error) {
      console.error("Error checking auth:", error);
      toast.error("Error checking auth");
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async () => {
    try {
      console.log("Attempting to sign up with:", { email, password, fullName });
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: 'admin'
          }
        }
      });

      console.log("Sign up response:", { data, error });

      if (error) {
        console.error("Sign up error:", error);
        throw error;
      }

      toast.success("User created successfully! Please check your email or try signing in.");
      
      // Wait a moment for the trigger to create the profile
      setTimeout(() => {
        checkAuth();
      }, 1000);
    } catch (error: any) {
      console.error("Error signing up:", error);
      toast.error(error.message || "Failed to sign up");
    }
  };

  const handleSignIn = async () => {
    try {
      console.log("Attempting to sign in with:", { email, password });
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      console.log("Sign in response:", { data, error });

      if (error) {
        console.error("Sign in error:", error);
        throw error;
      }

      toast.success("Signed in successfully!");
      checkAuth();
    } catch (error: any) {
      console.error("Error signing in:", error);
      toast.error(error.message || "Failed to sign in");
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      toast.success("Signed out successfully!");
      checkAuth();
    } catch (error: any) {
      console.error("Error signing out:", error);
      toast.error(error.message || "Failed to sign out");
    }
  };

  const handleCreateProfile = async () => {
    if (!session?.user) {
      toast.error("Please sign in first");
      return;
    }

    try {
      const { error } = await supabase
        .from("profiles")
        .insert({
          id: session.user.id,
          full_name: fullName,
          role: 'admin',
        });

      if (error) throw error;

      toast.success("Profile created successfully!");
      checkAuth();
    } catch (error: any) {
      console.error("Error creating profile:", error);
      toast.error(error.message || "Failed to create profile");
    }
  };

  const handleCreateChrisUser = async () => {
    try {
      console.log("Invoking create-admin-user edge function for Chris...");
      const { data, error } = await supabase.functions.invoke('create-admin-user', {
        body: {},
      });

      if (error) throw error;

      console.log("Edge function response:", data);
      toast.success("Chris admin user created successfully! Please try logging in.");
    } catch (error: any) {
      console.error("Error creating Chris user:", error);
      toast.error(error.message || "Failed to create Chris user");
    }
  };

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Auth Debug Page</h1>

        <Card>
          <CardHeader>
            <CardTitle>User Input</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@qepoxy.com"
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
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4 flex-wrap">
              <Button onClick={handleSignUp}>Sign Up (Client)</Button>
              <Button onClick={handleSignIn}>Sign In</Button>
              <Button onClick={handleSignOut} variant="outline">Sign Out</Button>
              <Button onClick={handleCreateProfile} variant="secondary">Create Profile</Button>
              <Button onClick={checkAuth} variant="ghost">Refresh</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Session</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div>Loading...</div>
            ) : session ? (
              <pre className="bg-muted p-4 rounded-lg overflow-auto text-xs">
                {JSON.stringify(session, null, 2)}
              </pre>
            ) : (
              <div className="text-muted-foreground">No session</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div>Loading...</div>
            ) : profile ? (
              <pre className="bg-muted p-4 rounded-lg overflow-auto text-xs">
                {JSON.stringify(profile, null, 2)}
              </pre>
            ) : (
              <div className="text-muted-foreground">No profile</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Instructions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>1. Enter your email, password, and full name above</p>
            <p>2. Click "Sign Up" to create the user</p>
            <p>3. If the trigger doesn't create the profile, click "Create Profile"</p>
            <p>4. Click "Sign In" to log in</p>
            <p>5. Check the Session and Profile sections to verify</p>
            <p>6. Once logged in with a profile, go to <a href="/dashboard" className="text-primary hover:underline">/dashboard</a></p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}