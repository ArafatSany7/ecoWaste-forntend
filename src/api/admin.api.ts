import { apiClient } from "./client";

export interface NewCollectorPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  zoneId: string;
}

export const adminApi = {
  getAllUsers: async () => {
    return apiClient.get(`/users`); 
  },
  
  createCollector: async (data: NewCollectorPayload) => {
    return apiClient.post(`/admin/collectors`, data);
  },

  updateUserStatus: async (id: string, status: string) => {
    return apiClient.patch(`/users/${id}/status`, { status });
  },

  getDashboardAnalytics: async () => {
    return apiClient.get(`/analytics/admin-dashboard`);
  },

  getAuditLogs: async (params?: Record<string, unknown>) => {
    return apiClient.get(`/audit-logs`, { params });
  },

  acceptRequest: async (id: string) => {
    return apiClient.patch(`/admin/requests/${id}/accept`);
  },

  rejectRequest: async (id: string, reason: string) => {
    return apiClient.patch(`/admin/requests/${id}/reject`, { reason });
  },

  verifyCompletion: async (id: string) => {
    return apiClient.patch(`/admin/requests/${id}/verify`);
  },
};
