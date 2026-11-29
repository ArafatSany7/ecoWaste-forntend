"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { CircleAlert, MapPin, Phone, Radio, Truck } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { RoleGuard } from "@/components/auth/role-guard";
import { Skeleton } from "@/components/ui/skeleton";
import { fleetApi, requestGroup, type FleetCollector, type FleetData, type RequestGroup } from "@/api/fleet.api";
import { GROUP_META, REQUEST_LABEL, STATE_META, formatDistance } from "@/components/fleet/fleet-meta";
import { useNow } from "@/hooks/use-now";

const MAP_HEIGHT = "h-[26rem] sm:h-[32rem] lg:h-[calc(100svh-19rem)] lg:min-h-[34rem]";

const FleetMap = dynamic(() => import("@/components/fleet/FleetMap"), {
  ssr: false,
  loading: () => <Skeleton className={`w-full rounded-xl ${MAP_HEIGHT}`} />,
});

const secondsAgo = (iso: string, now: number) => Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));

export default function FleetPage() {
  const query = useQuery({
    queryKey: ["admin-fleet"],
    queryFn: fleetApi.getFleet,
    refetchInterval: (q) => Math.max(5, q.state.data?.data.pollAfterSeconds ?? 10) * 1000,
    retry: 1,
  });

  const data = query.data?.data;

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <PageHeader
        eyebrow="Admin"
        title="Live fleet"
        description="Every collector and open pickup on one map. Positions refresh on their own while this page is open."
        actions={data && <LiveStatus generatedAt={data.generatedAt} failing={query.isError} />}
      />
      {query.isLoading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
          <Skeleton className={`w-full rounded-xl ${MAP_HEIGHT}`} />
        </div>
      ) : !data ? (
        <div className="rounded-xl border bg-card px-6 py-14 text-center">
          <CircleAlert className="mx-auto mb-3 h-8 w-8 text-destructive" />
          <p className="font-medium">We couldn&apos;t load the fleet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {(query.error as { message?: string } | null)?.message ?? "Check your connection and try again."}
          </p>
        </div>
      ) : (
        <FleetView data={data} />
      )}
    </RoleGuard>
  );
}

function LiveStatus({ generatedAt, failing }: { generatedAt: string; failing: boolean }) {
  const now = useNow(1000);
  const ago = secondsAgo(generatedAt, now);
  if (failing) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-amber-700">
        <CircleAlert className="h-4 w-4" />
        Connection lost · showing positions from {ago}s ago
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-primary" aria-live="off">
      <Radio className="h-4 w-4 motion-safe:animate-pulse" />
      Live · updated {ago < 3 ? "just now" : `${ago}s ago`}
    </p>
  );
}

function FleetView({ data }: { data: FleetData }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [showTrucks, setShowTrucks] = useState(true);
  const [groups, setGroups] = useState<Record<RequestGroup, boolean>>({ review: true, progress: true, verify: true });

  const collectors = useMemo(
    () =>
      [...data.collectors].sort(
        (a, b) => STATE_META[a.state].order - STATE_META[b.state].order || a.firstName.localeCompare(b.firstName),
      ),
    [data.collectors],
  );

  const groupCounts = useMemo(() => {
    const counts: Record<RequestGroup, number> = { review: 0, progress: 0, verify: 0 };
    for (const r of data.requests) counts[requestGroup(r.status)]++;
    return counts;
  }, [data.requests]);

  const unpinned = data.requests.filter((r) => !r.destination).length;
  const trucksOnMap = data.collectors.filter((c) => c.location).length;
  const s = data.summary;

  const tiles = [
    { label: "On the road", value: s.onTrip, color: STATE_META.ON_TRIP.color },
    { label: "At pickup", value: s.atPickup, color: STATE_META.AT_PICKUP.color },
    { label: "Available", value: s.available, color: STATE_META.AVAILABLE.color },
    { label: "Off duty", value: s.offDuty, color: STATE_META.OFF_DUTY.color },
    { label: "To review", value: s.pending, color: GROUP_META.review.color },
    { label: "To verify", value: s.toVerify, color: GROUP_META.verify.color },
  ];

  const select = (id: string | null, fly: boolean) => {
    setSelectedId(id);
    if (id && fly) setFocusKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border bg-card px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} />
              <span className="truncate">{t.label}</span>
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Show on map">
            <Toggle pressed={showTrucks} onClick={() => setShowTrucks((v) => !v)} color={STATE_META.ON_TRIP.color}>
              Trucks ({trucksOnMap})
            </Toggle>
            {(Object.keys(GROUP_META) as RequestGroup[]).map((g) => (
              <Toggle key={g} pressed={groups[g]} onClick={() => setGroups((v) => ({ ...v, [g]: !v[g] }))} color={GROUP_META[g].color}>
                {GROUP_META[g].label} ({groupCounts[g]})
              </Toggle>
            ))}
          </div>
          <FleetMap
            collectors={data.collectors}
            requests={data.requests}
            showTrucks={showTrucks}
            groups={groups}
            selectedId={selectedId}
            focusKey={focusKey}
            onSelect={(id) => select(id, false)}
            glideMs={Math.max(1000, data.pollAfterSeconds * 1000 - 300)}
            className={MAP_HEIGHT}
          />
          {unpinned > 0 && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              {unpinned} open {unpinned === 1 ? "request has" : "requests have"} no map pin and {unpinned === 1 ? "isn't" : "aren't"} shown.
            </p>
          )}
        </div>

        <CollectorList collectors={collectors} selectedId={selectedId} onSelect={(id) => select(id, true)} />
      </div>
    </div>
  );
}

