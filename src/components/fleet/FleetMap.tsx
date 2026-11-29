"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import MapGL, { Layer, Marker, NavigationControl, Popup, Source, type MapRef } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { formatDistanceToNowStrict } from "date-fns";
import { Maximize, Navigation2, Truck } from "lucide-react";
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_STYLE, type LatLng } from "@/components/map/map-config";
import { useGlidingPosition } from "@/hooks/use-gliding-position";
import { requestGroup, type FleetCollector, type FleetRequest, type RequestGroup } from "@/api/fleet.api";
import { GROUP_META, REQUEST_LABEL, STATE_META } from "./fleet-meta";

interface FleetMapProps {
  collectors: FleetCollector[];
  requests: FleetRequest[];
  showTrucks: boolean;
  groups: Record<RequestGroup, boolean>;
  selectedId: string | null;
  focusKey: number;
  onSelect: (id: string | null) => void;
  glideMs: number;
  className?: string;
}

export default function FleetMap({
  collectors,
  requests,
  showTrucks,
  groups,
  selectedId,
  focusKey,
  onSelect,
  glideMs,
  className,
}: FleetMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [loaded, setLoaded] = useState(false);
  const [openRequest, setOpenRequest] = useState<string | null>(null);
  const framed = useRef(false);

  const trucks = useMemo(() => (showTrucks ? collectors.filter((c) => c.location) : []), [collectors, showTrucks]);
  const pins = useMemo(
    () => requests.filter((r): r is FleetRequest & { destination: LatLng } => r.destination != null && groups[requestGroup(r.status)]),
    [requests, groups],
  );

  const latest = useRef({ trucks, pins, collectors, selectedId });
  useEffect(() => {
    latest.current = { trucks, pins, collectors, selectedId };
  });

  const fitAll = useCallback((animate: boolean) => {
    const map = mapRef.current;
    if (!map) return;
    const points: LatLng[] = [...latest.current.trucks.map((t) => t.location as LatLng), ...latest.current.pins.map((p) => p.destination)];
    if (points.length === 0) {
      map.easeTo({ center: [DEFAULT_CENTER.longitude, DEFAULT_CENTER.latitude], zoom: DEFAULT_ZOOM, duration: animate ? 800 : 0 });
      return;
    }
    if (points.length === 1) {
      map.easeTo({ center: [points[0].longitude, points[0].latitude], zoom: 14, duration: animate ? 800 : 0 });
      return;
    }
    const lngs = points.map((p) => p.longitude);
    const lats = points.map((p) => p.latitude);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 64, maxZoom: 15, duration: animate ? 800 : 0 },
    );
  }, []);

  const hasPoints = trucks.length + pins.length > 0;
  useEffect(() => {
    if (!loaded || framed.current || !hasPoints) return;
    framed.current = true;
    fitAll(false);
  }, [loaded, hasPoints, fitAll]);

  useEffect(() => {
    const map = mapRef.current;
    const { collectors: all, selectedId: id } = latest.current;
    if (!loaded || !map || focusKey === 0 || !id) return;
    const c = all.find((x) => x.id === id);
    const target = c?.location ?? c?.activeJob?.destination;
    if (target) map.flyTo({ center: [target.longitude, target.latitude], zoom: Math.max(map.getZoom(), 14.5), duration: 900 });
  }, [focusKey, loaded]);

  const popup = openRequest ? pins.find((p) => p.id === openRequest) : undefined;

  return (
    <div className={`relative overflow-hidden rounded-xl border ${className ?? "h-[32rem]"}`}>
      <MapGL
        ref={mapRef}
        initialViewState={{ latitude: DEFAULT_CENTER.latitude, longitude: DEFAULT_CENTER.longitude, zoom: DEFAULT_ZOOM }}
        mapStyle={MAP_STYLE}
        attributionControl={{ compact: true }}
        onLoad={() => setLoaded(true)}
        onClick={() => {
          setOpenRequest(null);
          onSelect(null);
        }}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {pins.map((r) => {
          const group = requestGroup(r.status);
          const linked = selectedId != null && r.collectorId === selectedId;
          return (
            <Marker
              key={r.id}
              latitude={r.destination.latitude}
              longitude={r.destination.longitude}
              anchor="center"
              style={{ zIndex: linked || openRequest === r.id ? 2 : 1 }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                setOpenRequest(r.id);
              }}
            >
              <button
                type="button"
                aria-label={`${GROUP_META[group].label}: ${r.address}`}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={`block rounded-full border-2 border-white shadow-md transition-[width,height] ${linked ? "h-5 w-5" : "h-3.5 w-3.5"}`}
                  style={{ background: GROUP_META[group].color }}
                />
              </button>
            </Marker>
          );
        })}

        {trucks.map((c) => (
          <FleetVehicle
            key={c.id}
            collector={c}
            selected={c.id === selectedId}
            glideMs={glideMs}
            onSelect={(id) => {
              setOpenRequest(null);
              onSelect(id);
            }}
          />
        ))}

        {popup && (
          <Popup
            latitude={popup.destination.latitude}
            longitude={popup.destination.longitude}
            anchor="bottom"
            offset={14}
            closeButton={false}
            closeOnClick={false}
            maxWidth="18rem"
            onClose={() => setOpenRequest(null)}
          >
            <RequestPopup r={popup} />
          </Popup>
        )}
      </MapGL>

      {!hasPoints && loaded && (
        <p className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-background/95 px-4 py-2 text-sm text-muted-foreground shadow-md">
          Nothing on the map right now
        </p>
      )}

      <button
        type="button"
        onClick={() => fitAll(true)}
        className="absolute bottom-3 left-3 flex min-h-11 items-center gap-2 rounded-full bg-background/95 px-4 text-sm font-medium shadow-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Maximize className="h-4 w-4" />
        Fit all
      </button>
    </div>
  );
}

