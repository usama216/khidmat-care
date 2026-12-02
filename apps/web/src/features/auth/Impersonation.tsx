"use client";

import { useState } from "react";
import { ArrowLeft, Eye, LogIn } from "lucide-react";
import { adminButton, errorMessage, FormError, Modal } from "@/components/admin/ui";
import { useCan, useCurrentUser, useImpersonate, useStopImpersonating } from "./auth";

/**
 * Shown on every page while staff use someone's account, so nobody forgets whose account it is.
 */
export function ImpersonationBanner() {
  const me = useCurrentUser();
  const stop = useStopImpersonating();
  const user = me.data;
  if (!user?.impersonator) return null;
  return (
    <div role="status" className="sticky top-0 z-40 bg-amber-400 text-amber-950">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-sm">
        <p className="flex min-w-0 flex-1 items-center gap-2">
          <Eye className="size-4 shrink-0" aria-hidden="true" />
          <span>
            You&apos;re using <strong>{user.name ?? user.phone}</strong>&apos;s account as{" "}
            {user.impersonator.name ?? "staff"}.
            <span className="hidden sm:inline"> What you change is saved for them and logged. It ends by itself after 1 hour.</span>
          </span>
        </p>
        <button
          type="button"
          disabled={stop.isPending}
          onClick={() => stop.mutate()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-950 px-3 font-semibold text-white transition hover:bg-amber-900 disabled:opacity-60"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {stop.isPending ? "Going back..." : "Back to admin"}
        </button>
      </div>
    </div>
  );
}

/** Opens a patient's or physio's own panel to help them, without their password. */
export function OpenAccountButton({
  userId,
  name,
  kind,
  disabled,
}: {
  userId: string;
  name: string | null;
  kind: "patient" | "physio";
  disabled?: boolean;
}) {
  const can = useCan();
  const open = useImpersonate();
  const [confirming, setConfirming] = useState(false);
  if (!can("users.impersonate")) return null;

  const who = name ?? (kind === "physio" ? "this physiotherapist" : "this patient");

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        title={disabled ? "Inactive accounts can't be opened" : undefined}
        onClick={() => setConfirming(true)}
        className={adminButton("secondary")}
      >
        <LogIn className="size-4" aria-hidden="true" />
        Open their account
      </button>
      {confirming ? (
        <Modal title={`Open ${who}'s account?`} onClose={() => setConfirming(false)}>
          <div className="space-y-4 text-sm text-stone-700">
            <p>
              You&apos;ll see exactly what {who} sees, to help them or guide them through it. You don&apos;t need their
              password.
            </p>
            <ul className="list-disc space-y-1 ps-5">
              <li>Anything you change is saved for them, and the history notes that you did it.</li>
              <li>You can&apos;t see or change their password.</li>
              <li>Press &quot;Back to admin&quot; on the yellow bar when you&apos;re done. It ends by itself after 1 hour.</li>
            </ul>
            <FormError message={open.isError ? errorMessage(open.error) : null} />
            <button
              type="button"
              disabled={open.isPending}
              onClick={() => open.mutate({ userId, returnTo: `${window.location.pathname}${window.location.search}` })}
              className={adminButton("primary", "w-full")}
            >
              {open.isPending ? "Opening..." : `Open ${who}'s account`}
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
