import { Auth } from "@supabase/auth-ui-react";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/providers/SessionProvider";
import qepoxyLogo from "@/assets/qepoxy-logos.png";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function Login() {
  const { session, loading, signOut } = useSession();

  // Custom login handler for debugging
  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = (document.getElementById('email') as HTMLInputElement).value;
    const password = (document.getElementById('password') as HTMLInputElement).value;
    
    console.log("Attempting manual login with:", email);
    toast.info("Signing in...");
    
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.error("Login error:", error);
      toast.error(`Login failed: ${error.message} (${error.status || 'No status'})`);
    } else {
      console.log("Login success:", data);
      toast.success("Login successful!");
    }
  };

  const handleFixAccount = async () => {
    try {
      toast.info("Repairing account... this may take a few seconds.");
      const { data, error } = await supabase.functions.invoke('create-admin-user');
      
      if (error) {
        throw error;
      }
      
      if (data?.error) {
        throw new Error(data.error);
      }
      
      toast.success(data?.message || "Account repaired successfully! You can now log in.");
    } catch (error: any) {
      console.error("Error repairing account:", error);
      toast.error(`Repair failed: ${error.message || "Unknown error"}`);
    }
  };

  const handleClearSession = async () => {
    try {
      await signOut();
      toast.success("Session cleared. Please sign in again.");
    } catch (error) {
      toast.error("Failed to clear session");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (session) return <Navigate to="/" replace />;

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(12,74,110,0.18),transparent_65%)]" />
      <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-10">
        <div className="mb-6 flex items-center justify-center">
          <img
            src={qepoxyLogo}
            alt="Qepoxy"
            className="h-12 w-auto opacity-95 sm:h-14"
          />
        </div>

        <Card className="rounded-3xl border-border/60 bg-card/85 p-6 shadow-sm backdrop-blur sm:p-8">
          <div className="text-left">
            <div className="text-2xl font-semibold tracking-tight">Sign in</div>
            <div className="mt-1 text-sm text-muted-foreground">
              Use your Qepoxy email to access lead capture and the admin dashboard.
            </div>
          </div>

          <div className="mt-6">
            <div className="tabs mb-4 flex gap-2 justify-center">
               {/* Optional: Add tabs to switch between Auth UI and Manual Form if needed */}
            </div>

            <Auth
              supabaseClient={supabase}
              providers={[]}
              view="sign_in"
              showLinks={false}
              appearance={{
                theme: ThemeSupa,
                style: {
                  container: { width: "100%" },
                  button: { borderRadius: 14 },
                  input: { borderRadius: 14 },
                  anchor: { color: "hsl(var(--brand-ink))" },
                },
                variables: {
                  default: {
                    colors: {
                      brand: "hsl(var(--brand))",
                      brandAccent: "hsl(var(--brand-strong))",
                      inputBackground: "hsl(var(--muted))",
                      inputText: "hsl(var(--foreground))",
                    },
                    radii: {
                      borderRadiusButton: "14px",
                      inputBorderRadius: "14px",
                    },
                  },
                },
              }}
              theme="light"
            />
            
            {/* Fallback Manual Login Form for debugging */}
            <div className="mt-8 border-t pt-4">
              <div className="text-xs text-muted-foreground mb-2 text-center uppercase tracking-wider font-semibold">
                Debug Login
              </div>
              <form onSubmit={handleManualLogin} className="space-y-3">
                <input 
                  id="email" 
                  type="email" 
                  placeholder="Email" 
                  className="w-full px-3 py-2 border rounded-md text-sm"
                  defaultValue="chris@qepoxy.com.au"
                />
                <input 
                  id="password" 
                  type="password" 
                  placeholder="Password" 
                  className="w-full px-3 py-2 border rounded-md text-sm"
                  defaultValue="Holden86!"
                />
                <Button type="submit" variant="secondary" className="w-full h-8 text-xs">
                  Try Manual Login
                </Button>
              </form>
            </div>

          </div>

          <div className="mt-4 pt-4 border-t border-border/60 space-y-3">
            <div className="text-center text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Link to="/signup">
                <Button variant="link" className="h-auto p-0 text-sm">
                  Sign up
                </Button>
              </Link>
            </div>
            <div className="text-center flex flex-col gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearSession}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear session and try again
              </Button>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleFixAccount}
                className="text-xs text-blue-500 hover:text-blue-600 font-medium"
              >
                Repair Login (Click if stuck)
              </Button>
            </div>
          </div>
        </Card>

        <div className="mt-6 text-center text-xs text-muted-foreground">
          If you need access, ask an admin to create your account.
        </div>
      </div>
    </div>
  );
}