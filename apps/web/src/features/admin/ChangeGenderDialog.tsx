"use client";

import { useId, useState, type FormEvent } from "react";
import { PencilLine, TriangleAlert } from "lucide-react";
import { adminButton, adminInput, errorMessage, FormError, FormField, Modal } from "@/components/admin/ui";
import { type GenderChange, useChangeGender } from "./operationsApi";

type Gender = "MALE" | "FEMALE";
const LABEL: Record<Gender, string> = { MALE: "Male", FEMALE: "Female" };

/**
 * Patients can ask for a female physiotherapist, so the gender decides who walks into their
 * home. A physio can't change it after submitting; staff correct it after checking.
 */
export function ChangeGenderButton({ id, current }: { id: string; current: Gender }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={adminButton("ghost", "h-7 px-2 text-xs")}>
        <PencilLine className="size-3.5" aria-hidden="true" />
        Change gender
      </button>
      {open ? <ChangeGenderDialog id={id} current={current} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function ChangeGenderDialog({ id, current, onClose }: { id: string; current: Gender; onClose: () => void }) {
  const fieldId = useId();
  const change = useChangeGender();
  const next: Gender = current === "FEMALE" ? "MALE" : "FEMALE";
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<GenderChange | null>(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Write how you confirmed it.");
      return;
    }
    setError(undefined);
    change.mutate({ id, gender: next, reason: reason.trim() }, { onSuccess: setDone });
  };

  if (done) {
    return (
      <Modal title="Gender changed" onClose={onClose}>
        <div className="space-y-4">
          <p className="text-sm text-stone-700">
            Now shown as <strong>{LABEL[done.gender]}</strong> everywhere, including search and the &ldquo;female
            physio&rdquo; filter.
          </p>
          {done.mismatched_orders > 0 ? (
            <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {done.mismatched_orders} open {done.mismatched_orders === 1 ? "order asked" : "orders asked"} for a{" "}
              {done.gender === "MALE" ? "female" : "male"} physiotherapist. Check them in Orders and reassign if needed.
            </p>
          ) : null}
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className={adminButton("primary")}>
              Done
            </button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Change gender" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <p className="text-sm text-stone-600">
          From <strong>{LABEL[current]}</strong> to <strong>{LABEL[next]}</strong>. Their application and approval stay as
          they are.
        </p>
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
          Patients who ask for a female physiotherapist rely on this. Change it only after confirming, for example by
          calling them or checking their CNIC.
        </p>
        <FormField
          id={`${fieldId}-reason`}
          label="How did you confirm it?"
          hint="Saved in the record's history, e.g. Called him; picked Female by mistake."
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
        <FormError message={change.isError ? errorMessage(change.error) : null} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={adminButton("secondary")}>
            Cancel
          </button>
          <button type="submit" disabled={change.isPending} className={adminButton("primary")}>
            {change.isPending ? "Saving..." : `Change to ${LABEL[next]}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}
