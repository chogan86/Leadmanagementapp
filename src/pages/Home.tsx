import { Navigate } from "react-router-dom";
import { useSession } from "@/providers/SessionProvider";

export default function Home() {
  const { session, profile, loading } = useSession();

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;

  if (profile?.role === "admin") return <Navigate to="/dashboard" replace />;
  return <Navigate to="/capture" replace />;
}
