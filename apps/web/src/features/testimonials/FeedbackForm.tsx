"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Send } from "lucide-react";
import { lahoreAreas } from "@/config/site";
import { en } from "@/content/en";
import { serviceIds } from "@/content/types";
import { ApiError } from "@/lib/api";
import { buttonClasses } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/form";
import { StarPicker } from "./Stars";
import { sendFeedback } from "./api";

const SERVICES = serviceIds.map((id) => en.services.items[id].title);
const PHONE_PATTERN = /^(03\d{9}|(\+|00)[1-9]\d{7,14})$/;

type Fields = { name: string; phone: string; area: string; service: string; quote: string };
type FieldName = keyof Fields | "rating";
const initial: Fields = { name: "", phone: "", area: "", service: "", quote: "" };

export function FeedbackForm() {
  const id = useId();
  const honeypot = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState(initial);
  const [rating, setRating] = useState(0);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [formError, setFormError] = useState("");

  const set = (key: keyof Fields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === "sending") return;
    const next: typeof errors = {};
    if (fields.name.trim().length < 2) next.name = "Please enter your name.";
    if (!PHONE_PATTERN.test(fields.phone.replace(/[\s()-]/g, ""))) next.phone = "Enter a mobile number like 03001234567.";
    if (rating === 0) next.rating = "Please choose a rating.";
    if (fields.quote.trim().length < 10) next.quote = "Please write a little more (at least 10 letters).";
    setErrors(next);
    if (Object.keys(next).length) return;

    setStatus("sending");
    setFormError("");
    try {
      await sendFeedback({
        name: fields.name.trim(),
        phone: fields.phone.trim(),
        area: fields.area.trim() || null,
        service: fields.service || null,
        rating,
        quote: fields.quote.trim(),
        consent,
        website: honeypot.current?.value ?? "",
      });
      setStatus("sent");
    } catch (error) {
      setStatus("idle");
      const code = error instanceof ApiError ? error.code : "";
      setFormError(
        code === "rate_limited"
          ? "You've sent a few already. Please try again in an hour."
          : "We couldn't send your feedback. Please check your connection and try again.",
      );
    }
  };

  if (status === "sent") {
    return (
      <div role="status" className="flex flex-col items-center py-10 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100">
          <CircleCheck className="size-8" aria-hidden="true" />
        </span>
        <h2 className="mt-6 text-2xl font-semibold text-stone-900">Thank you!</h2>
        <p className="mt-2 max-w-sm text-stone-600">
          Your feedback reached our team. It helps other families, and it helps us do better.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-5">
      <div>
        <p className="mb-2 text-[0.95rem] font-semibold text-stone-800">How was your experience?</p>
        <StarPicker
          value={rating}
          onChange={(value) => {
            setRating(value);
            setErrors((prev) => ({ ...prev, rating: undefined }));
          }}
          label="Your rating"
        />
        {errors.rating ? <p className="mt-1.5 text-sm font-medium text-red-600">{errors.rating}</p> : null}
      </div>

      <Field id={`${id}-quote`} label="Tell us about it" error={errors.quote}>
        <textarea
          id={`${id}-quote`}
          rows={5}
          dir="auto"
          maxLength={1000}
          value={fields.quote}
          onChange={(e) => set("quote", e.target.value)}
          placeholder="How did the physiotherapy help? English or Urdu is fine."
          aria-invalid={Boolean(errors.quote)}
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id={`${id}-name`} label="Your name" error={errors.name}>
          <input
            id={`${id}-name`}
            autoComplete="name"
            maxLength={80}
            value={fields.name}
            onChange={(e) => set("name", e.target.value)}
            aria-invalid={Boolean(errors.name)}
            className={inputClass}
          />
        </Field>
        <Field id={`${id}-phone`} label="Mobile number" error={errors.phone}>
          <input
            id={`${id}-phone`}
            type="tel"
            dir="ltr"
            autoComplete="tel"
            maxLength={32}
            value={fields.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="03001234567"
            aria-invalid={Boolean(errors.phone)}
            className={inputClass}
          />
        </Field>
        <Field id={`${id}-area`} label="Area (optional)">
          <input
            id={`${id}-area`}
            list={`${id}-areas`}
            maxLength={80}
            value={fields.area}
            onChange={(e) => set("area", e.target.value)}
            className={inputClass}
          />
          <datalist id={`${id}-areas`}>
            {lahoreAreas.map((area) => (
              <option key={area} value={area} />
            ))}
          </datalist>
        </Field>
        <Field id={`${id}-service`} label="Treatment (optional)">
          <select
            id={`${id}-service`}
            value={fields.service}
            onChange={(e) => set("service", e.target.value)}
            className={inputClass}
          >
            <option value="">Choose</option>
            {SERVICES.map((service) => (
              <option key={service}>{service}</option>
            ))}
          </select>
        </Field>
      </div>

      <label className="flex items-start gap-3 rounded-2xl bg-sand-50 p-4 text-stone-700 ring-1 ring-stone-200">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 size-4.5 shrink-0 accent-brand-700"
        />
        <span>
          You can show my feedback on the website with my first name and area.{" "}
          <span className="text-stone-500">We never show your phone number.</span>
        </span>
      </label>

      {/* Hidden from people. Bots fill it in. */}
      <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {formError ? (
        <p role="alert" className="flex items-center gap-2 text-sm font-medium text-red-700">
          <CircleAlert className="size-4.5 shrink-0" aria-hidden="true" />
          {formError}
        </p>
      ) : null}

      <button type="submit" disabled={status === "sending"} className={buttonClasses("primary", "lg", "w-full")}>
        {status === "sending" ? (
          <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        ) : (
          <Send className="size-5" aria-hidden="true" />
        )}
        Send feedback
      </button>
    </form>
  );
}
