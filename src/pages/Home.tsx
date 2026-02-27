import { Navigate } from "react-router-dom";
import { useSession } from "@/providers/SessionProvider";

export default function Home() {
  const { session, profile, loading } = useSession();

  console.log("Home.tsx - session:", session);
  console.log("Home.tsx - profile:", profile);
  console.log("Home.tsx - loading:", loading);
  console.log("Home.tsx - profile?.role:", profile?.role);

  if (loading) return null;
  if (!session) return <Navigate to="/login" replace />;

  if (profile?.role === "admin") {
    console.log("Home.tsx - Redirecting to /dashboard");
    return <Navigate to="/dashboard" replace />;
  }
  console.log("Home.tsx - Redirecting to /capture");
  return <Navigate to="/capture" replace />;
}