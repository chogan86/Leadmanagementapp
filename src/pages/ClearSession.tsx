import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

export default function ClearSession() {
  const navigate = useNavigate();

  useEffect(() => {
    const clearAndRedirect = async () => {
      try {
        // Sign out from Supabase
        await supabase.auth.signOut();
        
        // Clear all cookies
        document.cookie.split(";").forEach((c) => {
          document.cookie = c
            .replace(/^ +/, "")
            .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
        });
        
        // Clear localStorage
        localStorage.clear();
        
        // Clear sessionStorage
        sessionStorage.clear();
        
        // Redirect to signup
        navigate("/signup", { replace: true });
      } catch (error) {
        console.error("Error clearing session:", error);
        // Even if there's an error, try to redirect
        navigate("/signup", { replace: true });
      }
    };

    clearAndRedirect();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
        <p className="text-muted-foreground">Clearing session...</p>
      </div>
    </div>
  );
}