"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/api/admin.api";
import { RoleGuard } from "@/components/auth/role-guard";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AddCollectorDialog } from "./add-collector-dialog";

const ROLE_LABEL: Record<string, string> = {
  CITIZEN: "Resident",
  COLLECTOR: "Collector",
  ADMIN: "Admin",
};

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminApi.getAllUsers(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.updateUserStatus(id, status),
    onSuccess: (_res, { status }) => {
      toast.success(
        status === "BLOCKED"
          ? "User blocked. They can't sign in until unblocked."
          : "User unblocked",
      );
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error: { message?: string }) => {
      toast.error(error?.message || "Couldn't update the status. Try again.");
    },
  });

  const users = (data as { data?: Record<string, unknown>[] } | undefined)?.data ?? [];

  return (
    <RoleGuard allowedRoles={["ADMIN"]}>
      <div className="space-y-6">
        <PageHeader
          title="Manage Users"
          description="Residents sign up themselves. Collectors are added here by an admin."
          actions={
            <Button type="button" onClick={() => setAddOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" /> Add collector
            </Button>
          }
        />
        <AddCollectorDialog open={addOpen} onOpenChange={setAddOpen} />

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : isError ? (
          <div className="text-center py-12 border rounded-xl bg-destructive/10 text-destructive">
            <p>Failed to load users. Please try again later.</p>
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16 border rounded-xl bg-card border-dashed">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-4">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Users Found</h2>
            <p className="text-muted-foreground max-w-sm mx-auto">
              There are currently no other users registered in the system.
            </p>
          </div>
        ) : (
          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-right">Manage Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user: Record<string, unknown>) => (
                  <TableRow key={String(user.id)}>
                    <TableCell className="font-medium">
                      {String(user.firstName || "")}{" "}
                      {String(user.lastName || "")}
                      {!user.firstName &&
                        !user.lastName &&
                        String(user.name || "Unknown")}
                    </TableCell>
                    <TableCell>{String(user.email)}</TableCell>
                    <TableCell>
                      {user.phone ? String(user.phone) : "N/A"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          user.status === "BLOCKED" ? "destructive" : "default"
                        }
                      >
                        {String(user.status || "ACTIVE")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {ROLE_LABEL[String(user.role)] ??
                          String(user.role || "Resident")}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {user.role === "ADMIN" ? (
                        <span className="text-sm text-muted-foreground">—</span>
                      ) : (
                        <Select
                          value={String(user.status || "ACTIVE")}
                          onValueChange={(val) =>
                            val &&
                            updateStatusMutation.mutate({
                              id: String(user.id),
                              status: String(val),
                            })
                          }
                          disabled={updateStatusMutation.isPending}
                        >
                          <SelectTrigger className="w-[120px] ml-auto">
                            <SelectValue placeholder="Status" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ACTIVE">Active</SelectItem>
                            <SelectItem value="BLOCKED">Blocked</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}
