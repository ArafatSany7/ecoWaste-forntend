"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { adminApi, type NewCollectorPayload } from "@/api/admin.api";
import { zoneApi } from "@/api/zone.api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface ZoneOption {
  id: string;
  name: string;
  city?: string;
}

type Errors = Partial<Record<keyof NewCollectorPayload, string>>;

const EMPTY: NewCollectorPayload = { firstName: "", lastName: "", email: "", phone: "", password: "", zoneId: "" };

function validate(v: NewCollectorPayload): Errors {
  const e: Errors = {};
  if (!v.firstName.trim()) e.firstName = "Enter a first name.";
  if (!v.lastName.trim()) e.lastName = "Enter a last name.";
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) e.email = "Enter a valid email.";
  if (!/^\+?[0-9\s-]{6,20}$/.test(v.phone.trim())) e.phone = "Enter a valid phone number.";
  if (v.password.length < 6) e.password = "Use at least 6 characters.";
  if (!v.zoneId) e.zoneId = "Choose the zone they'll collect in.";
  return e;
}

export function AddCollectorDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">{open && <AddCollectorForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function AddCollectorForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<NewCollectorPayload>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});

  const zonesQuery = useQuery({
    queryKey: ["zones", "all"],
    queryFn: () => zoneApi.getAll({ limit: 100 }),
    select: (res) => ((res as unknown as { data?: ZoneOption[] }).data ?? []) as ZoneOption[],
  });
  const zones = zonesQuery.data ?? [];

  const mutation = useMutation({
    mutationFn: adminApi.createCollector,
    onSuccess: () => {
      toast.success(`Collector account created for ${values.firstName.trim()}. Share the email and password with them.`);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      onDone();
    },
    onError: (error: { message?: string }) => {
      toast.error(error?.message || "Couldn't create the collector. Try again.");
    },
  });

  const set = (key: keyof NewCollectorPayload) => (value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const field = (key: keyof NewCollectorPayload, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-2">
      <Label htmlFor={`collector-${key}`}>{label}</Label>
      <Input
        id={`collector-${key}`}
        value={values[key]}
        onChange={(e) => set(key)(e.target.value)}
        aria-invalid={!!errors[key]}
        {...props}
      />
      {errors[key] && <p className="text-sm text-destructive">{errors[key]}</p>}
    </div>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const found = validate(values);
        setErrors(found);
        if (Object.keys(found).length > 0) return;
        mutation.mutate({
          ...values,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
        });
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>Add collector</DialogTitle>
        <DialogDescription>They sign in with this email and password and see pickups in their zone.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("firstName", "First name", { autoComplete: "off" })}
        {field("lastName", "Last name", { autoComplete: "off" })}
      </div>
      {field("email", "Email", { type: "email", autoComplete: "off" })}
      {field("phone", "Phone", { type: "tel", placeholder: "e.g. 01712345678", autoComplete: "off" })}
      {field("password", "Temporary password", { type: "text", autoComplete: "new-password" })}
      <div className="space-y-2">
        <Label htmlFor="collector-zone">Service zone</Label>
        {zonesQuery.isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : (
          <Select
            value={values.zoneId || null}
            onValueChange={(v) => set("zoneId")(v ? String(v) : "")}
            items={zones.map((z) => ({ value: z.id, label: z.city ? `${z.name}, ${z.city}` : z.name }))}
          >
            <SelectTrigger id="collector-zone" className="w-full" aria-invalid={!!errors.zoneId}>
              <SelectValue placeholder="Select a zone" />
            </SelectTrigger>
            <SelectContent>
              {zones.map((z) => (
                <SelectItem key={z.id} value={z.id}>
                  {z.city ? `${z.name}, ${z.city}` : z.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {zonesQuery.isError && <p className="text-sm text-destructive">Couldn&apos;t load zones. Close and try again.</p>}
        {!zonesQuery.isLoading && !zonesQuery.isError && zones.length === 0 && (
          <p className="text-sm text-muted-foreground">No zones yet. Create one under Zones first.</p>
        )}
        {errors.zoneId && <p className="text-sm text-destructive">{errors.zoneId}</p>}
      </div>
      <DialogFooter>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Create collector
        </Button>
      </DialogFooter>
    </form>
  );
}
