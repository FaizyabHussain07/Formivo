"use client";

import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";

import { DOCS_NAV, type DocGroup } from "@/config/docs";
import { cn } from "@/lib/utils/cn";

type SearchEntry = {
  href: string;
  page: string;
  group: string;
  label: string;
  section?: string;
  haystack: string;
};

function buildIndex(groups: DocGroup[]): SearchEntry[] {
  return groups.flatMap((group) =>
    group.pages.flatMap((page) => {
      const base = { page: page.title, group: group.title };
      const pageEntry: SearchEntry = {
        ...base,
        href: page.href,
        label: page.title,
        haystack: [page.title, page.description, ...page.keywords].join(" ").toLowerCase(),
      };
      const sectionEntries = (page.sections ?? []).map<SearchEntry>((section) => ({
        ...base,
        href: `${page.href}#${section.id}`,
        label: section.title,
        section: section.title,
        haystack: `${section.title} ${page.title} ${page.keywords.join(" ")}`.toLowerCase(),
      }));
      return [pageEntry, ...sectionEntries];
    }),
  );
}

const SEARCH_INDEX = buildIndex(DOCS_NAV);

function searchEntries(query: string): SearchEntry[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return SEARCH_INDEX.map((entry) => {
    const inLabel = entry.label.toLowerCase();
    const score =
      inLabel === term
        ? 10
        : inLabel.startsWith(term)
          ? 6
          : inLabel.includes(term)
            ? 4
            : entry.haystack.includes(term)
              ? 1
              : 0;
    // A matching section heading is more specific than a page that merely mentions
    // the word in its description or keywords, so sections get a higher multiplier.
    return { entry, score: score * (entry.section ? 1.5 : 2) };
  })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((result) => result.entry);
}

export function DocsSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [collapsedOn, setCollapsedOn] = useState<{ path: string; groups: Record<string, boolean> }>(
    { path: "", groups: {} },
  );
  const listId = useId();
  const searchId = useId();
  const baseId = useId();
  const router = useRouter();

  const results = useMemo(() => searchEntries(query), [query]);
  const searching = query.trim().length > 0;
  const highlighted = Math.min(activeIndex, Math.max(results.length - 1, 0));

  // Collapse state belongs to the path it was set on, so a new page always opens its
  // own group without an effect that would cascade a render.
  const collapsed = collapsedOn.path === pathname ? collapsedOn.groups : {};

  function toggleGroup(title: string) {
    setCollapsedOn((state) => {
      const current = state.path === pathname ? state.groups : {};
      return { path: pathname, groups: { ...current, [title]: !current[title] } };
    });
  }

  function changeQuery(value: string) {
    setQuery(value);
    setActiveIndex(0);
  }

  /** Closes the mobile disclosure after a navigation so it cannot cover the page. */
  function navigate(element: HTMLElement) {
    onNavigate?.();
    element.closest("details")?.removeAttribute("open");
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!searching) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      const target = results[highlighted];
      if (target) {
        event.preventDefault();
        navigate(event.currentTarget);
        router.push(target.href);
        changeQuery("");
      }
    } else if (event.key === "Escape") {
      changeQuery("");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          Search documentation
        </label>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-foreground-muted"
        />
        <input
          id={searchId}
          type="search"
          role="combobox"
          aria-expanded={searching}
          aria-controls={listId}
          aria-activedescendant={
            searching && results.length > 0 ? `${listId}-${highlighted}` : undefined
          }
          aria-autocomplete="list"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search docs"
          className="h-9 w-full rounded-lg border border-border bg-surface pr-3 pl-9 text-sm text-foreground placeholder:text-foreground-muted focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30 focus-visible:outline-none"
        />
      </div>

      {searching ? (
        <div className="flex flex-col gap-2">
          {results.length === 0 ? (
            <p className="text-sm text-foreground-muted">
              No page matches that search. Try a status code, an error message or “endpoint”.
            </p>
          ) : (
            <ul
              id={listId}
              role="listbox"
              aria-label="Documentation search results"
              className="flex flex-col gap-0.5"
            >
              {results.map((entry, index) => (
                <li key={entry.href} role="presentation">
                  <Link
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === highlighted}
                    href={entry.href}
                    onClick={(event) => navigate(event.currentTarget)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "block rounded-md px-2.5 py-2 transition-colors",
                      index === highlighted
                        ? "bg-accent-subtle text-accent"
                        : "text-foreground-secondary hover:bg-surface-muted",
                    )}
                  >
                    <span className="block text-sm font-medium">{entry.label}</span>
                    <span className="block text-[11px] text-foreground-muted">
                      {entry.section ? `${entry.group} / ${entry.page}` : entry.group}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-foreground-muted">
            <kbd className="rounded border border-border px-1 font-mono">↑</kbd>{" "}
            <kbd className="rounded border border-border px-1 font-mono">↓</kbd> to move,{" "}
            <kbd className="rounded border border-border px-1 font-mono">Enter</kbd> to open,{" "}
            <kbd className="rounded border border-border px-1 font-mono">Esc</kbd> to clear.
          </p>
        </div>
      ) : (
        <nav aria-label="Documentation" className="flex flex-col gap-4">
          {DOCS_NAV.map((group) => {
            const open = !collapsed[group.title];
            const hasActive = group.pages.some((page) => page.href === pathname);
            const regionId = `${baseId}-${group.title.replace(/\s+/g, "-").toLowerCase()}`;
            return (
              <div key={group.title} className="flex flex-col gap-1">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={regionId}
                  onClick={() => toggleGroup(group.title)}
                  className="flex items-center justify-between rounded-md px-1 py-1 text-left text-[11px] font-semibold tracking-[0.14em] text-foreground-muted uppercase transition-colors hover:text-foreground"
                >
                  <span className={cn(hasActive && "text-foreground")}>{group.title}</span>
                  <ChevronRight
                    aria-hidden="true"
                    className={cn("size-3.5 transition-transform", open && "rotate-90")}
                  />
                </button>
                <ul id={regionId} hidden={!open} className="flex flex-col gap-0.5">
                  {group.pages.map((page) => {
                    const active = pathname === page.href;
                    return (
                      <li key={page.href}>
                        <Link
                          href={page.href}
                          onClick={(event) => navigate(event.currentTarget)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "block rounded-md px-2.5 py-1.5 text-sm transition-colors",
                            active
                              ? "bg-accent-subtle font-medium text-accent"
                              : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground",
                          )}
                        >
                          {page.title}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      )}
    </div>
  );
}
