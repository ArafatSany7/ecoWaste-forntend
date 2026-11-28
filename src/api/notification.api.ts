import { apiClient } from "./client";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  data: { items: AppNotification[]; unreadCount: number };
}

export const notificationApi = {
  getMine: async (): Promise<NotificationsResponse> => {
    return apiClient.get("/notifications", { params: { limit: 20 } });
  },

  markRead: async (id: string) => {
    return apiClient.patch(`/notifications/${id}/read`);
  },

  markAllRead: async () => {
    return apiClient.patch("/notifications/read-all");
  },
};