function FleetVehicle({
  collector: c,
  selected,
  glideMs,
  onSelect,
}: {
  collector: FleetCollector;
  selected: boolean;
  glideMs: number;
  onSelect: (id: string) => void;
}) {
  const loc = c.location;
  const target = loc ? { latitude: loc.latitude, longitude: loc.longitude, heading: loc.heading } : null;
  const pos = useGlidingPosition(target, glideMs);
  const dest = c.state === "ON_TRIP" ? c.activeJob?.destination : null;

  const route = useMemo(
    () =>
      pos && dest
        ? {
            type: "Feature" as const,
            properties: {},
            geometry: {
              type: "LineString" as const,
              coordinates: [
                [pos.longitude, pos.latitude],
                [dest.longitude, dest.latitude],
              ],
            },
          }
        : null,
    [pos, dest],
  );

  if (!pos) return null;
  const meta = STATE_META[c.state];
  const name = `${c.firstName} ${c.lastName}`;

  return (
    <>
      {route && (
        <Source id={`route-${c.id}`} type="geojson" data={route}>
          <Layer
            id={`route-line-${c.id}`}
            type="line"
            layout={{ "line-cap": "round" }}
            paint={{
              "line-color": meta.color,
              "line-width": selected ? 3.5 : 2.5,
              "line-opacity": selected ? 0.85 : 0.5,
              "line-dasharray": [1.5, 1.5],
            }}
          />
        </Source>
      )}
      <Marker
        latitude={pos.latitude}
        longitude={pos.longitude}
        anchor="center"
        style={{ zIndex: selected ? 4 : 3 }}
        onClick={(e) => {
          e.originalEvent.stopPropagation();
          onSelect(c.id);
        }}
      >
        <button
          type="button"
          aria-label={`${name}, ${meta.label}`}
          aria-pressed={selected}
          className="group relative flex cursor-pointer flex-col items-center outline-none"
        >
          <span className="relative flex h-10 w-10 items-center justify-center">
            {c.state === "ON_TRIP" && !c.location?.stale && (
              <span
                className="absolute inset-0 animate-ping rounded-full opacity-30 motion-reduce:animate-none"
                style={{ background: meta.color }}
              />
            )}
            <span
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border-[3px] text-white shadow-lg transition-transform group-focus-visible:ring-2 group-focus-visible:ring-ring ${
                selected ? "scale-110 border-amber-300" : "border-white"
              } ${c.location?.stale ? "opacity-60" : ""}`}
              style={{ background: meta.color }}
            >
              {pos.heading != null && c.state === "ON_TRIP" ? (
                <Navigation2 className="h-4 w-4 fill-current" style={{ transform: `rotate(${pos.heading}deg)` }} />
              ) : (
                <Truck className="h-4 w-4" />
              )}
            </span>
          </span>
          <span
            className={`mt-0.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold shadow ${
              selected ? "bg-foreground text-background" : "bg-background/95 text-foreground"
            }`}
          >
            {c.firstName}
          </span>
        </button>
      </Marker>
    </>
  );
}

function RequestPopup({ r }: { r: FleetRequest }) {
  const group = requestGroup(r.status);
  const live = r.status === "EN_ROUTE" || r.status === "COLLECTOR_ARRIVED";
  return (
    <div className="space-y-2 p-1 text-foreground">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide" style={{ color: GROUP_META[group].color }}>
        <span className="h-2 w-2 rounded-full" style={{ background: GROUP_META[group].color }} />
        {REQUEST_LABEL[r.status] ?? r.status}
      </p>
      <p className="text-sm font-medium leading-snug">{r.address}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        {r.category && (
          <>
            <dt>Waste</dt>
            <dd className="text-foreground">{r.category}</dd>
          </>
        )}
        {r.zone && (
          <>
            <dt>Zone</dt>
            <dd className="text-foreground">{r.zone.name}</dd>
          </>
        )}
        {r.citizen && (
          <>
            <dt>Resident</dt>
            <dd className="text-foreground">{r.citizen}</dd>
          </>
        )}
        <dt>Collector</dt>
        <dd className="text-foreground">{r.collector ?? "Not assigned"}</dd>
        <dt>Requested</dt>
        <dd className="text-foreground">{formatDistanceToNowStrict(new Date(r.createdAt), { addSuffix: true })}</dd>
      </dl>
      <div className="flex gap-3 pt-1 text-xs font-medium">
        <Link href="/dashboard/admin/requests" className="text-primary underline-offset-2 hover:underline">
          {group === "review" ? "Review request" : group === "verify" ? "Review proof" : "Manage request"}
        </Link>
        {live && (
          <Link href={`/dashboard/requests/${r.id}/track`} className="text-primary underline-offset-2 hover:underline">
            Track live
          </Link>
        )}
      </div>
    </div>
  );
}
