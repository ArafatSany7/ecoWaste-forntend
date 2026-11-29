import type { JobStatus } from "@/api/collector.api";
import type { FleetState, RequestGroup } from "@/api/fleet.api";

export const STATE_META: Record<FleetState, { label: string; color: string; order: number }> = {
  ON_TRIP: { label: "On the road", color: "oklch(0.28 0.06 160)", order: 0 },
  AT_PICKUP: { label: "At pickup", color: "oklch(0.6 0.16 55)", order: 1 },
  ASSIGNED: { label: "Assigned", color: "oklch(0.5 0.15 150)", order: 2 },
  AVAILABLE: { label: "Available", color: "oklch(0.62 0.12 180)", order: 3 },
  OFF_DUTY: { label: "Off duty", color: "oklch(0.6 0.01 250)", order: 4 },
};

export const GROUP_META: Record<RequestGroup, { label: string; color: string }> = {
  review: { label: "To review", color: "oklch(0.74 0.16 75)" },
  progress: { label: "In progress", color: "oklch(0.5 0.15 150)" },
  verify: { label: "To verify", color: "oklch(0.55 0.17 255)" },
};

export const REQUEST_LABEL: Partial<Record<JobStatus, string>> = {
  PENDING: "Waiting for review",
  APPROVED: "Awaiting collector",
  ASSIGNED: "Collector notified",
  SCHEDULED: "Scheduled",
  EN_ROUTE: "Collector on the way",
  COLLECTOR_ARRIVED: "Collector arrived",
  IN_PROGRESS: "Collecting",
  COLLECTED: "Proof submitted",
};

export const formatDistance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);
