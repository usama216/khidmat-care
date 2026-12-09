"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, Copy, KeyRound, MessageCircle } from "lucide-react";
import { adminButton, adminInput, errorMessage, FormError, FormField, formatDateTime, Modal } from "@/components/admin/ui";
import { site } from "@/config/site";
import { useIssueResetCode, type SupportResetCode } from "./operationsApi";

/**
 * Support help someone who forgot their password by giving them a one-time code. The person
 * types it on the "Forgot password" page and chooses their own new password, so staff never
 * know it. The code goes only to the account's own WhatsApp number.
 */
export function ResetCodeButton({ kind, id }: { kind: "provider" | "patient"; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={adminButton("ghost", "h-7 px-2 text-xs")}>
        <KeyRound className="size-3.5" aria-hidden="true" />
        Reset password
      </button>
      {open ? <ResetCodeDialog kind={kind} id={id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function message(code: string) {
  return [
    `Your Khidmat Home Care password reset code is ${code}.`,
    `Open ${site.url}/forgot-password/ and enter it with your phone number to choose a new password.`,
    "It works for 60 minutes. Don't share it with anyone.",
  ].join("\n");
}

function ResetCodeDialog({ kind, id, onClose }: { kind: "provider" | "patient"; id: string; onClose: () => void }) {
  const fieldId = useId();
  const issue = useIssueResetCode();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [issued, setIssued] = useState<SupportResetCode | null>(null);
  const [copied, setCopied] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Write how you confirmed it's really them.");
      return;
    }
    setError(undefined);
    issue.mutate({ kind, id, reason: reason.trim() }, { onSuccess: setIssued });
  };

  if (issued) {
    const text = message(issued.code);
    return (
      <Modal title="Reset code" onClose={onClose}>
        <div className="space-y-4">
          <p className="text-center text-3xl font-semibold tracking-[0.3em] text-stone-900 tabular-nums">{issued.code}</p>
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
            Send it only to <strong className="tabular-nums">{issued.phone}</strong>, the number on the account. It works
            once, until {formatDateTime(issued.expires_at)}. Any earlier code for this number has stopped working.
          </p>
          <pre className="rounded-lg bg-stone-50 p-3 text-xs whitespace-pre-wrap text-stone-700 ring-1 ring-stone-200">{text}</pre>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(text).then(() => setCopied(true));
              }}
              className={adminButton("secondary")}
            >
              {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
              {copied ? "Copied" : "Copy message"}
            </button>
            <a
              href={`https://wa.me/${issued.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={adminButton("primary")}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Open in WhatsApp
            </a>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Reset password" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="text-sm text-stone-600">
          You&apos;ll get a one-time code to send them on WhatsApp. They enter it on the website and choose their own new
          password. Their current password keeps working until they do.
        </p>
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
          First make sure it&apos;s really them, for example they messaged from the number on the account. Never send the
          code to a different number; change the phone number first if it&apos;s really changed.
        </p>
        <FormField
          id={`${fieldId}-reason`}
          label="How did you confirm it's them?"
          hint="Saved in the record's history, e.g. Messaged from their registered number."
          error={error}
        >
          <input
            id={`${fieldId}-reason`}
            autoFocus
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            aria-invalid={Boolean(error)}
            className={adminInput}
          />
        </FormField>
        <FormError message={issue.isError ? errorMessage(issue.error) : null} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={adminButton("secondary")}>
            Cancel
          </button>
          <button type="submit" disabled={issue.isPending} className={adminButton("primary")}>
            {issue.isPending ? "Creating..." : "Create code"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
