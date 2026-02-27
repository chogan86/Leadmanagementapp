import { Navigate, useLocation } from "react-router-dom";
import { useSession, type UserRole } from "@/providers/SessionProvider";
import { Card } from "@/components/ui/card";

function Loader() {
  return (
    <div className="min-h-[70vh] grid place-items-center px-4">
      <Card className="w-full max-w-md rounded-2xl border-border/60 bg-card/80 p-6 text-left shadow-sm backdrop-blur">
        <div className="text-sm text-muted-foreground">Loading your session…</div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full w-2/3 animate-pulse rounded-full bg-primary/60" />
        </div>
      </Card>
    </div>
  );
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useSession();
  const location = useLocation();

  if (loading) return <Loader />;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export function RequireRole({ allow }: { allow: UserRole[] }) {
  const { profile, loading } = useSession();

  if (loading) return <Loader />;

  if (!profile) {
    return (
      <div className="min-h-[70vh] grid place-items-center px-4">
        <Card className="w-full max-w-md rounded-2xl border-border/60 bg-card/80 p-6 text-left shadow-sm backdrop-blur">
          <div className="text-base font-semibold">Profile not ready yet</div>
          <div className="mt-1 text-sm text-muted-foreground">
            Your account exists, but your role profile hasn’t been created yet.
          </div>
          <div className="mt-3 text-sm text-muted-foreground">Try signing out and back in.</div>
        </Card>
      </div>
    );
  }

  if (!allow.includes(profile.role)) {
    return <Navigate to="/" replace />;
  }

  return null;
}
