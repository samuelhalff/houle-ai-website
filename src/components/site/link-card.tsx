import Link from "next/link";

type Props = { href: string; label: string; title: string; body: string; more: string; className: string };

/** Card linking to a product or service page (home page grids). */
export default function LinkCard({ href, label, title, body, more, className }: Props) {
  return (
    <div>
      <Link
        href={href}
        prefetch={false}
        className={`group flex h-full flex-col rounded-2xl border ${className} p-6 shadow-sm transition-all duration-300 hover:border-brand/30 hover:shadow-md`}
      >
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-brand-hover dark:text-brand">
          {label}
        </p>
        <h3 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="mt-3 flex-1 text-sm leading-7 text-muted-foreground">
          {body}
        </p>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand transition-[gap] duration-200 group-hover:gap-2.5">
          {more}
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </Link>
    </div>
  );
}
