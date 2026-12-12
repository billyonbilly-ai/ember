"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { GridIcon, SlidersIcon, SunIcon } from "@/components/Icons";

const TABS: { href: string; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { href: "/", label: "Today", Icon: SunIcon },
  { href: "/year", label: "Year", Icon: GridIcon },
  { href: "/settings", label: "Settings", Icon: SlidersIcon },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function TabBar() {
  const pathname = usePathname() ?? "/";

  return (
    <nav aria-label="Main" className="tabbar fixed inset-x-0 bottom-0 z-40">
      <ul className="mx-auto flex h-[var(--tabbar-h)] max-w-[480px] items-stretch justify-around px-4">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href} className="flex flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold tracking-wide transition-colors duration-200 ${
                  active ? "text-accent" : "text-muted"
                }`}
                draggable={false}
              >
                <Icon size={24} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
