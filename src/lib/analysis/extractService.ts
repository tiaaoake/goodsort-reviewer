import fs from "node:fs/promises";
import * as cheerio from "cheerio";

export type SectionEntry = {
  id: string;
  selector: string;
  heading: string | null;
  tag: string;
};

export type SectionMap = {
  urlRole: "original" | "candidate";
  sections: SectionEntry[];
  headings: string[];
  visibleTextSample: string;
  wordCount: number;
};

function stripScripts(html: string): string {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg").remove();
  return $.html();
}

export function extractVisibleText(html: string): string {
  const $ = cheerio.load(stripScripts(html));
  const text = $("body").text();
  return text.replace(/\s+/g, " ").trim();
}

export function buildSectionMap(html: string, urlRole: "original" | "candidate"): SectionMap {
  const $ = cheerio.load(stripScripts(html));
  const headings: string[] = [];
  $("h1, h2, h3").each((_, el) => {
    const t = $(el).text().trim();
    if (t) headings.push(t);
  });

  const sections: SectionEntry[] = [];
  let idx = 0;
  const candidates = $("main, section, [role='main'], article, header, footer, nav").toArray();
  for (const el of candidates) {
    const $el = $(el);
    const tag = el.tagName.toLowerCase();
    const h = $el.find("h1, h2, h3").first().text().trim() || null;
    const sel = `${tag}:nth-of-type(${idx + 1})`;
    sections.push({
      id: `sec-${urlRole}-${idx}`,
      selector: sel,
      heading: h,
      tag,
    });
    idx++;
    if (sections.length >= 40) break;
  }

  const visibleTextSample = extractVisibleText(html);
  const wordCount = visibleTextSample.split(/\s+/).filter(Boolean).length;

  return { urlRole, sections, headings, visibleTextSample, wordCount };
}

export async function extractFromHtmlFile(
  absoluteHtmlPath: string,
  urlRole: "original" | "candidate"
): Promise<SectionMap> {
  const html = await fs.readFile(absoluteHtmlPath, "utf8");
  return buildSectionMap(html, urlRole);
}
