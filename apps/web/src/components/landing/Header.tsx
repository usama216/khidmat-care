"use client";

import { useEffect, useState } from "react";
import { LogIn, Menu, X } from "lucide-react";
import type { Dictionary } from "@/content/types";
import { cn } from "@/lib/cn";
import { findPhysioPath, linkPath, localePath } from "@/lib/routes";
import { whatsappUrl } from "@/lib/whatsapp";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "@/components/ui/Logo";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";

/**
 * `path` is the current page without the language prefix. `altHref` is the same page in the other
 * language, or that language's home page when this page has no translation.
 */
const DESKTOP_HIDDEN = new Set(["/about/", "/contact/"]);
// The portal is in English only, so sign-in has no Urdu address.
const SIGN_IN_PATH = "/login/";

export function Header({ t, path, altHref }: { t: Dictionary; path: string; altHref: string }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const links = [
    { href: findPhysioPath, label: t.nav.find },
    ...t.nav.links,
    { href: "/for-physiotherapists/", label: t.nav.physios },
  ];
  // The desktop bar keeps the links people use most, so it fits beside the sign-in and booking
  // buttons. About and Contact stay in the mobile menu and the footer.
  const desktopLinks = links.filter((link) => !DESKTOP_HIDDEN.has(link.href));

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const isActive = (href: string) => path === href || path.startsWith(href);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || open
          ? "border-stone-200/80 bg-sand-50/95 shadow-[0_8px_30px_-20px_rgba(0,0,0,0.25)] backdrop-blur-xl"
          : "border-transparent",
      )}
    >
      <div className="shell flex h-[4.25rem] items-center justify-between gap-4">
        <Logo href={localePath(t.locale, "/")} />

        <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
          {desktopLinks.map((link) => (
            <a
              key={link.href}
              href={linkPath(t.locale, link.href)}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-2.5 py-1.5 text-[0.84rem] font-medium whitespace-nowrap transition 2xl:px-3 2xl:text-[0.88rem]",
                isActive(link.href)
                  ? "bg-brand-50 text-brand-800"
                  : "text-stone-600 hover:bg-stone-900/5 hover:text-stone-900",
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={altHref}
            hrefLang={t.nav.switchLang}
            lang={t.nav.switchLang}
            className={cn(
              "inline-flex h-10 items-center rounded-full px-3.5 text-[0.84rem] font-semibold text-stone-700 ring-1 ring-stone-300/80 transition hover:bg-white hover:ring-stone-400",
              t.nav.switchLang === "ur" ? "font-urdu text-[0.92rem]" : "font-sans",
            )}
          >
            {t.nav.switchLabel}
          </a>
          <a
            href={SIGN_IN_PATH}
            className={buttonClasses("secondary", "sm", "max-md:hidden")}
          >
            <LogIn className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            {t.nav.signIn}
          </a>
          <span className="hidden sm:block">
            <a
              href={whatsappUrl(t.hero.whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses("primary", "sm")}
            >
              <WhatsAppIcon className="size-[1.1rem]" />
              {t.nav.cta}
            </a>
          </span>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
            className="grid size-10 place-items-center rounded-full text-stone-800 ring-1 ring-stone-300/80 transition hover:bg-white xl:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <div
        id="mobile-nav"
        hidden={!open}
        className="h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-stone-200/80 bg-sand-50 xl:hidden"
      >
        <nav aria-label="Mobile" className="shell flex flex-col gap-1 py-6">
          {[{ href: "/", label: t.nav.home }, ...links].map((link) => (
            <a
              key={link.href}
              href={linkPath(t.locale, link.href)}
              onClick={close}
              aria-current={path === link.href || (link.href !== "/" && isActive(link.href)) ? "page" : undefined}
              className="rounded-2xl px-4 py-3 text-lg font-semibold text-stone-800 transition hover:bg-white aria-[current=page]:bg-white aria-[current=page]:text-brand-800"
            >
              {link.label}
            </a>
          ))}
          <a href={SIGN_IN_PATH} onClick={close} className={buttonClasses("secondary", "lg", "mt-6 w-full")}>
            <LogIn className="size-5 rtl:-scale-x-100" aria-hidden="true" />
            {t.nav.signIn}
          </a>
          <a
            href={whatsappUrl(t.hero.whatsappMessage)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={close}
            className={buttonClasses("primary", "lg", "mt-3 w-full")}
          >
            <WhatsAppIcon className="size-5" />
            {t.nav.cta}
          </a>
        </nav>
      </div>
    </header>
  );
}
