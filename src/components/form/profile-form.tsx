"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Camera, CircleAlert, Loader2 } from "lucide-react";
import { UserAvatar } from "@/components/profile/user-avatar";
import { displayName, useAvatarUpload } from "@/hooks/use-my-profile";
import { userApi, type MyProfile } from "@/api/user.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthStore } from "@/store/auth.store";

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name").max(50),
  lastName: z.string().trim().min(1, "Enter your last name").max(50),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[0-9\s-]{6,20}$/.test(v), "Enter a valid phone number"),
  defaultAddress: z
    .string()
    .trim()
    .max(200)
    .refine((v) => v === "" || v.length >= 3, "Address must be at least 3 characters"),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

const toValues = (p: MyProfile): ProfileFormValues => ({
  firstName: p.firstName ?? "",
  lastName: p.lastName ?? "",
  phone: p.phone ?? "",
  defaultAddress: p.defaultAddress ?? "",
});

export function ProfileForm() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((state) => state.updateUser);

  const query = useQuery({
    queryKey: ["user-profile"],
    queryFn: userApi.getProfile,
  });
  const profile = query.data?.data;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: "", lastName: "", phone: "", defaultAddress: "" },
  });

  // The cached profile also changes on photo upload/removal; keep any
  // fields the user is still editing instead of overwriting them.
  useEffect(() => {
    if (profile) reset(toValues(profile), { keepDirtyValues: true });
  }, [profile, reset]);

  const updateMutation = useMutation({
    mutationFn: userApi.updateProfile,
    onSuccess: (res) => {
      const p = res.data;
      queryClient.setQueryData(["user-profile"], res);
      reset(toValues(p));
      updateUser({ firstName: p.firstName ?? undefined, lastName: p.lastName ?? undefined });
      toast.success("Profile updated");
    },
    onError: (error: { message?: string }) => {
      toast.error(error?.message || "Couldn't update your profile. Try again.");
    },
  });

  if (query.isLoading) {
    return (
      <div className="max-w-2xl space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
        <Skeleton className="h-16" />
        <Skeleton className="h-10 w-32" />
      </div>
    );
  }

  if (!profile) {
    return (
      <p className="flex items-center gap-2 text-sm text-destructive">
        <CircleAlert className="h-4 w-4" />
        {(query.error as { message?: string } | null)?.message ?? "Couldn't load your profile."}
      </p>
    );
  }

  const isCitizen = profile.role === "CITIZEN";
  const isCollector = profile.role === "COLLECTOR";
  const busy = updateMutation.isPending;

  if (!profile.canEditProfile) {
    return (
      <div className="max-w-2xl space-y-6">
        <PhotoField profile={profile} />
        <ReadOnly id="email" label="Email address" value={profile.email} />
        <p className="text-sm text-muted-foreground">Admin accounts don&apos;t have a personal profile to edit.</p>
      </div>
    );
  }

  const onSubmit = (v: ProfileFormValues) => {
    updateMutation.mutate({
      firstName: v.firstName,
      lastName: v.lastName,
      phone: v.phone,
      ...(isCitizen ? { defaultAddress: v.defaultAddress } : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-2xl space-y-6" noValidate>
      <PhotoField profile={profile} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="firstName">First name</Label>
          <Input id="firstName" autoComplete="given-name" aria-invalid={!!errors.firstName} {...register("firstName")} disabled={busy} />
          {errors.firstName && <p className="text-sm text-destructive">{errors.firstName.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="lastName">Last name</Label>
          <Input id="lastName" autoComplete="family-name" aria-invalid={!!errors.lastName} {...register("lastName")} disabled={busy} />
          {errors.lastName && <p className="text-sm text-destructive">{errors.lastName.message}</p>}
        </div>
      </div>

      <ReadOnly id="email" label="Email address" value={profile.email} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="phone">Phone number</Label>
          <Input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="017XXXXXXXX"
            aria-invalid={!!errors.phone}
            {...register("phone")}
            disabled={busy}
          />
          {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
        </div>
        {isCitizen && (
          <div className="space-y-2">
            <Label htmlFor="defaultAddress">Default address</Label>
            <Input
              id="defaultAddress"
              autoComplete="street-address"
              placeholder="House, road, area"
              aria-invalid={!!errors.defaultAddress}
              {...register("defaultAddress")}
              disabled={busy}
            />
            {errors.defaultAddress && <p className="text-sm text-destructive">{errors.defaultAddress.message}</p>}
          </div>
        )}
        {isCollector && <ReadOnly id="zone" label="Service zone" value={profile.zone?.name ?? "Not assigned"} hint="Set by an admin" />}
      </div>

      <Button type="submit" disabled={busy || !isDirty}>
        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Save changes
      </Button>
    </form>
  );
}

function PhotoField({ profile }: { profile: MyProfile }) {
  const { change, remove, busy } = useAvatarUpload();
  const inputRef = useRef<HTMLInputElement>(null);
  const name = displayName(profile);

  return (
    <div className="flex items-center gap-4">
      <UserAvatar url={profile.avatarUrl} name={name} size={72} busy={busy != null} />
      <div className="space-y-2">
        <p className="text-sm font-medium">Profile photo</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy != null} onClick={() => inputRef.current?.click()}>
            <Camera className="mr-2 h-4 w-4" />
            {busy === "uploading" ? "Uploading…" : profile.avatarUrl ? "Change photo" : "Add photo"}
          </Button>
          {profile.avatarUrl && (
            <Button type="button" variant="ghost" size="sm" disabled={busy != null} onClick={remove}>
              Remove
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">JPG or PNG, up to 10 MB. It&apos;s cropped to a square.</p>
      </div>
      <input
        ref={inputRef}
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
    </div>
  );
}

function ReadOnly({ id, label, value, hint }: { id: string; label: string; value: string; hint?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {hint && <span className="ml-1 font-normal text-muted-foreground">· {hint}</span>}
      </Label>
      <Input id={id} value={value} readOnly disabled className="bg-muted" />
    </div>
  );
}
