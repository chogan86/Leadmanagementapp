import { Navigate } from "react-router-dom";
import { useSession } from "@/providers/SessionProvider";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function Home() {
  const { session, loading, profile } = useSession();

  useEffect(() => {
    // If we have a session but no profile after 3 seconds, sign out
    const timer = setTimeout(async () => {
      if (session && !profile && !loading) {
        console.log("[Home] Session exists but no profile, signing out");
        await supabase.auth.signOut();
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [session, profile, loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <div className="text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // If we have a session and profile, go to dashboard
  if (profile) {
    return <Navigate to="/dashboard" replace />;
  }

  // If we have a session but no profile, show loading
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
        <div className="text-muted-foreground">Loading your profile...</div>
      </div>
    </div>
  );
}