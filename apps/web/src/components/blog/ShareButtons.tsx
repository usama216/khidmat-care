"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { FacebookIcon } from "@/components/ui/SocialIcons";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

const button =
  "inline-flex size-10 items-center justify-center rounded-full bg-white text-stone-700 ring-1 ring-stone-200 transition hover:text-brand-800 hover:ring-brand-300";

/** WhatsApp first: it's how most people in Pakistan pass on an article. */
export function ShareButtons({
  url,
  title,
  labels,
}: {
  url: string;
  title: string;
  labels: { share: string; copyLink: string; copied: string };
}) {
  const [copied, setCopied] = useState(false);
  const text = encodeURIComponent(`${title}\n${url}`);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(labels.copyLink, url);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span className="me-1 text-sm font-medium text-stone-500">{labels.share}</span>
      <a
        href={`https://wa.me/?text=${text}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
        className={button}
      >
        <WhatsAppIcon className="size-[1.15rem] text-[#25D366]" />
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Facebook"
        className={button}
      >
        <FacebookIcon className="size-[1.1rem] text-[#1877F2]" />
      </a>
      <button type="button" onClick={copy} aria-label={copied ? labels.copied : labels.copyLink} className={button}>
        {copied ? <Check className="size-4 text-brand-700" /> : <Link2 className="size-4" />}
      </button>
      <span role="status" className="sr-only">
        {copied ? labels.copied : ""}
      </span>
    </div>
  );
}
