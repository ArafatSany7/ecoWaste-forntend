"use client";

import { use, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNowStrict } from "date-fns";
import { ArrowLeft, CalendarClock, Check, CircleAlert, Clock, MapPin, Radio, Receipt, Truck, XCircle } from "lucide-react";
import { RoleGuard } from "@/components/auth/role-guard";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { wasteRequestApi, type TrackingData } from "@/api/waste-request.api";
import type { JobStatus } from "@/api/collector.api";
import { useGlidingPosition } from "@/hooks/use-gliding-position";

const TripMap = dynamic(() => import("@/components/map/TripMap"), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-xl lg:h-[30rem]" />,
});

const FINAL: JobStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];

const TIMELINE: { label: string; statuses: JobStatus[] }[] = [
  { label: "Requested", statuses: ["PENDING"] },
  { label: "Accepted", statuses: ["APPROVED", "ASSIGNED", "SCHEDULED"] },
  { label: "On the way", statuses: ["EN_ROUTE"] },
  { label: "Arrived", statuses: ["COLLECTOR_ARRIVED"] },
  { label: "Collecting", statuses: ["IN_PROGRESS"] },
  { label: "Collected", statuses: ["COLLECTED"] },
  { label: "Completed", statuses: ["COMPLETED"] },
];

function timelineIndex(status: JobStatus) {
  return TIMELINE.findIndex((s) => s.statuses.includes(status));
}

function scheduleText(t: TrackingData) {
  if (!t.schedule) return null;
  return `${format(new Date(t.schedule.scheduledDate), "EEEE d MMMM")} · ${t.schedule.timeWindow}`;
}

function headline(t: TrackingData) {
  const name = t.collector?.firstName ?? "Your collector";
  switch (t.status) {
    case "PENDING":
      return { title: "Waiting for approval", body: "An admin will review your request shortly." };
    case "APPROVED":
      return { title: "Request approved", body: "We're assigning a collector who serves your zone." };
    case "ASSIGNED":
      return { title: `Accepted · ${name} will collect it`, body: "You can follow the truck live as soon as they set off." };
    case "SCHEDULED":
      return { title: `Scheduled${scheduleText(t) ? ` for ${scheduleText(t)}` : ""}`, body: `Live tracking starts as soon as ${name} sets off.` };
    case "EN_ROUTE":
      return { title: `${name} is on the way`, body: "Follow the truck live on the map." };
    case "COLLECTOR_ARRIVED":
      return { title: `${name} has arrived`, body: "Please have your waste ready at the pickup point." };
    case "IN_PROGRESS":
      return { title: "Collecting your waste", body: `${name} is weighing and loading it now.` };
    case "COLLECTED":
      return { title: "Waste collected", body: "We're doing a final check of the pickup. Your invoice follows shortly." };
    case "COMPLETED":
      return { title: "Pickup completed", body: "Thanks for keeping the city clean. Your invoice is ready." };
    case "REJECTED":
      return {
        title: "Request declined",
        body: t.rejectionReason ? `Reason: ${t.rejectionReason}` : "This request couldn't be accepted. You can submit a new one with updated details.",
      };
    case "CANCELLED":
      return { title: "Request cancelled", body: "This pickup won't go ahead." };
    default:
      return { title: "Tracking your pickup", body: "" };
  }
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function TrackRequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  const query = useQuery({
    queryKey: ["tracking", id],
    queryFn: () => wasteRequestApi.getTracking(id),
    refetchInterval: (q) => {
      const d = q.state.data?.data;
      if (!d) return 15000;
      if (FINAL.includes(d.status)) return false;
      return Math.max(3, d.pollAfterSeconds) * 1000;
    },
    retry: 1,
  });

  const t = query.data?.data;

  return (
    <RoleGuard allowedRoles={["CITIZEN", "ADMIN"]}>
      <div className="space-y-6">
        <Link href="/dashboard/requests" className={buttonVariants({ variant: "ghost", className: "-ml-3" })}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          My Requests
        </Link>

        {query.isLoading ? (
          <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <Skeleton className="h-80 rounded-xl lg:h-[30rem]" />
            <div className="space-y-4">
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-64 rounded-xl" />
            </div>
          </div>
        ) : query.isError || !t ? (
          <div className="rounded-xl border bg-card px-6 py-14 text-center">
            <CircleAlert className="mx-auto mb-3 h-8 w-8 text-destructive" />
            <p className="font-medium">We couldn&apos;t load this pickup</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
              {(query.error as { message?: string } | null)?.message ?? "It may not exist, or it belongs to another account."}
            </p>
          </div>
        ) : (
          <TrackingView t={t} refreshing={query.isFetching} />
        )}
      </div>
    </RoleGuard>
  );
}

