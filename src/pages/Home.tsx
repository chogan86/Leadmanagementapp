import { Navigate } from "react-router-dom";
import { useSession } from "@/providers/SessionProvider";

export default function Home() {
  const { session, loading } = useSession();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  // Everyone goes to dashboard now
  return <Navigate to="/dashboard" replace />;
}