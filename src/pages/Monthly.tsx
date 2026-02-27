import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth, RequireRole } from "@/components/auth/RequireAuth";

export default function Monthly() {
  return (
    <RequireAuth>
      <AppShell>
        <RequireRole allow={["admin"]} />
        <div className="space-y-2">
          <div className="text-2xl font-semibold tracking-tight">Monthly won/lost</div>
          <div className="text-sm text-muted-foreground">
            Navigate month-by-month and view totals.
          </div>

          <div className="mt-6 rounded-2xl border border-border/60 bg-background/60 p-4 text-sm text-muted-foreground">
            Next: I’m wiring the month selector + totals + list.
          </div>
        </div>
      </AppShell>
    </RequireAuth>
  );
}