function TrackingView({ t, refreshing }: { t: TrackingData; refreshing: boolean }) {
  const now = useNow(1000);
  const location = t.collector?.location ?? null;
  const target = location ? { latitude: location.latitude, longitude: location.longitude, heading: location.heading } : null;
  const vehicle = useGlidingPosition(target, Math.max(1000, t.pollAfterSeconds * 1000 - 300));
  const h = headline(t);
  const step = timelineIndex(t.status);
  const ended = t.status === "REJECTED" || t.status === "CANCELLED";
  const done = t.status === "COMPLETED";
  const updatedAgo = location ? Math.max(0, Math.round((now - new Date(location.updatedAt).getTime()) / 1000)) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <div className="space-y-3">
        <TripMap
          destination={t.destination}
          vehicle={vehicle}
          vehicleLabel={`${t.collector?.firstName ?? "Collector"}'s truck`}
          className="h-80 sm:h-96 lg:h-[30rem]"
        />
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <span>
            {t.address}
            {!t.destination && " · no map pin on this request, so only the truck is shown"}
          </span>
        </p>
      </div>

      <div className="space-y-4">
        <section className="rounded-xl border bg-card p-5" aria-live="polite">
          <div className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                ended ? "bg-destructive/10 text-destructive" : done ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
              }`}
            >
              {ended ? <XCircle className="h-5 w-5" /> : done ? <Check className="h-5 w-5" /> : <Truck className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold leading-tight">{h.title}</h1>
              {h.body && <p className="mt-1 text-sm text-muted-foreground">{h.body}</p>}
            </div>
          </div>

          {t.status === "EN_ROUTE" && (
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-primary/10 px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Arriving in</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{t.eta ? `~${t.eta.minutes} min` : "—"}</p>
              </div>
              <div className="rounded-lg bg-muted px-4 py-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Distance</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {t.eta ? (t.eta.distanceMeters >= 1000 ? `${(t.eta.distanceMeters / 1000).toFixed(1)} km` : `${t.eta.distanceMeters} m`) : "—"}
                </p>
              </div>
            </div>
          )}

          {t.isLive && (
            <div className="mt-4 text-sm">
              {!location ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Radio className="h-4 w-4" />
                  Waiting for the truck&apos;s first GPS signal…
                </p>
              ) : location.stale ? (
                <p className="flex items-start gap-2 text-amber-700">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  Last position {formatDistanceToNowStrict(new Date(location.updatedAt), { addSuffix: true })}. The collector&apos;s signal may be weak.
                </p>
              ) : (
                <p className="flex items-center gap-2 font-medium text-primary">
                  <Radio className="h-4 w-4 motion-safe:animate-pulse" />
                  Live · updated {updatedAgo != null && updatedAgo < 3 ? "just now" : `${updatedAgo}s ago`}
                  {refreshing && <span className="sr-only">Refreshing</span>}
                </p>
              )}
            </div>
          )}

          {t.status === "SCHEDULED" && scheduleText(t) && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarClock className="h-4 w-4" />
              {scheduleText(t)}
            </p>
          )}

          {done && (
            <Link href="/dashboard/billing" className={buttonVariants({ className: "mt-5 min-h-11 w-full" })}>
              <Receipt className="mr-2 h-4 w-4" />
              View invoice
            </Link>
          )}
          {ended && (
            <Link href="/dashboard/requests/new" className={buttonVariants({ variant: "outline", className: "mt-5 min-h-11 w-full" })}>
              Submit a new request
            </Link>
          )}
        </section>

        {!ended && (
          <section className="rounded-xl border bg-card p-5" aria-labelledby="progress-heading">
            <h2 id="progress-heading" className="mb-4 text-sm font-semibold">
              Progress
            </h2>
            <ol className="space-y-0">
              {TIMELINE.map((s, i) => {
                const complete = i < step || (done && i === step);
                const current = i === step && !done;
                return (
                  <li key={s.label} className="relative flex gap-3 pb-4 last:pb-0" aria-current={current ? "step" : undefined}>
                    {i < TIMELINE.length - 1 && (
                      <span className={`absolute left-[11px] top-6 h-[calc(100%-1rem)] w-0.5 ${i < step ? "bg-primary" : "bg-border"}`} />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        complete
                          ? "border-primary bg-primary text-primary-foreground"
                          : current
                            ? "border-primary bg-background"
                            : "border-border bg-background"
                      }`}
                    >
                      {complete ? <Check className="h-3.5 w-3.5" /> : current ? <span className="h-2 w-2 rounded-full bg-primary motion-safe:animate-pulse" /> : null}
                    </span>
                    <span className={`pt-0.5 text-sm ${current ? "font-semibold" : complete ? "text-foreground" : "text-muted-foreground"}`}>
                      {s.label}
                      {current && t.status === "EN_ROUTE" && t.tripStartedAt && (
                        <span className="ml-2 inline-flex items-center gap-1 font-normal text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          left {formatDistanceToNowStrict(new Date(t.tripStartedAt), { addSuffix: true })}
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
