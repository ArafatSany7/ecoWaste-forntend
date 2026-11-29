"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { LatLng } from "@/components/map/map-config";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-xl sm:h-80" />,
});

export interface ZoneRow {
  id: string;
  name: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
}

export interface ZoneFormValues {
  name: string;
  city: string;
  latitude: number | null;
  longitude: number | null;
}

interface ZoneDialogProps {
  open: boolean;
  zone: ZoneRow | null;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ZoneFormValues) => void;
}

export function ZoneDialog({ open, zone, saving, onOpenChange, onSubmit }: ZoneDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {open && <ZoneForm key={zone?.id ?? "new"} zone={zone} saving={saving} onSubmit={onSubmit} />}
      </DialogContent>
    </Dialog>
  );
}

function ZoneForm({ zone, saving, onSubmit }: { zone: ZoneRow | null; saving: boolean; onSubmit: (v: ZoneFormValues) => void }) {
  const [name, setName] = useState(zone?.name ?? "");
  const [city, setCity] = useState(zone?.city ?? "");
  const [center, setCenter] = useState<LatLng | null>(
    zone?.latitude != null && zone?.longitude != null ? { latitude: zone.latitude, longitude: zone.longitude } : null,
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ name: name.trim(), city: city.trim(), latitude: center?.latitude ?? null, longitude: center?.longitude ?? null });
      }}
      className="space-y-4"
    >
      <DialogHeader>
        <DialogTitle>{zone ? "Edit zone" : "Create zone"}</DialogTitle>
        <DialogDescription>Residents who use their location are matched to the nearest zone centre within 10 km.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="zone-name">Zone name</Label>
          <Input id="zone-name" placeholder="e.g. Uttara Zone 1" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="zone-city">City</Label>
          <Input id="zone-city" placeholder="e.g. Dhaka" value={city} onChange={(e) => setCity(e.target.value)} required />
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Zone centre</Label>
          {center && (
            <button type="button" onClick={() => setCenter(null)} className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline">
              Clear
            </button>
          )}
        </div>
        <LocationPicker value={center} onChange={setCenter} />
        {!center && <p className="text-xs text-muted-foreground">Tap the map to set the centre. Without one, this zone can&apos;t be suggested automatically.</p>}
      </div>
      <DialogFooter>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : zone ? "Save changes" : "Create zone"}
        </Button>
      </DialogFooter>
    </form>
  );
}
