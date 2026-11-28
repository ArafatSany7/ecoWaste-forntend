"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, FileWarning, ImageIcon, Loader2, MapPin, Radio, X } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { RoleGuard } from "@/components/auth/role-guard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { wasteRequestApi } from "@/api/waste-request.api";
import { adminApi } from "@/api/admin.api";
import type { JobStatus } from "@/api/collector.api";

interface AdminRequest {
  id: string;
  status: JobStatus;
  address: string;
  weight: number | null;
  createdAt: string;
  rejectionReason?: string | null;
  category?: { name: string } | null;
  zone?: { name: string } | null;
  citizen?: { firstName: string; lastName: string; phone: string } | null;
  assignedCollector?: { firstName: string; lastName: string } | null;
  serviceReport?: { actualWeight: number; notes: string | null; photoUrls: string[] } | null;
}

const IN_PROGRESS: JobStatus[] = ["APPROVED", "ASSIGNED", "SCHEDULED", "EN_ROUTE", "COLLECTOR_ARRIVED", "IN_PROGRESS"];

const SUB_STATUS: Partial<Record<JobStatus, string>> = {
  APPROVED: "Awaiting collector",
  ASSIGNED: "Collector notified",
  SCHEDULED: "Scheduled",
  EN_ROUTE: "On the way",
  COLLECTOR_ARRIVED: "Arrived",
  IN_PROGRESS: "Collecting",
};

const FILTERS = [
  { key: "all", label: "All", match: () => true },
  { key: "pending", label: "To review", match: (s: JobStatus) => s === "PENDING" },
  { key: "progress", label: "In progress", match: (s: JobStatus) => IN_PROGRESS.includes(s) },
  { key: "verify", label: "To verify", match: (s: JobStatus) => s === "COLLECTED" },
  { key: "done", label: "Completed", match: (s: JobStatus) => s === "COMPLETED" },
  { key: "declined", label: "Declined", match: (s: JobStatus) => s === "REJECTED" || s === "CANCELLED" },
] as const;

const errorMessage = (e: unknown, fallback: string) => (e as { message?: string })?.message || fallback;

function StatusCell({ r }: { r: AdminRequest }) {
  if (r.status === "PENDING") return <Badge variant="outline">Pending review</Badge>;
  if (r.status === "COLLECTED") return <Badge className="bg-amber-500 text-white">Awaiting verification</Badge>;
  if (r.status === "COMPLETED") return <Badge>Completed</Badge>;
  if (r.status === "REJECTED") return <Badge variant="destructive">Declined</Badge>;
  if (r.status === "CANCELLED") return <Badge variant="destructive">Cancelled</Badge>;
  const collector = r.assignedCollector ? `${r.assignedCollector.firstName} ${r.assignedCollector.lastName}`.trim() : null;
  return (
    <div className="space-y-1">
      <Badge variant="secondary">In progress</Badge>
      <p className="text-xs text-muted-foreground">
        {SUB_STATUS[r.status]}
        {collector ? ` · ${collector}` : ""}
      </p>
    </div>
  );
}

