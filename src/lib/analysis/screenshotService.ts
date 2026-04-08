import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { assertHttpUrl } from "@/lib/url";

let browserPromise: Promise<Browser> | null = null;
let chain: Promise<unknown> = Promise.resolve();

function withMutex<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(() => fn());
  chain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true });
  }
  return browserPromise;
}

export type CaptureResult = {
  desktopRelative: string;
  mobileRelative: string;
  htmlRelative: string;
};

const iphone13 = {
  viewport: { width: 390, height: 844 },
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1",
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};

/** Extra ms after scroll/settle (lazy sites, Lovable, images). Override with SCREENSHOT_SETTLE_MS */
function settleMs(): number {
  const raw = process.env.SCREENSHOT_SETTLE_MS;
  if (raw && /^\d+$/.test(raw)) return Math.min(30_000, Math.max(200, parseInt(raw, 10)));
  return 1_200;
}

/**
 * Wait for network to quiet (best-effort — analytics websockets may prevent idle).
 */
async function waitNetworkIdleBestEffort(page: Page, timeoutMs: number): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: timeoutMs }).catch(() => undefined);
}

/**
 * Scroll the full document height in steps so IntersectionObserver / lazy images fire.
 */
async function scrollFullPageToTriggerLazyContent(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    const docHeight = () =>
      Math.max(
        document.body?.scrollHeight ?? 0,
        document.documentElement?.scrollHeight ?? 0,
        document.body?.offsetHeight ?? 0
      );

    const viewport = window.innerHeight || 800;
    const step = Math.max(400, Math.floor(viewport * 0.75));

    let total = docHeight();
    let y = 0;
    let guard = 0;
    while (guard < 120 && y < total + step * 2) {
      window.scrollTo(0, y);
      await sleep(140);
      total = Math.max(total, docHeight());
      y += step;
      guard++;
      if (y > total + viewport * 3) break;
    }
    window.scrollTo(0, 0);
    await sleep(200);
  });
}

async function waitForFonts(page: Page): Promise<void> {
  await page
    .evaluate(() => {
      const fonts = document.fonts;
      return fonts?.ready ?? Promise.resolve();
    })
    .catch(() => undefined);
}

/**
 * Load URL, wait for paint-ready state, scroll to load below-the-fold content, then settle.
 */
async function preparePageForScreenshot(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: "load", timeout: 90_000 });

  // Let initial JS/hydration run before we measure height
  await new Promise((r) => setTimeout(r, 300));

  await waitNetworkIdleBestEffort(page, 25_000);
  await scrollFullPageToTriggerLazyContent(page);
  await waitNetworkIdleBestEffort(page, 12_000);
  await scrollFullPageToTriggerLazyContent(page);
  await waitForFonts(page);
  await new Promise((r) => setTimeout(r, settleMs()));
}

export async function capturePagePair(
  runDir: string,
  label: "original" | "candidate",
  urlRaw: string
): Promise<CaptureResult> {
  const url = assertHttpUrl(urlRaw).href;

  return withMutex(async () => {
    const browser = await getBrowser();

    const desktopContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    });
    const desktopPage = await desktopContext.newPage();
    await preparePageForScreenshot(desktopPage, url);
    const html = await desktopPage.content();
    const desktopPngPath = path.join(runDir, `${label}-desktop.png`);
    await desktopPage.screenshot({
      path: desktopPngPath,
      fullPage: true,
      animations: "disabled",
    });
    await desktopPage.close();
    await desktopContext.close();

    const mobileContext = await browser.newContext({ ...iphone13 });
    const mobilePage = await mobileContext.newPage();
    await preparePageForScreenshot(mobilePage, url);
    const mobilePngPath = path.join(runDir, `${label}-mobile.png`);
    await mobilePage.screenshot({
      path: mobilePngPath,
      fullPage: true,
      animations: "disabled",
    });
    await mobilePage.close();
    await mobileContext.close();

    const htmlPath = path.join(runDir, `${label}.html`);
    await fs.writeFile(htmlPath, html, "utf8");

    const base = path.relative(process.cwd(), runDir);
    return {
      desktopRelative: path.join(base, `${label}-desktop.png`),
      mobileRelative: path.join(base, `${label}-mobile.png`),
      htmlRelative: path.join(base, `${label}.html`),
    };
  });
}
