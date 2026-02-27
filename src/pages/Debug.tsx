import { useSession } from "@/providers/SessionProvider";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Debug() {
  const { session, profile, loading } = useSession();

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <h1 className="text-2xl font-bold">Debug Info</h1>

          <Card>
            <CardHeader>
              <CardTitle>Session Info</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs overflow-auto">
                {JSON.stringify({ session, profile, loading }, null, 2)}
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Profile Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div><strong>Email:</strong> {session?.user?.email}</div>
                <div><strong>Role:</strong> {profile?.role}</div>
                <div><strong>Full Name:</strong> {profile?.full_name}</div>
                <div><strong>Loading:</strong> {loading ? "Yes" : "No"}</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </AppShell>
    </RequireAuth>
  );
}