export default function AdminRequestsPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [declining, setDeclining] = useState<AdminRequest | null>(null);
  const [reviewing, setReviewing] = useState<AdminRequest | null>(null);

  const query = useQuery({
    queryKey: ["admin-requests"],
    queryFn: () => wasteRequestApi.getAll({ limit: 100 }),
    refetchInterval: 30000,
  });

  const requests = ((query.data as unknown as { data?: AdminRequest[] } | undefined)?.data ?? []) as AdminRequest[];
  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
  const shown = requests.filter((r) => active.match(r.status));

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-requests"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  const accept = useMutation({
    mutationFn: (id: string) => adminApi.acceptRequest(id),
    onSuccess: () => {
      toast.success("Accepted. A collector has been assigned and notified.");
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e, "Couldn't accept the request.")),
  });

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <div className="space-y-6">
        <PageHeader title="Manage Requests" description="Accept or decline new requests, follow pickups in progress, and verify collection proof." />

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter requests">
          {FILTERS.map((f) => {
            const count = requests.filter((r) => f.match(r.status)).length;
            const on = f.key === filter;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(f.key)}
                className={`flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors ${
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50"
                }`}
              >
                {f.label}
                <span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-muted text-muted-foreground"}`}>{count}</span>
              </button>
            );
          })}
        </div>

        {query.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-xl border bg-destructive/10 py-12 text-center text-destructive">
            <p>Failed to load requests. Please try again later.</p>
          </div>
        ) : shown.length === 0 ? (
          <div className="rounded-xl border border-dashed bg-card py-16 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
              <FileWarning className="h-6 w-6 text-primary" />
            </div>
            <p className="font-medium">Nothing here</p>
            <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">No requests match this filter right now.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Resident</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      <p className="font-medium">{r.category?.name ?? "Waste"}</p>
                      <p className="text-xs text-muted-foreground">
                        #{r.id.slice(-6).toUpperCase()} · {new Date(r.createdAt).toLocaleDateString()}
                        {r.weight != null ? ` · ~${r.weight} kg` : ""}
                      </p>
                    </TableCell>
                    <TableCell className="max-w-[240px]">
                      <p className="truncate">{r.address}</p>
                      {r.zone?.name && <p className="text-xs text-muted-foreground">{r.zone.name}</p>}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.citizen ? `${r.citizen.firstName} ${r.citizen.lastName}`.trim() : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusCell r={r} />
                      {r.status === "REJECTED" && r.rejectionReason && (
                        <p className="mt-1 max-w-[220px] truncate text-xs text-muted-foreground" title={r.rejectionReason}>
                          {r.rejectionReason}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.status === "PENDING" ? (
                        <div className="flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={() => setDeclining(r)} disabled={accept.isPending}>
                            <X className="mr-1 h-4 w-4" />
                            Decline
                          </Button>
                          <Button size="sm" onClick={() => accept.mutate(r.id)} disabled={accept.isPending}>
                            {accept.isPending && accept.variables === r.id ? (
                              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                            ) : (
                              <Check className="mr-1 h-4 w-4" />
                            )}
                            Accept
                          </Button>
                        </div>
                      ) : r.status === "COLLECTED" ? (
                        <Button size="sm" onClick={() => setReviewing(r)}>
                          <ImageIcon className="mr-1 h-4 w-4" />
                          Review proof
                        </Button>
                      ) : IN_PROGRESS.includes(r.status) ? (
                        <Link href={`/dashboard/requests/${r.id}/track`} className={buttonVariants({ size: "sm", variant: "outline" })}>
                          <Radio className="mr-1 h-4 w-4" />
                          Track
                        </Link>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <Dialog open={declining != null} onOpenChange={(o) => !o && setDeclining(null)}>
          <DialogContent className="sm:max-w-md">
            {declining && (
              <DeclineForm
                key={declining.id}
                request={declining}
                onCancel={() => setDeclining(null)}
                onDone={() => {
                  setDeclining(null);
                  refresh();
                }}
              />
            )}
          </DialogContent>
        </Dialog>

        <Dialog open={reviewing != null} onOpenChange={(o) => !o && setReviewing(null)}>
          <DialogContent className="sm:max-w-2xl">
            {reviewing && (
              <ReviewProof
                key={reviewing.id}
                request={reviewing}
                onCancel={() => setReviewing(null)}
                onDone={() => {
                  setReviewing(null);
                  refresh();
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </RoleGuard>
  );
}

function DeclineForm({ request, onCancel, onDone }: { request: AdminRequest; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const decline = useMutation({
    mutationFn: () => adminApi.rejectRequest(request.id, reason.trim()),
    onSuccess: () => {
      toast.success("Request declined. The resident has been notified.");
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e, "Couldn't decline the request.")),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("Tell the resident why, in a few words.");
      return;
    }
    setError(null);
    decline.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <DialogHeader>
        <DialogTitle>Decline request</DialogTitle>
        <DialogDescription>{request.address}</DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="decline-reason">Reason (shown to the resident)</Label>
        <Textarea
          id="decline-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. This address is outside our service zones"
          maxLength={300}
          aria-invalid={!!error}
          autoFocus
        />
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={decline.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" disabled={decline.isPending}>
          {decline.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Decline request
        </Button>
      </DialogFooter>
    </form>
  );
}

function ReviewProof({ request, onCancel, onDone }: { request: AdminRequest; onCancel: () => void; onDone: () => void }) {
  const report = request.serviceReport;
  const collector = request.assignedCollector ? `${request.assignedCollector.firstName} ${request.assignedCollector.lastName}`.trim() : "Collector";

  const verify = useMutation({
    mutationFn: () => adminApi.verifyCompletion(request.id),
    onSuccess: () => {
      toast.success("Verified. The invoice has been sent to the resident.");
      onDone();
    },
    onError: (e) => toast.error(errorMessage(e, "Couldn't verify this pickup.")),
  });

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle>Review collection proof</DialogTitle>
        <DialogDescription className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5" />
          {request.address}
        </DialogDescription>
      </DialogHeader>

      {!report ? (
        <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">No proof has been submitted for this pickup.</p>
      ) : (
        <>
          {report.photoUrls.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {report.photoUrls.map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="group overflow-hidden rounded-lg border">
                  <Image
                    unoptimized
                    width={480}
                    height={360}
                    src={url.replace("/image/upload/", "/image/upload/c_fill,w_480,h_360,q_auto,f_auto/")}
                    alt={`Proof photo ${i + 1}`}
                    className="aspect-[4/3] w-full object-cover transition-transform group-hover:scale-105"
                  />
                </a>
              ))}
            </div>
          ) : (
            <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">No photos were attached.</p>
          )}
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-muted/60 px-4 py-3">
              <dt className="text-xs text-muted-foreground">Actual weight</dt>
              <dd className="text-lg font-semibold">{report.actualWeight} kg</dd>
            </div>
            <div className="rounded-lg bg-muted/60 px-4 py-3">
              <dt className="text-xs text-muted-foreground">Collected by</dt>
              <dd className="text-lg font-semibold">{collector}</dd>
            </div>
            {report.notes && (
              <div className="col-span-2 rounded-lg bg-muted/60 px-4 py-3">
                <dt className="text-xs text-muted-foreground">Collector notes</dt>
                <dd className="mt-0.5">{report.notes}</dd>
              </div>
            )}
          </dl>
        </>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={verify.isPending}>
          Close
        </Button>
        <Button type="button" onClick={() => verify.mutate()} disabled={!report || verify.isPending}>
          {verify.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Verify &amp; complete
        </Button>
      </DialogFooter>
    </div>
  );
}
