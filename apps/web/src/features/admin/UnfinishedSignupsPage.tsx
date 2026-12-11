"use client";

import { useMemo, useState } from "react";
import { BellRing, CircleCheck, MessageCircle, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
import {
  adminButton,
  adminInput,
  Badge,
  Card,
  EmptyState,
  errorMessage,
  ErrorState,
  FormError,
  formatDateTime,
  Modal,
  PageHeader,
  TableSkeleton,
} from "@/components/admin/ui";
import { BackLink, RecordLink, Segmented } from "@/components/admin/records";
import { cn } from "@/lib/cn";
import { site } from "@/config/site";
import { physioHref } from "./BookingsPage";
import {
  type RemindResult,
  type SignupMissing,
  type SignupStage,
  type UnfinishedSignup,
  useRemindSignups,
  useRemoveSignups,
  useRestoreSignups,
  useUnfinishedSignups,
} from "./operationsApi";

const MISSING_LABEL: Record<SignupMissing, string> = {
  PROFILE: "Profile",
  PHOTO: "Photo",
  CNIC_FRONT: "CNIC front",
  CNIC_BACK: "CNIC back",
  DEGREE: "Degree",
  SUBMIT: "Only “Submit” left",
};

// What the physiotherapist is asked to do, in the message staff send by hand.
const MISSING_ASK: Record<SignupMissing, string> = {
  PROFILE: "fill in your profile",
  PHOTO: "add your photo",
  CNIC_FRONT: "upload the front of your CNIC",
  CNIC_BACK: "upload the back of your CNIC",
  DEGREE: "upload your degree",
  SUBMIT: "press Submit",
};

const STAGES: { value: SignupStage | undefined; label: string }[] = [
  { value: undefined, label: "All" },
  { value: "NO_PROFILE", label: "Account only" },
  { value: "DRAFT", label: "Profile started" },
];

const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

function ago(iso: string) {
  const days = daysAgo(iso);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}

/** The message for staff to send by hand, used until the WhatsApp template is approved. */
function manualMessage(item: UnfinishedSignup) {
  const asks = item.missing.map((m) => MISSING_ASK[m]);
  const todo = asks.length > 1 ? `${asks.slice(0, -1).join(", ")} and ${asks.at(-1)}` : asks[0];
  return [
    `Assalam o Alaikum${item.name ? ` ${item.name}` : ""},`,
    "You started registering as a physiotherapist on Khidmat Home Care but your profile isn't complete yet.",
    `To start getting home-visit patients near you, please sign in and ${todo}: ${site.url}/login/`,
    "Reply here if you need any help.",
  ].join("\n");
}

function whatsappLink(item: UnfinishedSignup) {
  return `https://wa.me/${item.phone.replace(/\D/g, "")}?text=${encodeURIComponent(manualMessage(item))}`;
}

function resultText(result: RemindResult) {
  const parts = [`${result.sent} reminder${result.sent === 1 ? "" : "s"} sent`];
  if (result.skipped) parts.push(`${result.skipped} skipped (already reminded today or finished)`);
  if (result.failed) parts.push(`${result.failed} couldn't be delivered`);
  return `${parts.join(" · ")}.`;
}

export function UnfinishedSignupsPage() {
  const [showRemoved, setShowRemoved] = useState(false);
  const signups = useUnfinishedSignups(showRemoved);
  const remind = useRemindSignups();
  const removeSignups = useRemoveSignups();
  const restore = useRestoreSignups();
  const [removing, setRemoving] = useState<UnfinishedSignup | null>(null);
  const [reason, setReason] = useState("");
  const [stage, setStage] = useState<SignupStage | undefined>(undefined);
  const [confirming, setConfirming] = useState<UnfinishedSignup[] | null>(null);
  const [result, setResult] = useState<RemindResult | null>(null);

  const all = useMemo(() => signups.data?.items ?? [], [signups.data]);
  const items = stage ? all.filter((item) => item.stage === stage) : all;
  const due = items.filter((item) => item.can_remind);
  const ready = (signups.data?.reminders_ready ?? false) && !showRemoved;
  const counts = {
    NO_PROFILE: all.filter((item) => item.stage === "NO_PROFILE").length,
    DRAFT: all.filter((item) => item.stage === "DRAFT").length,
  };

  const send = (people: UnfinishedSignup[]) => {
    setResult(null);
    remind.mutate(
      people.map((item) => item.user_id),
      {
        onSuccess: (sent) => {
          setResult(sent);
          setConfirming(null);
        },
      },
    );
  };

  return (
    <>
      <BackLink href="/admin/providers/" label="Physiotherapists" />
      <PageHeader
        title="Unfinished sign-ups"
        description="Physiotherapists who created an account but haven't submitted their profile for review."
        actions={
          <button
            type="button"
            disabled={!ready || due.length === 0 || remind.isPending}
            hidden={showRemoved}
            onClick={() => setConfirming(due)}
            className={adminButton("primary")}
          >
            <BellRing className="size-4" aria-hidden="true" />
            Remind all ({due.length})
          </button>
        }
      />

      {signups.data && !ready && !showRemoved ? (
        <div className="mt-4 flex gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-950 ring-1 ring-amber-200">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>One-click reminders turn on once the WhatsApp template is approved</strong> and set on the API
            (WHATSAPP_SIGNUP_REMINDER_TEMPLATE). Until then, use the WhatsApp button on each row: it opens a ready
            message telling them exactly what&apos;s left.
          </p>
        </div>
      ) : null}
      {result ? (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 rounded-xl bg-brand-50 p-4 text-sm text-brand-950 ring-1 ring-brand-100"
        >
          <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
          {resultText(result)}
        </p>
      ) : null}
      <div className="mt-4">
        <FormError message={remind.isError && !confirming ? errorMessage(remind.error) : null} />
      </div>

      <Card className="mt-4">
        <div className="flex flex-wrap items-center gap-3 border-b border-stone-200 p-4">
          <Segmented
            label="Filter by step"
            value={stage}
            onChange={setStage}
            options={STAGES.map((option) => ({
              ...option,
              count: option.value ? counts[option.value] : undefined,
            }))}
          />
          <label className="flex items-center gap-2 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={showRemoved}
              onChange={(event) => {
                setShowRemoved(event.target.checked);
                setResult(null);
              }}
              className="size-4 accent-brand-700"
            />
            Show removed
          </label>
          <p className="ms-auto text-xs text-stone-500">
            {showRemoved
              ? "Removed people can't sign in and never get reminders. Restore anyone removed by mistake."
              : `Each person is reminded at most once every ${signups.data?.cooldown_hours ?? 24} hours.`}
          </p>
        </div>

        {signups.isPending ? (
          <TableSkeleton />
        ) : signups.isError ? (
          <ErrorState onRetry={() => void signups.refetch()} />
        ) : items.length === 0 ? (
          showRemoved ? (
            <EmptyState title="Nobody removed" description="People you remove as not interested appear here." />
          ) : (
            <EmptyState
              title="Everyone has finished signing up"
              description="New unfinished sign-ups will appear here."
            />
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[52rem] text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                  <th scope="col" className="px-5 py-2.5 text-start font-medium">
                    Physiotherapist
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-medium">
                    Still to do
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-medium">
                    Signed up
                  </th>
                  <th scope="col" className="px-5 py-2.5 text-start font-medium">
                    Last reminder
                  </th>
                  <th scope="col" className="w-px px-5 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {items.map((item) => (
                  <tr key={item.user_id} className="align-top">
                    <td className="px-5 py-3">
                      {item.provider_id ? (
                        <RecordLink href={physioHref(item.provider_id)}>{item.name ?? "Unnamed"}</RecordLink>
                      ) : (
                        <p className="font-medium text-stone-900">{item.name ?? "Unnamed"}</p>
                      )}
                      <p className="text-xs text-stone-500 tabular-nums">{item.phone}</p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        <Badge tone={item.stage === "DRAFT" ? "attention" : "neutral"}>
                          {item.stage === "DRAFT" ? "Profile started" : "Account only"}
                        </Badge>
                        {item.stage === "DRAFT"
                          ? item.missing.map((missing) => (
                              <span
                                key={missing}
                                className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600"
                              >
                                {MISSING_LABEL[missing]}
                              </span>
                            ))
                          : null}
                      </div>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-stone-600">
                      <span title={formatDateTime(item.registered_at)}>{ago(item.registered_at)}</span>
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap text-stone-600">
                      {item.last_reminded_at ? (
                        <>
                          <span title={formatDateTime(item.last_reminded_at)}>{ago(item.last_reminded_at)}</span>
                          <span className="block text-xs text-stone-500">
                            {item.reminders_sent} {item.reminders_sent === 1 ? "reminder" : "reminders"} so far
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-400">Never</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-end whitespace-nowrap">
                      <div className="flex justify-end gap-1.5">
                        {showRemoved ? (
                          <button
                            type="button"
                            disabled={restore.isPending}
                            onClick={() => restore.mutate([item.user_id])}
                            className={adminButton("secondary", "h-8 px-2.5 text-[0.8rem]")}
                          >
                            <RotateCcw className="size-3.5" aria-hidden="true" />
                            Restore
                          </button>
                        ) : (
                          <>
                            <a
                              href={whatsappLink(item)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={adminButton("secondary", "h-8 px-2.5 text-[0.8rem]")}
                            >
                              <MessageCircle className="size-3.5" aria-hidden="true" />
                              WhatsApp
                            </a>
                            {ready ? (
                              <button
                                type="button"
                                disabled={!item.can_remind || remind.isPending}
                                title={item.can_remind ? undefined : "Already reminded in the last day"}
                                onClick={() => send([item])}
                                className={adminButton("primary", "h-8 px-2.5 text-[0.8rem]")}
                              >
                                <BellRing className="size-3.5" aria-hidden="true" />
                                Remind
                              </button>
                            ) : null}
                            <button
                              type="button"
                              title="Not interested: remove from this list"
                              onClick={() => {
                                removeSignups.reset();
                                setReason("");
                                setRemoving(item);
                              }}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-2.5 text-[0.8rem] font-medium text-red-700 ring-1 ring-red-200 transition hover:bg-red-50"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                              Remove
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {removing ? (
        <Modal title={`Remove ${removing.name ?? removing.phone}?`} onClose={() => setRemoving(null)}>
          <div className="space-y-4">
            <p className="text-sm text-stone-600">
              Their account is closed: they disappear from this list, can&apos;t sign in and never get another reminder.
              Nothing is deleted, so you can restore them later from &ldquo;Show removed&rdquo;.
            </p>
            <label className="block text-sm">
              <span className="font-medium text-stone-800">Reason (optional)</span>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={300}
                placeholder="e.g. Said they are not interested"
                className={cn(adminInput, "mt-1.5")}
              />
            </label>
            <FormError message={removeSignups.isError ? errorMessage(removeSignups.error) : null} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRemoving(null)} className={adminButton("secondary")}>
                Cancel
              </button>
              <button
                type="button"
                disabled={removeSignups.isPending}
                onClick={() =>
                  removeSignups.mutate(
                    { userIds: [removing.user_id], reason: reason.trim() },
                    { onSuccess: () => setRemoving(null) },
                  )
                }
                className="inline-flex h-9 items-center justify-center rounded-lg bg-red-600 px-3 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {removeSignups.isPending ? "Removing..." : "Remove"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {confirming ? (
        <Modal title="Send reminders?" onClose={() => setConfirming(null)}>
          <div className="space-y-4">
            <p className="text-sm text-stone-600">
              {confirming.length} {confirming.length === 1 ? "physiotherapist gets" : "physiotherapists get"} a WhatsApp
              message asking them to finish signing up. Anyone reminded in the last day is left out.
            </p>
            <FormError message={remind.isError ? errorMessage(remind.error) : null} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(null)} className={adminButton("secondary")}>
                Cancel
              </button>
              <button
                type="button"
                disabled={remind.isPending}
                onClick={() => send(confirming)}
                className={adminButton("primary")}
              >
                {remind.isPending ? "Sending..." : `Send ${confirming.length} reminders`}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
