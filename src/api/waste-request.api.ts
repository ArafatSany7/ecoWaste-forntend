import { apiClient } from "./client";
import type { JobStatus } from "./collector.api";

export interface TrackingLocation {
  latitude: number;
  longitude: number;
  heading: number | null;
  speed: number | null;
  accuracy: number | null;
  updatedAt: string;
  stale: boolean;
}

export interface TrackingData {
  requestId: string;
  status: JobStatus;
  address: string;
  rejectionReason: string | null;
  destination: { latitude: number; longitude: number } | null;
  tripStartedAt: string | null;
  schedule: { scheduledDate: string; timeWindow: string } | null;
  isLive: boolean;
  collector: { firstName: string; location: TrackingLocation | null } | null;
  eta: { distanceMeters: number; minutes: number; method: string } | null;
  pollAfterSeconds: number;
}

export interface WasteRequestPayload {
  categoryId: string;
  zoneId: string;
  address: string;
  weight?: number;
  latitude?: number;
  longitude?: number;
}

export interface WasteRequestResponse {
  success: boolean;
  message: string;
  data: unknown;
}

export const wasteRequestApi = {
  create: async (data: WasteRequestPayload): Promise<WasteRequestResponse> => {
    return apiClient.post("/waste-requests", data);
  },
  
  getAll: async (params?: Record<string, unknown>) => {
    return apiClient.get("/waste-requests", { params });
  },

  getMyRequests: async (params?: Record<string, unknown>) => {
    return apiClient.get("/waste-requests/my-requests", { params });
  },
  
  getById: async (id: string) => {
    return apiClient.get(`/waste-requests/${id}`);
  },

  getTracking: async (id: string): Promise<{ data: TrackingData }> => {
    return apiClient.get(`/waste-requests/${id}/tracking`);
  },
};
