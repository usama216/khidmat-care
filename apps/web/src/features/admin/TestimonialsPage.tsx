"use client";

import { useId, useState, type FormEvent } from "react";
import { Check, CircleDot, Copy, EyeOff, Plus, Trash2 } from "lucide-react";
import {
  adminButton,
  adminInput,
  Badge,
  Card,
  EmptyState,
  errorMessage,
  ErrorState,
  formatDateTime,
  FormError,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  TableSkeleton,
} from "@/components/admin/ui";
import { clickableRow, OpenButton, useRowOpen } from "@/components/admin/records";
import { lahoreAreas, site } from "@/config/site";
import { en } from "@/content/en";
import { serviceIds } from "@/content/types";
import { cn } from "@/lib/cn";
import { Stars, StarPicker } from "@/features/testimonials/Stars";
import {
  useAddTestimonial,
  useDeleteTestimonial,
  useTestimonials,
  useUpdateTestimonial,
  type Testimonial,
  type TestimonialSource,
  type TestimonialStatus,
} from "@/features/testimonials/api";

const FILTERS: { value: TestimonialStatus | undefined; label: string }[] = [
  { value: "PENDING", label: "Waiting" },
  { value: "PUBLISHED", label: "On website" },
  { value: "HIDDEN", label: "Hidden" },
  { value: undefined, label: "All" },
];

const SOURCES: Record<TestimonialSource, string> = {
  WEBSITE: "Feedback form",
  WHATSAPP: "WhatsApp",
  PHONE: "Phone call",
  IN_PERSON: "In person",
};

const SERVICES = serviceIds.map((id) => en.services.items[id].title);
const FEEDBACK_LINK = `${site.url}/feedback/`;

function StatusBadge({ status }: { status: TestimonialStatus }) {
  if (status === "PUBLISHED")
    return (
      <Badge tone="good" icon={Check}>
        On website
      </Badge>
    );
  if (status === "PENDING")
    return (
      <Badge tone="attention" icon={CircleDot}>
        Waiting
      </Badge>
    );
  return <Badge icon={EyeOff}>Hidden</Badge>;
}

