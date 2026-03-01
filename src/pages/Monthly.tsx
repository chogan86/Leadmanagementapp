import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  DollarSign,
  Factory,
  Layers,
  TrendingUp,
} from "lucide-react";

type LeadRow = {
  id: number;
  created_at: string;
  status: string;
  budget: number | null;
  project_size: string | null;
  site_name: string | null;
  customer_name: string;
  industries?: { name: string } | null;
};

type TrendPoint = {
  key: string; // YYYY-MM
  label: string; // Jan 2026
  leads: number;
  quoting: number;
  won: number;
  lost: number;
  budgetSum: number;
};

function startOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0);
}

function endOfMonth(d: Date) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
}

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

function clampNonNegative(n: number) {
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

const STATUS_LABELS: Record<string, string> = {
  new: "New",
  "required initial contact": "Initial Contact",
  "requires site visit": "Site Visit",
  "quoting stage": "Quoting",
  "on hold": "On Hold",
  won: "Won",
  lost: "Lost",
};

const STATUS_ORDER = [
  "new",
  "required initial contact",
  "requires site visit",
  "quoting stage",
  "on hold",
  "won",
  "lost",
];

const BUDGET_BUCKETS = [
  { label: "<$5k", min: 0, max: 5000 },
  { label: "$5–10k", min: 5000, max: 10000 },
  { label: "$10–25k", min: 10000, max: 25000 },
  { label: "$25–50k", min: 25000, max: 50000 },
  { label: "$50–100k", min: 50000, max: 100000 },
  { label: "$100k+", min: 100000, max: Number.POSITIVE_INFINITY },
];

export default function Monthly() {
  const [focusMonth, setFocusMonth] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadRow[]>([]);

  // Fetch window: last 6 months ending at focusMonth
  const windowStart = useMemo(() => {
    const d = new Date(focusMonth);
    d.setMonth(d.getMonth() - 5);
    return startOfMonth(d);
  }, [focusMonth]);

  const windowEnd = useMemo(() => endOfMonth(focusMonth), [focusMonth]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("leads")
        .select(
          `id, created_at, status, budget, project_size, site_name, customer_name, industries(name)`
        )
        .gte("created_at", windowStart.toISOString())
        .lte("created_at", windowEnd.toISOString())
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        setLeads([]);
        setLoading(false);
        return;
      }

      setLeads((data as any[]) as LeadRow[]);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [windowStart, windowEnd]);

  const focusStart = useMemo(() => startOfMonth(focusMonth), [focusMonth]);
  const focusEnd = useMemo(() => endOfMonth(focusMonth), [focusMonth]);

  const focusLeads = useMemo(
    () =>
      leads.filter((l) => {
        const t = new Date(l.created_at).getTime();
        return t >= focusStart.getTime() && t <= focusEnd.getTime();
      }),
    [leads, focusStart, focusEnd]
  );

  const trend = useMemo<TrendPoint[]>(() => {
    const points: TrendPoint[] = [];

    for (let i = 0; i < 6; i++) {
      const d = new Date(windowStart);
      d.setMonth(d.getMonth() + i);
      const s = startOfMonth(d);
      const e = endOfMonth(d);

      const monthLeads = leads.filter((l) => {
        const t = new Date(l.created_at).getTime();
        return t >= s.getTime() && t <= e.getTime();
      });

      const budgetSum = monthLeads.reduce((acc, l) => acc + (l.budget ?? 0), 0);

      points.push({
        key: monthKey(d),
        label: monthLabel(d),
        leads: monthLeads.length,
        quoting: monthLeads.filter((l) => l.status === "quoting stage").length,
        won: monthLeads.filter((l) => l.status === "won").length,
        lost: monthLeads.filter((l) => l.status === "lost").length,
        budgetSum,
      });
    }

    return points;
  }, [leads, windowStart]);

  const kpis = useMemo(() => {
    const total = focusLeads.length;
    const quoting = focusLeads.filter((l) => l.status === "quoting stage").length;
    const won = focusLeads.filter((l) => l.status === "won").length;
    const lost = focusLeads.filter((l) => l.status === "lost").length;

    const budgets = focusLeads
      .map((l) => l.budget)
      .filter((b): b is number => typeof b === "number" && Number.isFinite(b));

    const budgetSum = budgets.reduce((acc, b) => acc + b, 0);
    const budgetAvg = budgets.length ? budgetSum / budgets.length : 0;

    return {
      total,
      quoting,
      won,
      lost,
      budgetSum,
      budgetAvg,
    };
  }, [focusLeads]);

  const byStatus = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of focusLeads) counts.set(l.status, (counts.get(l.status) ?? 0) + 1);

    const sortedKeys = Array.from(counts.keys()).sort((a, b) => {
      const ai = STATUS_ORDER.indexOf(a);
      const bi = STATUS_ORDER.indexOf(b);
      const ax = ai === -1 ? 999 : ai;
      const bx = bi === -1 ? 999 : bi;
      return ax - bx;
    });

    return sortedKeys.map((status) => ({
      status,
      label: STATUS_LABELS[status] ?? status,
      count: counts.get(status) ?? 0,
    }));
  }, [focusLeads]);

  const byIndustry = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of focusLeads) {
      const name = l.industries?.name ?? "Unassigned";
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    const items = Array.from(counts.entries())
      .map(([industry, count]) => ({ industry, count }))
      .sort((a, b) => b.count - a.count);

    const top = items.slice(0, 8);
    const rest = items.slice(8);

    const restCount = rest.reduce((acc, x) => acc + x.count, 0);
    if (restCount > 0) top.push({ industry: "Other", count: restCount });

    return top;
  }, [focusLeads]);

  const byProjectSize = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of focusLeads) {
      const size = (l.project_size ?? "Unspecified").trim() || "Unspecified";
      counts.set(size, (counts.get(size) ?? 0) + 1);
    }

    const items = Array.from(counts.entries())
      .map(([size, count]) => ({ size, count }))
      .sort((a, b) => b.count - a.count);

    const top = items.slice(0, 6);
    const rest = items.slice(6);
    const restCount = rest.reduce((acc, x) => acc + x.count, 0);
    if (restCount > 0) top.push({ size: "Other", count: restCount });

    return top;
  }, [focusLeads]);

  const budgetBuckets = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of BUDGET_BUCKETS) counts[b.label] = 0;

    for (const l of focusLeads) {
      const budget = l.budget;
      if (typeof budget !== "number") continue;

      const bucket = BUDGET_BUCKETS.find((x) => budget >= x.min && budget < x.max);
      if (!bucket) continue;
      counts[bucket.label] = (counts[bucket.label] ?? 0) + 1;
    }

    return BUDGET_BUCKETS.map((b) => ({ bucket: b.label, count: counts[b.label] ?? 0 }));
  }, [focusLeads]);

  const biggestBudgets = useMemo(() => {
    return focusLeads
      .filter((l) => typeof l.budget === "number")
      .sort((a, b) => (b.budget ?? 0) - (a.budget ?? 0))
      .slice(0, 10);
  }, [focusLeads]);

  const trendConfig = {
    leads: { label: "Leads", color: "hsl(var(--chart-1))" },
    quoting: { label: "Quoting stage", color: "hsl(var(--chart-2))" },
    budgetSum: { label: "Budget (sum)", color: "hsl(var(--chart-3))" },
  };

  const statusConfig = {
    count: { label: "Leads", color: "hsl(var(--chart-1))" },
  };

  const industryConfig = {
    count: { label: "Leads", color: "hsl(var(--chart-2))" },
  };

  const bucketConfig = {
    count: { label: "Leads", color: "hsl(var(--chart-3))" },
  };

  const projectSizeColors = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
  ];

  const navigateMonth = (direction: "prev" | "next") => {
    const d = new Date(focusMonth);
    d.setMonth(d.getMonth() + (direction === "prev" ? -1 : 1));
    setFocusMonth(d);
  };

  const focusTitle = focusMonth.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  return (
    <RequireAuth>
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-semibold tracking-tight">Monthly Deep Dive</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Trends across the last 6 months, plus a focused breakdown for the selected month.
            </p>
          </div>

          {/* Month selector */}
          <Card className="border-border/60 bg-background/60">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between gap-3">
                <Button variant="outline" size="icon" onClick={() => navigateMonth("prev")}
                  className="rounded-2xl">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <div className="min-w-0 text-center">
                  <div className="text-xs text-muted-foreground">Focused month</div>
                  <div className="truncate text-xl font-bold tracking-tight sm:text-2xl">
                    {focusTitle}
                  </div>
                </div>
                <Button variant="outline" size="icon" onClick={() => navigateMonth("next")}
                  className="rounded-2xl">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{kpis.total}</div>
                <div className="text-sm text-muted-foreground">Leads created</div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                  {kpis.quoting}
                </div>
                <div className="text-sm text-muted-foreground">Quoting stage</div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-green-700 dark:text-green-300">{kpis.won}</div>
                <div className="text-sm text-muted-foreground">Won</div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60">
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-red-700 dark:text-red-300">{kpis.lost}</div>
                <div className="text-sm text-muted-foreground">Lost</div>
              </CardContent>
            </Card>
            <Card className="border-border/60 bg-background/60" style={{ gridColumn: "span 2" }}>
              <CardContent className="pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">Budget (known)</div>
                    <div className="truncate text-lg font-semibold text-foreground">
                      ${clampNonNegative(kpis.budgetSum).toLocaleString()}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      Avg: ${clampNonNegative(kpis.budgetAvg).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    <DollarSign className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Trends */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-border/60 bg-background/60">
              <CardHeader className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  6‑Month Trend
                </CardTitle>
                <div className="text-sm text-muted-foreground">Leads created vs quoting stage</div>
              </CardHeader>
              <CardContent>
                <ChartContainer config={trendConfig} className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trend} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Line
                        type="monotone"
                        dataKey="leads"
                        stroke="var(--color-leads)"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="quoting"
                        stroke="var(--color-quoting)"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <ChartLegend content={<ChartLegendContent />} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-background/60">
              <CardHeader className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-primary" />
                  Status Mix (Focused Month)
                </CardTitle>
                <div className="text-sm text-muted-foreground">Where leads sit right now</div>
              </CardHeader>
              <CardContent>
                <ChartContainer config={statusConfig} className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byStatus} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} height={56} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="count" radius={[12, 12, 12, 12]} fill="var(--color-count)" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="border-border/60 bg-background/60 lg:col-span-2">
              <CardHeader className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <Factory className="h-5 w-5 text-primary" />
                  Leads by Industry (Focused Month)
                </CardTitle>
                <div className="text-sm text-muted-foreground">Top industries for this month</div>
              </CardHeader>
              <CardContent>
                <ChartContainer config={industryConfig} className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byIndustry} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="industry" tickLine={false} axisLine={false} interval={0} height={56} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="count" radius={[12, 12, 12, 12]} fill="var(--color-count)" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-background/60">
              <CardHeader className="space-y-1">
                <CardTitle>Project Sizes</CardTitle>
                <div className="text-sm text-muted-foreground">Focused month distribution</div>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <ChartTooltip content={<ChartTooltipContent nameKey="size" />} />
                      <Pie
                        data={byProjectSize}
                        dataKey="count"
                        nameKey="size"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {byProjectSize.map((_, idx) => (
                          <Cell key={idx} fill={projectSizeColors[idx % projectSizeColors.length]} />
                        ))}
                      </Pie>
                      <ChartLegend content={<ChartLegendContent nameKey="size" />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="border-border/60 bg-background/60">
              <CardHeader className="space-y-1">
                <CardTitle>Budget Buckets</CardTitle>
                <div className="text-sm text-muted-foreground">How many leads reported a budget</div>
              </CardHeader>
              <CardContent>
                <ChartContainer config={bucketConfig} className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={budgetBuckets} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="bucket" tickLine={false} axisLine={false} interval={0} height={56} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="count" radius={[12, 12, 12, 12]} fill="var(--color-count)" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-background/60">
              <CardHeader className="space-y-1">
                <CardTitle>Top Budgets (Focused Month)</CardTitle>
                <div className="text-sm text-muted-foreground">Highest budgets captured</div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="flex justify-center py-10 text-muted-foreground">Loading…</div>
                ) : biggestBudgets.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground">No budgets captured for this month.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Project</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Budget</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {biggestBudgets.map((l) => (
                          <TableRow key={l.id}>
                            <TableCell className="font-medium">
                              <div className="max-w-[14rem] truncate">{l.site_name || "—"}</div>
                            </TableCell>
                            <TableCell>
                              <div className="max-w-[14rem] truncate">{l.customer_name}</div>
                            </TableCell>
                            <TableCell>
                              <Badge className="rounded-full bg-muted text-foreground">
                                {STATUS_LABELS[l.status] ?? l.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-semibold">
                              ${clampNonNegative(l.budget ?? 0).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </AppShell>
    </RequireAuth>
  );
}
