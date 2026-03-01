import { Link, NavLink, useLocation } from "react-router-dom";
import { LogOut, ClipboardPlus, LayoutDashboard, CalendarRange, Factory, User, Users, AlertCircle } from "lucide-react";
import qepoxyLogo from "@/assets/qepoxy-logos.png";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/SessionProvider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

function TopBar() {
  const { profile, signOut } = useSession();

  return (
    <div className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src={qepoxyLogo} alt="Qepoxy" className="h-8 w-auto" />
          <div className="hidden sm:block">
            <div className="text-sm font-semibold tracking-tight">Qepoxy Leads</div>
            <div className="text-xs text-muted-foreground">
              Lead Management System
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <div className="hidden sm:block text-right">
            <div className="text-sm font-medium leading-tight">
              {profile?.full_name || "Signed in"}
            </div>
            <div className="text-xs text-muted-foreground">Role: {profile?.role ?? "—"}</div>
          </div>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => void signOut()}
          >
            <LogOut className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

type NavItem = {
  to: string;
  label: string;
  icon: React.ReactNode;
  roles: Array<"bdm" | "admin">;
};

const navItems: NavItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
    roles: ["bdm", "admin"],
  },
  {
    to: "/monthly",
    label: "Monthly",
    icon: <CalendarRange className="h-4 w-4" />,
    roles: ["bdm", "admin"],
  },
  {
    to: "/industries",
    label: "Industries",
    icon: <Factory className="h-4 w-4" />,
    roles: ["bdm", "admin"],
  },
  {
    to: "/users",
    label: "Users",
    icon: <Users className="h-4 w-4" />,
    roles: ["admin"],
  },
  {
    to: "/profile",
    label: "Profile",
    icon: <User className="h-4 w-4" />,
    roles: ["bdm", "admin"],
  },
];

function Sidebar() {
  const { profile } = useSession();
  const location = useLocation();

  const visible = navItems.filter((n) => (profile ? n.roles.includes(profile.role) : false));
  if (!visible.length) return null;

  return (
    <aside className="hidden lg:block w-64 flex-shrink-0">
      <nav className="sticky top-24 space-y-1">
        {visible.map((n) => {
          const active = location.pathname.startsWith(n.to);
          return (
            <NavLink
              key={n.to}
              to={n.to}
              className={cn(
                "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {n.icon}
              {n.label}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}

function BottomNav() {
  const { profile } = useSession();
  const location = useLocation();

  const visible = navItems.filter((n) => (profile ? n.roles.includes(profile.role) : false));
  if (!visible.length) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-background/95 backdrop-blur sm:hidden">
      <div className="mx-auto flex max-w-6xl items-stretch justify-around px-1 py-1">
        {visible.map((n) => {
          const active = location.pathname.startsWith(n.to);
          return (
            <NavLink
              key={n.to}
              to={n.to}
              className={cn(
                "flex w-full flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-xs",
                active
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <div className="h-5 w-5 flex items-center justify-center">
                {n.icon}
              </div>
              <span className="font-medium leading-tight">{n.label}</span>
            </NavLink>
          );
        })}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { error } = useSession();

  return (
    <div className="min-h-screen bg-background">
      <TopBar />

      <div className="mx-auto flex w-full max-w-6xl px-4 py-6 pb-24 sm:pb-8 gap-6">
        <Sidebar />
        <main className="flex-1 min-w-0">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error Loading Profile</AlertTitle>
              <AlertDescription>
                {error.message || "An unknown error occurred while loading your profile."}
              </AlertDescription>
            </Alert>
          )}
          <Card className="rounded-3xl border-border/60 bg-card/80 p-4 shadow-sm backdrop-blur sm:p-6">
            {children}
          </Card>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}