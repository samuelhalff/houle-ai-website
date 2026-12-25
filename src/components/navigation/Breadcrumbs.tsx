"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { shortenAtWord } from "@/src/lib/shortenAtWord";

interface Crumb {
  label: string;
  href: string;
}

interface BreadcrumbsProps {
  /** Label applied to first dynamic segment (e.g. Services, Resources) */
  baseLabel?: string;
  /** Optional label for the root (locale) landing page. Defaults to "Home". */
  rootLabel?: string;
  /** Optional override labels for specific path segments */
  segments?: { segment: string; label?: string }[];
  /** Path segments not shown as a crumb (their URL is not a listed page), e.g. "articles". */
  skipSegments?: string[];
  className?: string;
  /** When true, if first crumb label === rootLabel, the root link is hidden to avoid duplication. */
  hideRootWhenDuplicate?: boolean;
  /** Max characters per crumb label; longer labels are shortened at a word boundary. 0 or undefined disables it. */
  maxLabelChars?: number;
}

// Basic label fallback: capitalize + replace hyphens
function fallbackLabel(part: string) {
  return part
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
}

export default function Breadcrumbs({
  baseLabel = "Home",
  rootLabel = "Home",
  segments,
  skipSegments,
  className,
  hideRootWhenDuplicate = true,
  maxLabelChars = 38,
}: BreadcrumbsProps) {
  const pathname = usePathname();

  const crumbs: Crumb[] = useMemo(() => {
    if (!pathname) return [];
    const parts = pathname.split("/").filter(Boolean); // remove empty
    // Expect locale as first part
    if (parts.length === 0) return [];
    const locale = parts[0];
    const dynamicParts = parts.slice(1); // rest

    const acc: Crumb[] = [];
    let cumulative = `/${locale}`;

    if (dynamicParts.length === 0) {
      // root locale page => no breadcrumbs
      return [];
    }

    dynamicParts.forEach((part, idx) => {
      cumulative += `/${part}`;
      if (skipSegments?.includes(part) && idx < dynamicParts.length - 1) return;
      const override = segments?.find((s) => s.segment === part)?.label;
      acc.push({
        label:
          override ||
          (idx === 0 ? baseLabel || fallbackLabel(part) : fallbackLabel(part)),
        href: cumulative + "/",
      });
    });
    return acc;
  }, [pathname, segments, baseLabel, skipSegments]);

  if (crumbs.length === 0) return null;

  const localeFromFirst = crumbs[0].href.split("/")[1] || "";
  const rootHref = `/${localeFromFirst}/`;
  const showRoot = !hideRootWhenDuplicate || crumbs[0].label !== rootLabel;

  // On small screens only the parent page is shown, as a full readable link:
  // a truncated trail cut words in half and hid where "back" leads.
  const parent =
    crumbs.length >= 2
      ? crumbs[crumbs.length - 2]
      : showRoot
        ? { label: rootLabel, href: rootHref }
        : null;
  const linkClass =
    "rounded-sm underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-primary";

  return (
    <nav aria-label="Breadcrumb" className={className}>
      {parent && (
        <p className="text-sm text-muted-foreground sm:hidden">
          <Link href={parent.href} className={`inline-flex items-baseline gap-1.5 ${linkClass}`}>
            <span aria-hidden="true">←</span>
            <span>{parent.label}</span>
          </Link>
        </p>
      )}
      <ol className="hidden flex-wrap items-center gap-x-1 gap-y-1 text-sm text-muted-foreground sm:flex">
        {showRoot && (
          <li>
            <Link href={rootHref} className={linkClass}>
              {rootLabel}
            </Link>
          </li>
        )}
        {crumbs.map((c, i) => {
          const full = c.label;
          const shown = shortenAtWord(full, maxLabelChars ?? 0);
          return (
            <li key={c.href} className="flex min-w-0 items-center gap-1">
              {(showRoot || i > 0) && (
                <span aria-hidden="true" className="select-none text-muted-foreground">/</span>
              )}
              {i === crumbs.length - 1 ? (
                <span
                  aria-current="page"
                  className="font-medium text-foreground"
                  title={shown !== full ? full : undefined}
                >
                  {shown}
                </span>
              ) : (
                <Link
                  href={c.href}
                  className={linkClass}
                  title={shown !== full ? full : undefined}
                >
                  {shown}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
