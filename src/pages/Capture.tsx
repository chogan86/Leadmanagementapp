import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";

export default function Capture() {
  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-2">
          <div className="text-2xl font-semibold tracking-tight">Capture a lead</div>
          <div className="text-sm text-muted-foreground">
            Mobile-first form for on-site lead capture.
          </div>

          <div className="mt-6 rounded-2xl border border-border/60 bg-background/60 p-4 text-sm text-muted-foreground">
            Next: I’m wiring the full lead form + save to Supabase.
          </div>
        </div>
      </AppShell>
    </RequireAuth>
  );
}
