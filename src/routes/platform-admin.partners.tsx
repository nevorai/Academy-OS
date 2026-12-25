import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ExternalLink, Handshake, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listPartners } from "@/lib/partners.functions";
import { PARTNERS_URL, partnerUrl, type Partner, type PartnerClient } from "@/lib/partners";

export const Route = createFileRoute("/platform-admin/partners")({ component: PartnersPage });

const TONE = {
  good: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  warn: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  bad: "bg-rose-500/15 text-rose-300 border-rose-500/30",
};
const STATE: Record<PartnerClient["state"], { tone: keyof typeof TONE; label: string }> = {
  on: { tone: "good", label: "On" },
  paused: { tone: "bad", label: "Paused" },
  unpaid: { tone: "warn", label: "Not paid yet" },
};
const COLS =
  "md:grid md:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_20px]";
const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : null;

function Pill({ tone, children }: { tone: keyof typeof TONE; children: string }) {
  return (
    <Badge variant="outline" className={`shrink-0 whitespace-nowrap ${TONE[tone]}`}>
      {children}
    </Badge>
  );
}

function DashLink({ href, children }: { href: string; children: string }) {
  return (
    <Button asChild size="sm" className="bg-white text-neutral-900 hover:bg-neutral-100">
      <a href={href} target="_blank" rel="noopener">
        {children} <ExternalLink className="size-3.5 ml-1.5" />
      </a>
    </Button>
  );
}

function Empty({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-1 p-10 text-center">
      <Handshake aria-hidden className="mb-2 size-6 text-neutral-500" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-neutral-400">{body}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

/** Who sells Nevorai and the academies they brought. Read only: adding, share, login and money are in dash.nevorai.com. */
function PartnersPage() {
  const load = useServerFn(listPartners);
  const { data, isLoading } = useQuery({
    queryKey: ["platform", "partners"],
    queryFn: () => load(),
  });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const words = q.trim().toLowerCase();
  const shown = (data ?? []).filter(
    (p) =>
      !words ||
      [p.name, p.email ?? "", ...p.clients.map((c) => c.name)]
        .join(" ")
        .toLowerCase()
        .includes(words),
  );

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Partners</h1>
        <p className="text-sm text-neutral-400">
          People who sell Nevorai, and the academies they brought here.
        </p>
      </header>

      {!!data?.length && (
        <Card className="bg-neutral-900 border-white/10 text-neutral-100 p-3">
          <div className="relative">
            <Search
              aria-hidden
              className="size-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-500"
            />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search partners"
              placeholder="Search partner, email or academy…"
              className="pl-8 bg-neutral-950 border-white/10 text-white"
            />
          </div>
        </Card>
      )}

      <Card className="bg-neutral-900 border-white/10 text-neutral-100 overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 bg-white/5" />
            ))}
          </div>
        ) : !data ? (
          <Empty title="Partners could not load" body="Reload the page to try again." />
        ) : !data.length ? (
          <Empty title="No partners yet" body="People who sell Nevorai show here.">
            <DashLink href={PARTNERS_URL}>Add partner</DashLink>
          </Empty>
        ) : !shown.length ? (
          <Empty title="No match" body="No partner or academy has that name." />
        ) : (
          <>
            <div
              aria-hidden
              className={`hidden gap-4 border-b border-white/10 px-4 py-2.5 text-xs text-neutral-400 ${COLS}`}
            >
              <span>Partner</span>
              <span>Academies here</span>
              <span>Last sign-in</span>
              <span>Status</span>
              <span />
            </div>
            <ul className="divide-y divide-white/5">
              {shown.map((p) => (
                <Row
                  key={p.id}
                  p={p}
                  open={open === p.id}
                  onToggle={() => setOpen(open === p.id ? null : p.id)}
                />
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

function Row({ p, open, onToggle }: { p: Partner; open: boolean; onToggle: () => void }) {
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={`flex w-full items-center gap-3 p-4 text-left text-sm transition-colors hover:bg-white/5 md:gap-4 ${COLS}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-md bg-white/10 text-xs font-bold"
          >
            {p.name.slice(0, 2).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{p.name}</span>
            <span className="block truncate text-xs text-neutral-400">
              {p.email ?? "No login yet"}
            </span>
          </span>
        </span>
        <span className="hidden md:block">
          {p.clients.length || <span className="text-neutral-400">None yet</span>}
        </span>
        <span className="hidden truncate md:block">
          {day(p.lastSignInAt) ?? <span className="text-neutral-400">Never</span>}
        </span>
        <span className="shrink-0">
          <Pill tone={p.paused ? "bad" : "good"}>{p.paused ? "Paused" : "Active"}</Pill>
        </span>
        <ChevronDown
          aria-hidden
          className={`size-4 shrink-0 text-neutral-400 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="space-y-3 bg-white/[0.03] p-4 md:pl-[4.25rem]">
          <p className="text-xs text-neutral-400 md:hidden">
            Last sign-in: {day(p.lastSignInAt) ?? "never"}
          </p>
          {p.clients.length === 0 ? (
            <p className="text-sm text-neutral-400">No academies here yet.</p>
          ) : (
            <ul className="max-w-xl space-y-2.5">
              {p.clients.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                  {c.ref ? (
                    <Link
                      to="/platform-admin/tenants/$id"
                      params={{ id: c.ref }}
                      className="min-w-0 truncate font-medium hover:underline"
                    >
                      {c.name}
                    </Link>
                  ) : (
                    <span className="min-w-0 truncate font-medium">{c.name}</span>
                  )}
                  <Pill tone={STATE[c.state].tone}>{STATE[c.state].label}</Pill>
                </li>
              ))}
            </ul>
          )}
          <DashLink href={partnerUrl(p.id)}>Open in Nevorai dashboard</DashLink>
        </div>
      )}
    </li>
  );
}
