import { apiClient } from "./client";
import type { JobStatus } from "./collector.api";
import type { LatLng } from "@/components/map/map-config";

export type FleetState = "ON_TRIP" | "AT_PICKUP" | "ASSIGNED" | "AVAILABLE" | "OFF_DUTY";

export interface FleetLocation extends LatLng {
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  updatedAt: string;
  stale: boolean;
}

export interface FleetCollector {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  isAvailable: boolean;
  zone: { id: string; name: string } | null;
  state: FleetState;
  queue: number;
  activeJob: {
    id: string;
    status: JobStatus;
    address: string;
    category: string | null;
    destination: LatLng | null;
    tripStartedAt: string | null;
  } | null;
  location: FleetLocation | null;
  eta: { distanceMeters: number; minutes: number } | null;
}

export interface FleetRequest {
  id: string;
  status: JobStatus;
  address: string;
  destination: LatLng | null;
  createdAt: string;
  zone: { id: string; name: string } | null;
  category: string | null;
  citizen: string | null;
  collectorId: string | null;
  collector: string | null;
}

export interface FleetData {
  generatedAt: string;
  pollAfterSeconds: number;
  summary: {
    collectors: number;
    onTrip: number;
    atPickup: number;
    assigned: number;
    available: number;
    offDuty: number;
    pending: number;
    toVerify: number;
  };
  collectors: FleetCollector[];
  requests: FleetRequest[];
}

export type RequestGroup = "review" | "progress" | "verify";

export const requestGroup = (status: JobStatus): RequestGroup =>
  status === "PENDING" || status === "APPROVED" ? "review" : status === "COLLECTED" ? "verify" : "progress";

export const fleetApi = {
  getFleet: async (): Promise<{ data: FleetData }> => {
    return apiClient.get(`/admin/fleet`);
  },
};
