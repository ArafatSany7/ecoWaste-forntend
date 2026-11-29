"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { zoneApi } from "@/api/zone.api";
import { RoleGuard } from "@/components/auth/role-guard";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Trash2, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { ZoneDialog, type ZoneFormValues, type ZoneRow } from "./zone-dialog";

function AdminZonesContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const page = parseInt(searchParams.get("page") || "1", 10);
  const search = searchParams.get("search") || "";
  const limit = 10;

  const [searchInput, setSearchInput] = useState(search);
  const [dialog, setDialog] = useState<{ zone: ZoneRow | null } | null>(null);
  const setIsCreateOpen = (open: boolean) => setDialog(open ? { zone: null } : null);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-zones", page, search],
    queryFn: () => zoneApi.getAll({ page, limit, search }),
  });

  const saveZoneMutation = useMutation({
    mutationFn: ({ id, values }: { id: string | null; values: ZoneFormValues }) =>
      id ? zoneApi.update(id, { ...values }) : zoneApi.create({ ...values }),
    onSuccess: (_res, { id }) => {
      toast.success(id ? "Zone updated" : "Zone created");
      queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
      queryClient.invalidateQueries({ queryKey: ["zones"] });
      setDialog(null);
    },
    onError: (err: { message?: string }) => {
      toast.error(err?.message || "Couldn't save the zone");
    }
  });

  const deleteZoneMutation = useMutation({
    mutationFn: (id: string) => zoneApi.delete(id),
    onSuccess: () => {
      toast.success("Zone deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["admin-zones"] });
    },
    onError: () => {
      toast.error("Failed to delete zone");
    }
  });

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this zone?")) {
      deleteZoneMutation.mutate(id);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    if (searchInput) {
      params.set("search", searchInput);
    } else {
      params.delete("search");
    }
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  };

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", newPage.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  const zones = (data as any)?.data || [];
  const total = (data as any)?.meta?.total || 0;
  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <PageHeader title="Manage Zones" description="Manage city zones for waste collection assignment." />

          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Zone
          </Button>
          <ZoneDialog
            open={dialog != null}
            zone={dialog?.zone ?? null}
            saving={saveZoneMutation.isPending}
            onOpenChange={(open) => !open && setDialog(null)}
            onSubmit={(values) => saveZoneMutation.mutate({ id: dialog?.zone?.id ?? null, values })}
          />

        </div>

        <form onSubmit={handleSearch} className="flex gap-2 max-w-sm">
          <Input
            placeholder="Search zones..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" />
          </Button>
        </form>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="text-center py-12 border rounded-xl bg-destructive/10 text-destructive">
            <p>Failed to load zones. Please try again later.</p>
          </div>
        ) : zones.length === 0 ? (
          <div className="text-center py-16 border rounded-xl bg-card border-dashed">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-4">
              <MapPin className="h-6 w-6 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Zones Found</h2>
            <p className="text-muted-foreground max-w-sm mx-auto mb-6">
              {search ? "No zones match your search query." : "There are currently no zones defined in the system."}
            </p>
            {search ? (
              <Button variant="outline" onClick={() => { setSearchInput(''); router.push(pathname); }}>
                Clear Search
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setIsCreateOpen(true)}>
                Create First Zone
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Zone Name</TableHead>
                    <TableHead>City/Area</TableHead>
                    <TableHead>Map centre</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zones.map((zone: Record<string, any>) => (
                    <TableRow key={String(zone.id || zone._id)}>
                      <TableCell className="font-medium">{String(zone.name)}</TableCell>
                      <TableCell>{String(zone.city || zone.area || "N/A")}</TableCell>
                      <TableCell>
                        {zone.latitude != null && zone.longitude != null ? (
                          <span className="text-sm tabular-nums text-muted-foreground">
                            {Number(zone.latitude).toFixed(4)}, {Number(zone.longitude).toFixed(4)}
                          </span>
                        ) : (
                          <Badge variant="outline" className="border-amber-300 text-amber-700">Not set</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">Active</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDialog({
                              zone: {
                                id: String(zone.id),
                                name: String(zone.name ?? ""),
                                city: String(zone.city ?? ""),
                                latitude: zone.latitude ?? null,
                                longitude: zone.longitude ?? null,
                              },
                            })
                          }
                        >
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Edit {String(zone.name)}</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(String(zone.id || zone._id))}
                          disabled={deleteZoneMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, total || 1)} of {total || zones.length} zones
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

export default function AdminZonesPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <AdminZonesContent />
    </Suspense>
  );
}
