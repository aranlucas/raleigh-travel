"use client";

import { Printer } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { Wordmark } from "./ui";

export type Section = "itinerary" | "raleigh" | "details" | "packing";

type NavItem = Readonly<{ id: Section; href: string; label: string }>;

const items: readonly NavItem[] = [
  { id: "itinerary", href: "/", label: "Day by day" },
  { id: "raleigh", href: "/raleigh", label: "Explore Raleigh" },
  { id: "details", href: "/details", label: "Logistics" },
  { id: "packing", href: "/packing", label: "Packing" },
];

/** Fetch Leaflet once the page has settled, so opening the guide does not wait on it for the map. */
function useMapPreload(enabled: boolean) {
  useEffect(() => {
    if (!enabled) {
      return;
    }

    let timer: number | undefined;

    const preload = () => {
      timer = window.setTimeout(() => {
        // The map imports Leaflet itself and reports a failure there.
        import("leaflet").catch(() => {});
      }, 200);
    };

    if (document.readyState === "complete") {
      preload();
    } else {
      window.addEventListener("load", preload, { once: true });
    }

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", preload);
    };
  }, [enabled]);
}

type SiteHeaderProps = Readonly<{ current: Section }>;

export function SiteHeader({ current }: SiteHeaderProps) {
  useMapPreload(current !== "raleigh");

  return (
    <header className="border-be border-line print:hidden">
      <div className="page-shell flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
        <Wordmark />
        <nav
          className="order-last flex w-full flex-wrap items-center gap-1 lg:order-0 lg:w-auto"
          aria-label="Main navigation"
        >
          <div className="contents">
            <span className="me-1 eyebrow text-2xs text-muted max-lg:hidden" aria-hidden="true">
              Trip
            </span>
            {items.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.id === current ? "page" : undefined}
                className="inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-sm font-medium whitespace-nowrap text-ink-soft no-underline transition-colors hover:bg-sunk hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-white"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <a
            className="link shrink-0 px-3.5 lg:ms-4 lg:px-0"
            href="https://oral-boards.vercel.app/study"
          >
            Oral Boards ↗
          </a>
        </nav>
        <button
          type="button"
          className="btn btn-secondary max-sm:w-10 max-sm:px-0"
          aria-label="Print this page"
          onClick={() => {
            window.print();
          }}
        >
          <Printer size={17} strokeWidth={1.75} aria-hidden="true" />
          <span className="max-sm:hidden">Print</span>
        </button>
      </div>
    </header>
  );
}
