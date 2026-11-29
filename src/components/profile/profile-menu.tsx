"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, LogOut, Trash2, UserPen } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuthStore } from "@/store/auth.store";
import { displayName, useAvatarUpload, useMyProfile } from "@/hooks/use-my-profile";
import { UserAvatar } from "./user-avatar";

export function ProfileMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const { data: profile } = useMyProfile();
  const { change, remove, busy } = useAvatarUpload();
  const fileRef = useRef<HTMLInputElement>(null);

  const role = profile?.role ?? user?.role ?? "CITIZEN";
  const name = displayName(profile) || user?.firstName || user?.email || "";
  const email = profile?.email ?? user?.email ?? "";

  const signOut = () => {
    logout();
    queryClient.clear();
    router.push("/");
  };

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          change(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account menu"
          className="rounded-full outline-none transition-shadow hover:ring-2 hover:ring-[var(--site-accent-soft)] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <UserAvatar url={profile?.avatarUrl} name={name} size={36} busy={busy != null} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="w-64 p-1.5">
          <div className="flex items-center gap-3 px-2 py-2.5">
            <UserAvatar url={profile?.avatarUrl} name={name} size={44} busy={busy != null} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{name}</p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={busy != null} onClick={() => fileRef.current?.click()} className="gap-2.5 px-2 py-2">
            <Camera className="h-4 w-4" />
            {profile?.avatarUrl ? "Change photo" : "Add photo"}
          </DropdownMenuItem>
          {profile?.avatarUrl && (
            <DropdownMenuItem disabled={busy != null} onClick={remove} className="gap-2.5 px-2 py-2">
              <Trash2 className="h-4 w-4" />
              Remove photo
            </DropdownMenuItem>
          )}
          {role !== "ADMIN" && (
            <DropdownMenuItem onClick={() => router.push("/dashboard/settings")} className="gap-2.5 px-2 py-2">
              <UserPen className="h-4 w-4" />
              Edit profile
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={signOut} className="gap-2.5 px-2 py-2 text-destructive focus:text-destructive">
            <LogOut className="h-4 w-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
