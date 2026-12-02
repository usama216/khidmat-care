"use client";

import { UsersRound } from "lucide-react";
import { AdminProviders } from "@/components/admin/AdminProviders";
import { type Gender, useCatalog, usePhysios } from "@/features/portal/api";
import { formatPkr } from "@/lib/format";
import { PhysioCard } from "./PhysioCard";

// Live figures from the directory, so these pages never quote prices or numbers we made up.

/** Today's lowest and highest session fee among verified physiotherapists. Hidden until it loads. */
export function LiveFeeRange() {
  return (
    <AdminProviders>
      <FeeRange />
    </AdminProviders>
  );
}

function FeeRange() {
  const physios = usePhysios({});
  const fees = (physios.data ?? []).map((physio) => physio.fee_pkr).filter((fee): fee is number => !!fee);
  if (fees.length === 0) return null;
  const low = Math.min(...fees);
  const high = Math.max(...fees);
  return (
    <div className="rounded-[1.75rem] bg-brand-900 p-7 text-white sm:p-9">
      <p className="text-sm font-semibold tracking-wide text-brand-200 uppercase">Fees on Khidmat right now</p>
      <p className="mt-3 text-3xl font-semibold tabular-nums sm:text-4xl">
        {low === high ? formatPkr(low) : `${formatPkr(low)} to ${formatPkr(high)}`}
        <span className="ml-2 text-lg font-normal text-brand-100">per session</span>
      </p>
      <p className="mt-3 text-brand-100">
        Set by {fees.length === 1 ? "the 1 verified physiotherapist" : `${fees.length} verified physiotherapists`} who
        take bookings today. Each one&apos;s exact fee is on their profile.
      </p>
    </div>
  );
}

/** Verified physiotherapists of one gender, with their fees and a link to book. */
export function LivePhysioList({ gender }: { gender: Gender }) {
  return (
    <AdminProviders>
      <PhysioList gender={gender} />
    </AdminProviders>
  );
}

function PhysioList({ gender }: { gender: Gender }) {
  const catalog = useCatalog();
  const physios = usePhysios({ gender });
  const services = new Map((catalog.data?.services ?? []).map((item) => [item.id, item.name]));

  if (physios.isPending) {
    return (
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <li key={key} className="h-64 animate-pulse rounded-3xl bg-stone-100" />
        ))}
      </ul>
    );
  }
  if (physios.isError || physios.data.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-stone-300 p-10 text-center">
        <UsersRound className="mx-auto size-8 text-stone-400" aria-hidden="true" />
        <p className="mt-3 font-semibold text-stone-900">Message us and we&apos;ll find one for you</p>
        <p className="mt-1 text-sm text-stone-600">Tell us your area and the problem on WhatsApp, and we&apos;ll match you.</p>
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
      {physios.data.map((physio) => (
        <PhysioCard key={physio.id} physio={physio} services={services} />
      ))}
    </ul>
  );
}
