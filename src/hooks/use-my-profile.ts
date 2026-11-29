"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { userApi, type MyProfile } from "@/api/user.api";
import { uploadApi } from "@/api/upload.api";
import { useAuthStore } from "@/store/auth.store";

export const PROFILE_KEY = ["user-profile"];

const MAX_BYTES = 10 * 1024 * 1024;

export function useMyProfile() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return useQuery({
    queryKey: PROFILE_KEY,
    queryFn: userApi.getProfile,
    enabled: isAuthenticated,
    staleTime: 60_000,
    select: (res) => res.data,
  });
}

export function useAvatarUpload() {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<"uploading" | "removing" | null>(null);

  const save = (res: { data: MyProfile }) => queryClient.setQueryData(PROFILE_KEY, res);

  const change = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Choose an image file, like a JPG or PNG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That photo is over 10 MB. Choose a smaller one.");
      return;
    }
    setBusy("uploading");
    try {
      const sig = (await uploadApi.getAvatarSignature()).data;
      const url = await uploadApi.uploadAvatar(file, sig);
      save(await userApi.updateAvatar(url));
      toast.success("Profile photo updated");
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't update your photo. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    setBusy("removing");
    try {
      save(await userApi.updateAvatar(null));
      toast.success("Profile photo removed");
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't remove your photo. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return { change, remove, busy };
}

export function displayName(p: Pick<MyProfile, "firstName" | "lastName" | "email" | "role"> | undefined) {
  if (!p) return "";
  const name = [p.firstName, p.lastName].filter(Boolean).join(" ").trim();
  if (name) return name;
  return p.role === "ADMIN" ? "Admin" : p.email;
}