function Toggle({ pressed, onClick, color, children }: { pressed: boolean; onClick: () => void; color: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
        pressed ? "bg-card text-foreground shadow-sm" : "bg-transparent text-muted-foreground line-through decoration-1"
      }`}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: pressed ? color : "transparent", boxShadow: `inset 0 0 0 2px ${color}` }} />
      {children}
    </button>
  );
}

function CollectorList({
  collectors,
  selectedId,
  onSelect,
}: {
  collectors: FleetCollector[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const now = useNow(1000);
  const rows = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    if (selectedId) rows.current.get(selectedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  return (
    <section className="flex flex-col rounded-xl border bg-card lg:h-[calc(100svh-16rem)] lg:min-h-[37rem]" aria-labelledby="fleet-collectors">
      <h2 id="fleet-collectors" className="border-b px-5 py-4 text-sm font-semibold">
        Collectors ({collectors.length})
      </h2>
      {collectors.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">No collectors yet.</p>
      ) : (
        <ul className="divide-y lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {collectors.map((c) => (
            <li
              key={c.id}
              ref={(el) => {
                if (el) rows.current.set(c.id, el);
                else rows.current.delete(c.id);
              }}
              className={`relative px-5 py-4 transition-colors ${c.id === selectedId ? "bg-primary/5" : ""}`}
            >
              {c.id === selectedId && <span className="absolute inset-y-0 left-0 w-1 bg-primary" />}
              <CollectorRow c={c} now={now} onSelect={() => onSelect(c.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CollectorRow({ c, now, onSelect }: { c: FleetCollector; now: number; onSelect: () => void }) {
  const meta = STATE_META[c.state];
  const job = c.activeJob;
  const onMap = c.location != null || job?.destination != null;
  const live = c.state === "ON_TRIP" || c.state === "AT_PICKUP";

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ background: meta.color }}
          aria-hidden
        >
          {c.firstName[0]}
          {c.lastName[0]}
        </span>
        <div className="min-w-0 flex-1">
          {onMap ? (
            <button
              type="button"
              onClick={onSelect}
              className="block max-w-full truncate text-left text-sm font-semibold underline-offset-2 outline-none hover:underline focus-visible:underline"
            >
              {c.firstName} {c.lastName}
            </button>
          ) : (
            <p className="truncate text-sm font-semibold">
              {c.firstName} {c.lastName}
            </p>
          )}
          <p className="truncate text-xs text-muted-foreground">{c.zone?.name ?? "No zone"}</p>
        </div>
        <span
          className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{ color: meta.color, background: `color-mix(in oklch, ${meta.color} 12%, transparent)` }}
        >
          {meta.label}
        </span>
      </div>

      {job && (
        <div className="space-y-1 pl-12 text-xs">
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">{REQUEST_LABEL[job.status] ?? job.status}</span>
            {job.category && ` · ${job.category}`}
          </p>
          <p className="line-clamp-2 text-muted-foreground">{job.address}</p>
          {c.state === "ON_TRIP" && c.eta && (
            <p className="font-medium text-foreground">
              ~{c.eta.minutes} min away · {formatDistance(c.eta.distanceMeters)}
            </p>
          )}
          {live && (
            <p>
              {!c.location ? (
                <span className="text-muted-foreground">Waiting for first GPS signal…</span>
              ) : c.state === "ON_TRIP" && c.location.stale ? (
                <span className="text-amber-700">
                  Signal weak · last seen {formatDistanceToNowStrict(new Date(c.location.updatedAt), { addSuffix: true })}
                </span>
              ) : c.state === "ON_TRIP" ? (
                <span className="text-primary">GPS {secondsAgo(c.location.updatedAt, now)}s ago</span>
              ) : null}
            </p>
          )}
          {c.queue > 1 && <p className="text-muted-foreground">+{c.queue - 1} more queued</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 pl-12 text-xs font-medium">
        {c.phone && (
          <a href={`tel:${c.phone}`} className="inline-flex min-h-6 items-center gap-1 text-primary underline-offset-2 hover:underline">
            <Phone className="h-3 w-3" />
            {c.phone}
          </a>
        )}
        {job && (c.state === "ON_TRIP" || job.status === "COLLECTOR_ARRIVED") && (
          <Link href={`/dashboard/requests/${job.id}/track`} className="inline-flex min-h-6 items-center gap-1 text-primary underline-offset-2 hover:underline">
            <Truck className="h-3 w-3" />
            Track trip
          </Link>
        )}
      </div>
    </div>
  );
}
