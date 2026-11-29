"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { useQuery } from "@tanstack/react-query";
import { wasteRequestApi } from "@/api/waste-request.api";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Plus, Clock, MapPin, Truck, Radio, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Awaiting approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  ASSIGNED: "Collector assigned",
  SCHEDULED: "Scheduled",
  EN_ROUTE: "On the way",
  COLLECTOR_ARRIVED: "Collector arrived",
  IN_PROGRESS: "Collecting",
  COMPLETED: "Completed",
  COLLECTED: "Awaiting verification",
};

const LIVE = ["EN_ROUTE", "COLLECTOR_ARRIVED", "IN_PROGRESS"];

export default function RequestsPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["waste-requests"],
    queryFn: () => wasteRequestApi.getMyRequests(),
  });

  const requests: Record<string, unknown>[] = (data as { data?: Record<string, unknown>[] } | undefined)?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PageHeader title="My Requests" description="Manage and track your waste disposal requests." />
        
        <Link href="/dashboard/requests/new" className={buttonVariants({ className: "shrink-0" })}>
          <Plus className="mr-2 h-4 w-4" />
          New Request
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border rounded-xl p-5 space-y-4 bg-card">
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="text-center py-12 border rounded-xl bg-destructive/10 text-destructive">
          <p>Failed to load requests. Please try again later.</p>
        </div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16 border rounded-xl bg-card border-dashed">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-4">
            <Truck className="h-6 w-6 text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No Requests Found</h2>
          <p className="text-muted-foreground max-w-sm mx-auto mb-6">
            You haven&apos;t made any waste disposal requests yet. Create your first request to get started!
          </p>
          <Link href="/dashboard/requests/new" className={buttonVariants({ variant: "outline" })}>
            Create First Request
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {requests.map((req: Record<string, unknown>) => (
            <div key={String(req.id || req._id)} className="border rounded-xl p-5 bg-card hover:shadow-md transition-shadow flex flex-col h-full">
              <div className="mb-3 flex min-w-0 items-start justify-between gap-2">
                <Badge variant={req.status === 'PENDING' ? 'outline' : req.status === 'REJECTED' || req.status === 'CANCELLED' ? 'destructive' : 'default'} className="mb-2 shrink-0">
                  {STATUS_LABEL[String(req.status)] ?? String(req.status || "PENDING")}
                </Badge>
                {(() => {
                  const name = String((req.category as { name?: string } | undefined)?.name || req.wasteType || "Unknown");
                  return (
                    <Badge variant="secondary" className="min-w-0 max-w-[55%] shrink justify-start text-xs" title={name}>
                      <span className="truncate">{name}</span>
                    </Badge>
                  );
                })()}
              </div>
              <h3 className="font-semibold text-lg line-clamp-1">Request ID: {String(req.id || req._id).slice(0, 8)}</h3>
              <p className="text-muted-foreground text-sm mt-2 flex-1">
                Weight: {req.weight ? `${req.weight} kg` : 'Not specified'}
              </p>
              
              <div className="mt-4 pt-4 border-t space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <span className="line-clamp-1">{String(req.address)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>{req.createdAt ? new Date(String(req.createdAt)).toLocaleDateString() : 'N/A'}</span>
                </div>
              </div>

              {LIVE.includes(String(req.status)) ? (
                <Link
                  href={`/dashboard/requests/${String(req.id)}/track`}
                  className={buttonVariants({ className: "mt-4 min-h-11 w-full" })}
                >
                  <Radio className="mr-2 h-4 w-4 motion-safe:animate-pulse" />
                  Track live
                </Link>
              ) : (
                <Link
                  href={`/dashboard/requests/${String(req.id)}/track`}
                  className={buttonVariants({ variant: "outline", className: "mt-4 min-h-11 w-full" })}
                >
                  View progress
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
