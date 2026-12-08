"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { Bell, Bookmark, Menu, Search, X } from "lucide-react";

import { AuthControls } from "@/components/layout/auth-controls";
import { ToolbarSearch } from "@/components/layout/toolbar-search";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";
import { useI18n, type TranslationKey } from "@/lib/i18n";

type NavItem = {
  href: Route;
  labelKey: TranslationKey;
};

const nav: NavItem[] = [
  { href: "/learn", labelKey: "nav_learn" },
  { href: "/simulator", labelKey: "nav_simulate" },
  { href: "/discussions", labelKey: "nav_discuss" },
  { href: "/governance", labelKey: "nav_governance" },
  { href: "/map", labelKey: "nav_map" },
  { href: "/study", labelKey: "nav_study" },
];

function LocaleToggle() {
  const { locale, setLocale } = useI18n();
  return (
    <button
      aria-label="Switch language"
      className="inline-flex h-8 items-center justify-center rounded-full border border-[rgba(28,36,48,0.12)] px-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      onClick={() => setLocale(locale === "en" ? "el" : "en")}
      type="button"
    >
      {locale === "en" ? "🇬🇷 ΕΛ" : "🇬🇧 EN"}
    </button>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-30 border-b border-[rgba(28,36,48,0.08)] bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[88rem] items-center justify-between gap-3 px-4 py-3 md:px-8 xl:gap-6">
        <Link className="flex flex-none items-center gap-2.5" href="/">
          <Image
            alt="Society Lab logo"
            className="h-9 w-9 flex-none xl:h-10 xl:w-10"
            height={44}
            src="/atlas/society-lab-logo.png"
            width={44}
          />
          <div className="min-w-0">
            <span className="block truncate text-[1.5rem] font-semibold leading-none tracking-[-0.04em] text-slate-950 xl:text-[1.9rem]">
              Society Lab
            </span>
            <span className="hidden truncate text-[11px] font-medium leading-tight text-slate-500 xl:block">
              {t("site_tagline")}
            </span>
          </div>
        </Link>

        <div className="hidden min-w-0 flex-1 items-center justify-end gap-4 lg:flex xl:gap-8">
          <nav className="mr-auto flex items-center gap-4 pl-4 xl:gap-8 xl:pl-8">
            {nav.map((item) => (
              <Link
                className={cn(
                  "relative py-2 text-[13px] font-bold tracking-[-0.01em] transition-colors xl:text-[15px]",
                  isActive(item.href)
                    ? "text-[rgb(var(--atlas-primary))] after:absolute after:inset-x-0 after:-bottom-[14px] after:h-0.5 after:rounded-full after:bg-[rgb(var(--atlas-primary))]"
                    : "text-slate-700 hover:text-slate-950",
                )}
                href={item.href}
                key={item.href}
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 xl:gap-3">
            <ToolbarSearch />
            {[Bell, Bookmark].map((Icon, index) => (
              <button
                aria-label={index === 0 ? "Notifications" : "Bookmarks"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-[rgba(28,36,48,0.04)] hover:text-slate-950"
                key={index}
                type="button"
              >
                <Icon className="h-5 w-5" />
              </button>
            ))}
            <LocaleToggle />
            <ThemeToggle compact />
            <AuthControls />
          </div>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <button
            aria-label="Toggle menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(28,36,48,0.12)] bg-white/80 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div className="border-t border-[rgba(28,36,48,0.08)] bg-white/92 px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-950/95 lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col gap-1">
            <div className="mb-3 flex h-11 items-center gap-3 rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 text-slate-500">
              <Search className="h-4 w-4 text-slate-400" />
              <span className="text-sm">Search simulators, topics, models...</span>
            </div>
            {nav.map((item) => (
              <Link
                className={cn(
                  "rounded-2xl px-4 py-3 text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-[rgba(59,130,246,0.12)] text-slate-900 dark:bg-cyan-400/12 dark:text-cyan-100"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
                )}
                href={item.href}
                key={item.href}
              >
                {t(item.labelKey)}
              </Link>
            ))}
            <div className="flex items-center justify-between gap-3 px-1 pt-3">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Bell className="h-4 w-4" />
                <Bookmark className="h-4 w-4" />
              </div>
              <div className="flex items-center gap-2">
                <LocaleToggle />
                <ThemeToggle />
              </div>
            </div>
            <div className="pt-2">
              <AuthControls />
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
