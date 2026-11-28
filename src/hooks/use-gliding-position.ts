"use client";

import { useEffect, useRef, useState } from "react";

export interface GlidePoint {
  latitude: number;
  longitude: number;
  heading: number | null;
}

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

function bearing(from: GlidePoint, to: GlidePoint) {
  const dLng = toRad(to.longitude - from.longitude);
  const y = Math.sin(dLng) * Math.cos(toRad(to.latitude));
  const x =
    Math.cos(toRad(from.latitude)) * Math.sin(toRad(to.latitude)) -
    Math.sin(toRad(from.latitude)) * Math.cos(toRad(to.latitude)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function movedMeters(a: GlidePoint, b: GlidePoint) {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude) * Math.cos(toRad((a.latitude + b.latitude) / 2));
  return Math.sqrt(dLat * dLat + dLng * dLng) * 6_371_000;
}

export function useGlidingPosition(target: GlidePoint | null, durationMs: number) {
  const [shown, setShown] = useState<GlidePoint | null>(target);
  const current = useRef<GlidePoint | null>(target);

  const lat = target?.latitude ?? null;
  const lng = target?.longitude ?? null;
  const heading = target?.heading ?? null;

  useEffect(() => {
    if (lat == null || lng == null) {
      current.current = null;
      return;
    }
    const to: GlidePoint = { latitude: lat, longitude: lng, heading };
    const from = current.current ?? to;
    const travelled = movedMeters(from, to);
    const direction = heading ?? (travelled > 3 ? bearing(from, to) : from.heading);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const jump = reduce || travelled > 2000 || travelled < 0.5;
    const startedAt = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = jump ? 1 : Math.min(1, (now - startedAt) / durationMs);
      const next: GlidePoint = {
        latitude: from.latitude + (to.latitude - from.latitude) * t,
        longitude: from.longitude + (to.longitude - from.longitude) * t,
        heading: direction,
      };
      current.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lat, lng, heading, durationMs]);

  return lat == null || lng == null ? null : shown;
}
