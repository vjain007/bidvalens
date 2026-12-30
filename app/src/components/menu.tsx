import Link from "next/link";

/** The row of screens under the header. The sample and the uploaded tenders use the same one. */
export function Menu({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return (
    <ul className="mx-auto flex max-w-[1400px] flex-wrap gap-x-1 px-4">
      {items.map(({ href, label, active }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={active ? "page" : undefined}
            className={`block whitespace-nowrap border-b-2 px-3 py-2.5 font-semibold ${active ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** An open uploaded tender puts its own menu here, because only that page has loaded the tender. */
export const MENU_PLACE = "upload-menu";
