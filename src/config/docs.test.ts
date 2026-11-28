import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { DOCS_NAV } from "./docs";

const projectRoot = process.cwd();

function pagePath(href: string): string {
  const route = href === "/docs" ? "docs" : `docs${href.replace("/docs", "")}`;
  return path.join(projectRoot, "src", "app", "(marketing)", route, "page.tsx");
}

describe("docs navigation", () => {
  const pages = DOCS_NAV.flatMap((group) => group.pages);

  it("points every entry at a page that exists", () => {
    for (const page of pages) {
      expect(existsSync(pagePath(page.href)), page.href).toBe(true);
    }
  });

  it("has unique paths, titles, descriptions and keywords", () => {
    expect(new Set(pages.map((page) => page.href)).size).toBe(pages.length);
    expect(new Set(pages.map((page) => page.title)).size).toBe(pages.length);
    for (const page of pages) {
      expect(page.description.trim(), page.href).not.toBe("");
      expect(page.keywords.length, page.href).toBeGreaterThan(0);
    }
  });

  it("keeps the search section index in sync with the rendered headings", () => {
    for (const page of pages) {
      if (!page.sections) continue;
      const source = readFileSync(pagePath(page.href), "utf8");
      // FAQs render one section per data entry, so their ids are expressions rather than
      // literals. Every other page must contain the literal id.
      const dynamicSections = source.includes("id={group.id}");
      for (const section of page.sections) {
        if (!dynamicSections) {
          expect(source, `${page.href} needs a section element with id ${section.id}`).toContain(
            `id="${section.id}"`,
          );
        }
        expect(source, `${page.href} needs a heading titled ${section.title}`).toContain(
          section.title,
        );
      }
    }
  });
});
