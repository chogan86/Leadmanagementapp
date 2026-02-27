import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth, RequireRole } from "@/components/auth/RequireAuth";

export default function Dashboard() {
  return (
    <RequireAuth>
      <AppShell>
        <RequireRole allow={["admin"]} />
        <div className="space-y-2">
          <div className="text-2xl font-semibold tracking-tight">Lead dashboard</div>
          <div className="text-sm text-muted-foreground">
            Filter, progress, export, and report on leads.
          </div>

          <div className="mt-6 rounded-2xl border border-border/60 bg-background/60 p-4 text-sm text-muted-foreground">
            Next: I’m wiring the table + filters + status workflow.
          </div>
        </div>
      </AppShell>
    </RequireAuth>
  );
}
