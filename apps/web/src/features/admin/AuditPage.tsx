"use client";

import { useState } from "react";
import {
  Card,
  EmptyState,
  ErrorState,
  formatDateTime,
  PageHeader,
  Pagination,
  TableSkeleton,
} from "@/components/admin/ui";
import { RecordLink } from "@/components/admin/records";
import { useAuditLogs } from "./api";
import { orderHref, physioHref } from "./BookingsPage";

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.login_failed": "Failed sign-in",
  "auth.registered": "New account registered",
  "auth.password_changed": "Password changed",
  "user.phone_changed": "Phone number changed",
  "staff.created": "Staff added",
  "staff.updated": "Staff updated",
  "staff.password_reset": "Staff password reset",
  "user.password_reset_code_issued": "Password reset code given",
  "auth.password_reset_requested": "Password reset code requested",
  "auth.password_reset": "Password reset with a code",
  "provider.signup_reminders_sent": "Sign-up reminders sent",
  "provider.signups_removed": "Unfinished sign-ups removed",
  "provider.signups_restored": "Removed sign-ups restored",
  "provider.gender_changed": "Physio gender corrected",
  "admin.created_from_cli": "Admin account set up",
  "contact_message.status_changed": "Message status changed",
  "service.created": "Service added",
  "service.updated": "Service updated",
  "package.created": "Package added",
  "package.updated": "Package updated",
  "settings.updated": "Settings changed",
  "provider.submitted": "Physio application submitted",
  "provider.details_viewed": "Physio details viewed",
  "provider.check_updated": "Verification check updated",
  "provider.approve": "Physio approved",
  "provider.reject": "Physio rejected",
  "provider.suspend": "Physio suspended",
  "provider.reactivate": "Physio reactivated",
  "file.viewed": "Private file viewed",
  "topup.approved": "Top-up approved",
  "topup.rejected": "Top-up rejected",
  "wallet.adjusted": "Balance corrected",
  "booking.assigned": "Order assigned",
  "session.cancelled": "Session cancelled by staff",
  "session.no_show": "Session marked no-show",
  "complaint.updated": "Complaint updated",
};

const RECORD_LINKS: Record<string, (id: string) => string> = {
  provider: physioHref,
  booking: orderHref,
};

export function AuditPage() {
  const [page, setPage] = useState(1);
  const logs = useAuditLogs(page);

  return (
    <>
      <PageHeader title="Audit log" description="A permanent record of sign-ins and admin changes." />
      <Card className="mt-6">
        {logs.isPending ? (
          <TableSkeleton />
        ) : logs.isError ? (
          <ErrorState onRetry={() => void logs.refetch()} />
        ) : logs.data.items.length === 0 ? (
          <EmptyState title="Nothing recorded yet" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[42rem] text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-stone-500">
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">
                      Action
                    </th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">
                      Details
                    </th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">
                      IP address
                    </th>
                    <th scope="col" className="px-5 py-2.5 text-end font-medium">
                      When
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {logs.data.items.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-stone-900">{ACTION_LABELS[entry.action] ?? entry.action}</p>
                        <p className="text-xs text-stone-500">
                          {entry.actor_name ?? "System"}
                          {RECORD_LINKS[entry.entity_type] ? (
                            <>
                              {" · "}
                              <RecordLink href={RECORD_LINKS[entry.entity_type](entry.entity_id)}>Open record</RecordLink>
                            </>
                          ) : null}
                        </p>
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-stone-500">
                        {entry.metadata
                          ? Object.entries(entry.metadata)
                              .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
                              .join(", ")
                          : "-"}
                      </td>
                      <td className="px-5 py-3 text-xs text-stone-500 tabular-nums">{entry.ip_address ?? "-"}</td>
                      <td className="px-5 py-3 text-end text-xs whitespace-nowrap text-stone-500">
                        {formatDateTime(entry.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={logs.data.page}
              pageSize={logs.data.page_size}
              total={logs.data.total}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}
