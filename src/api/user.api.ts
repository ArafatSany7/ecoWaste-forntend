import { apiClient } from "./client";

export interface ProfileUpdatePayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  defaultAddress?: string;
}

export interface MyProfile {
  id: string;
  email: string;
  role: "CITIZEN" | "COLLECTOR" | "ADMIN";
  status: string;
  avatarUrl: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  defaultAddress: string | null;
  zone: { id: string; name: string } | null;
  isAvailable: boolean | null;
  canEditProfile: boolean;
}

export const userApi = {
  getProfile: async (): Promise<{ data: MyProfile }> => {
    return apiClient.get(`/users/me`);
  },

  updateProfile: async (data: ProfileUpdatePayload): Promise<{ data: MyProfile }> => {
    return apiClient.patch(`/users/me`, data);
  },

  updateAvatar: async (avatarUrl: string | null): Promise<{ data: MyProfile }> => {
    return apiClient.patch(`/users/me/avatar`, { avatarUrl });
  },
};