export function TestimonialsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TestimonialStatus | undefined>("PENDING");
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState(false);
  const list = useTestimonials({ page, status });
  const items = list.data?.items ?? [];
  const openRow = useRowOpen();
  const open = items.find((item) => item.id === openId) ?? null;

  const copyLink = () => {
    void navigator.clipboard?.writeText(FEEDBACK_LINK).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <>
      <PageHeader
        title="Testimonials"
        description="What patients say about us. Only feedback you publish, with the patient's permission, shows on the website."
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setAdding(true)} className={adminButton("primary")}>
          <Plus className="size-4" aria-hidden="true" />
          Add feedback
        </button>
        <button type="button" onClick={copyLink} className={adminButton("secondary")}>
          <Copy className="size-4" aria-hidden="true" />
          {copied ? "Link copied" : "Copy feedback form link"}
        </button>
        <p className="text-xs text-stone-500">Send the link to patients on WhatsApp so they can write it themselves.</p>
      </div>

      <Card className="mt-4">
        <div className="border-b border-stone-200 p-4">
          <div role="group" aria-label="Filter by status" className="inline-flex gap-1 rounded-lg bg-stone-100 p-1">
            {FILTERS.map((filter) => (
              <button
                key={filter.label}
                type="button"
                aria-pressed={status === filter.value}
                onClick={() => {
                  setStatus(filter.value);
                  setPage(1);
                }}
                className={cn(
                  "h-7 rounded-md px-3 text-sm font-medium transition",
                  status === filter.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-600 hover:text-stone-900",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
        </div>

        {list.isPending ? (
          <TableSkeleton />
        ) : list.isError ? (
          <ErrorState onRetry={() => void list.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={status === "PENDING" ? "Nothing waiting for approval" : "No testimonials here yet"}
            description="Add feedback a patient sent you, or send them the feedback form link."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-xs font-medium text-stone-500">
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Patient</th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Feedback</th>
                    <th scope="col" className="px-5 py-2.5 text-start font-medium">Status</th>
                    <th scope="col" className="px-5 py-2.5 text-end font-medium">Received</th>
                    <th scope="col" className="w-px px-5 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {items.map((item) => (
                    <tr key={item.id} onClick={openRow(() => setOpenId(item.id))} className={clickableRow}>
                      <td className="px-5 py-3 align-top">
                        <p className="font-medium text-stone-900">{item.name}</p>
                        <p className="text-xs text-stone-500">
                          {[item.area, SOURCES[item.source]].filter(Boolean).join(" · ")}
                        </p>
                      </td>
                      <td className="max-w-md px-5 py-3 align-top">
                        <Stars rating={item.rating} />
                        <p dir="auto" className="mt-1 truncate text-stone-600">
                          {item.quote}
                        </p>
                      </td>
                      <td className="px-5 py-3 align-top">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-5 py-3 text-end align-top text-xs whitespace-nowrap text-stone-500">
                        {formatDateTime(item.created_at)}
                      </td>
                      <td className="px-5 py-3 text-end align-top">
                        <OpenButton onClick={() => setOpenId(item.id)} primary={item.status === "PENDING"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={list.data.page} pageSize={list.data.page_size} total={list.data.total} onPageChange={setPage} />
          </>
        )}
      </Card>

      {adding ? <AddDialog onClose={() => setAdding(false)} /> : null}
      {open ? <EditDialog item={open} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}

type Draft = {
  name: string;
  phone: string;
  area: string;
  service: string;
  rating: number;
  quote: string;
  source: TestimonialSource;
  consent: boolean;
  note: string;
};

function TestimonialFields({ draft, set, withSource }: { draft: Draft; set: (next: Partial<Draft>) => void; withSource: boolean }) {
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField id={`${id}-name`} label="Name to show" hint="First name and initial is best, e.g. Ayesha K.">
          <input id={`${id}-name`} required minLength={2} maxLength={80} value={draft.name} onChange={(e) => set({ name: e.target.value })} className={adminInput} />
        </FormField>
        {withSource ? (
          <FormField id={`${id}-phone`} label="Patient's phone (private)" hint="Never shown on the website.">
            <input id={`${id}-phone`} type="tel" dir="ltr" maxLength={32} value={draft.phone} onChange={(e) => set({ phone: e.target.value })} className={adminInput} />
          </FormField>
        ) : null}
        <FormField id={`${id}-area`} label="Area">
          <input id={`${id}-area`} list={`${id}-areas`} maxLength={80} value={draft.area} onChange={(e) => set({ area: e.target.value })} className={adminInput} />
          <datalist id={`${id}-areas`}>
            {lahoreAreas.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </FormField>
        <FormField id={`${id}-service`} label="Treatment">
          <select id={`${id}-service`} value={draft.service} onChange={(e) => set({ service: e.target.value })} className={adminInput}>
            <option value="">Not given</option>
            {SERVICES.map((service) => (
              <option key={service}>{service}</option>
            ))}
          </select>
        </FormField>
        {withSource ? (
          <FormField id={`${id}-source`} label="Where they said it">
            <select id={`${id}-source`} value={draft.source} onChange={(e) => set({ source: e.target.value as TestimonialSource })} className={adminInput}>
              {(["WHATSAPP", "PHONE", "IN_PERSON"] as const).map((source) => (
                <option key={source} value={source}>
                  {SOURCES[source]}
                </option>
              ))}
            </select>
          </FormField>
        ) : null}
      </div>
      <div>
        <p className="mb-1.5 text-sm font-medium text-stone-700">Rating</p>
        <StarPicker value={draft.rating} onChange={(rating) => set({ rating })} label="Rating" size="size-6" />
      </div>
      <FormField id={`${id}-quote`} label="Their words" hint="Use what the patient actually said. You can fix spelling, but don't add anything.">
        <textarea id={`${id}-quote`} required minLength={10} maxLength={1000} rows={4} dir="auto" value={draft.quote} onChange={(e) => set({ quote: e.target.value })} className={cn(adminInput, "h-auto py-2")} />
      </FormField>
      <FormField id={`${id}-note`} label="Proof (private)" hint="Where the original is, e.g. WhatsApp chat, 1 Dec.">
        <input id={`${id}-note`} maxLength={1000} value={draft.note} onChange={(e) => set({ note: e.target.value })} className={adminInput} />
      </FormField>
      <label className="flex items-start gap-2.5 rounded-lg bg-stone-50 p-3 text-sm text-stone-700 ring-1 ring-stone-200">
        <input type="checkbox" checked={draft.consent} onChange={(e) => set({ consent: e.target.checked })} className="mt-0.5 size-4 accent-brand-700" />
        The patient agreed that we can show this on our website.
      </label>
    </div>
  );
}

const clean = (value: string) => value.trim() || null;

function AddDialog({ onClose }: { onClose: () => void }) {
  const add = useAddTestimonial();
  const [draft, setDraft] = useState<Draft>({ name: "", phone: "", area: "", service: "", rating: 5, quote: "", source: "WHATSAPP", consent: false, note: "" });
  const set = (next: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...next }));

  const submit = (publish: boolean) => (event?: FormEvent) => {
    event?.preventDefault();
    add.mutate(
      {
        name: draft.name.trim(),
        phone: clean(draft.phone),
        area: clean(draft.area),
        service: clean(draft.service),
        rating: draft.rating,
        quote: draft.quote.trim(),
        source: draft.source,
        consent: draft.consent,
        note: clean(draft.note),
        publish,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal title="Add feedback from a patient" onClose={onClose} side>
      <form onSubmit={submit(true)} className="space-y-4">
        <TestimonialFields draft={draft} set={set} withSource />
        <FormError message={add.isError ? errorMessage(add.error) : null} />
        <button type="submit" disabled={add.isPending || !draft.consent} className={adminButton("primary", "w-full")}>
          <Check className="size-4" aria-hidden="true" />
          Add and show on website
        </button>
        {!draft.consent ? <p className="text-center text-xs text-stone-500">Tick the permission box to publish.</p> : null}
        <button type="button" disabled={add.isPending} onClick={() => submit(false)()} className={adminButton("secondary", "w-full")}>
          Save without publishing
        </button>
      </form>
    </Modal>
  );
}

function EditDialog({ item, onClose }: { item: Testimonial; onClose: () => void }) {
  const update = useUpdateTestimonial();
  const remove = useDeleteTestimonial();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    name: item.name,
    phone: item.phone ?? "",
    area: item.area ?? "",
    service: item.service ?? "",
    rating: item.rating,
    quote: item.quote,
    source: item.source,
    consent: item.consent,
    note: item.note ?? "",
  });
  const set = (next: Partial<Draft>) => setDraft((prev) => ({ ...prev, ...next }));
  const save = (status?: TestimonialStatus) =>
    update.mutate(
      {
        id: item.id,
        name: draft.name.trim(),
        area: clean(draft.area),
        service: clean(draft.service),
        rating: draft.rating,
        quote: draft.quote.trim(),
        consent: draft.consent,
        note: clean(draft.note),
        status,
      },
      { onSuccess: onClose },
    );
  const busy = update.isPending || remove.isPending;

  return (
    <Modal title={item.name} onClose={onClose} side>
      <div className="flex items-center justify-between gap-3">
        <StatusBadge status={item.status} />
        <p className="text-xs text-stone-500">
          {SOURCES[item.source]} · {formatDateTime(item.created_at)}
        </p>
      </div>
      {item.phone ? (
        <p className="mt-2 text-xs text-stone-500">
          Phone (private): <span className="tabular-nums">{item.phone}</span>
        </p>
      ) : null}
      {item.added_by_name ? <p className="mt-1 text-xs text-stone-500">Added by {item.added_by_name}</p> : null}

      <div className="mt-5 space-y-3">
        <TestimonialFields draft={draft} set={set} withSource={false} />
        <FormError message={update.isError ? errorMessage(update.error) : remove.isError ? errorMessage(remove.error) : null} />
        {item.status !== "PUBLISHED" ? (
          <button type="button" disabled={busy || !draft.consent} onClick={() => save("PUBLISHED")} className={adminButton("primary", "w-full")}>
            <Check className="size-4" aria-hidden="true" />
            Show on website
          </button>
        ) : null}
        <button type="button" disabled={busy} onClick={() => save()} className={adminButton("secondary", "w-full")}>
          Save changes
        </button>
        {item.status === "PUBLISHED" ? (
          <button type="button" disabled={busy} onClick={() => save("HIDDEN")} className={adminButton("secondary", "w-full")}>
            <EyeOff className="size-4" aria-hidden="true" />
            Hide from website
          </button>
        ) : null}
        {confirmDelete ? (
          <div className="rounded-lg bg-red-50 p-3 ring-1 ring-red-200">
            <p className="text-sm text-red-900">Delete this feedback for good?</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={busy} onClick={() => remove.mutate(item.id, { onSuccess: onClose })} className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-red-700 px-3 text-sm font-medium text-white transition hover:bg-red-800 disabled:opacity-50">
                Delete
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={adminButton("secondary", "flex-1")}>
                Keep
              </button>
            </div>
          </div>
        ) : (
          <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50">
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </button>
        )}
      </div>
    </Modal>
  );
}
