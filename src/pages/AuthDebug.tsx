import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function AuthDebug() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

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
      const { data, error } = await supabase.auth.signUp({
        email: 'admin@qepoxy.com',
        password: 'admin123',
        options: {
          data: {
            full_name: 'Admin User',
            role: 'admin'
          }
        }
      });

      if (error) throw error;

      toast.success("User created successfully!");
      checkAuth();
    } catch (error: any) {
      console.error("Error signing up:", error);
      toast.error(error.message || "Failed to sign up");
    }
  };

  const handleSignIn = async () => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: 'admin@qepoxy.com',
        password: 'admin123',
      });

      if (error) throw error;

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

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Auth Debug Page</h1>

        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4 flex-wrap">
              <Button onClick={handleSignUp}>Sign Up (admin@qepoxy.com)</Button>
              <Button onClick={handleSignIn}>Sign In (admin@qepoxy.com)</Button>
              <Button onClick={handleSignOut} variant="outline">Sign Out</Button>
              <Button onClick={checkAuth} variant="secondary">Refresh</Button>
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
            <p>1. Click "Sign Up" to create the admin user</p>
            <p>2. The trigger will automatically create the profile</p>
            <p>3. Click "Sign In" to log in</p>
            <p>4. Check the Session and Profile sections to verify</p>
            <p>5. Once logged in, go to <a href="/dashboard" className="text-primary hover:underline">/dashboard</a></p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}