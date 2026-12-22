/**
 * The browser that draws for the command line: a page of the editor's, opened
 * without a window in a browser of its own.
 *
 * The browser is the one installed on the machine, because it has the GPU and
 * the encoders, and is driven by `playwright-core`. It is never the one the
 * user has open: a new process is started, with a profile made for it in the
 * temp directory, and that process is the one that is closed. No window,
 * profile or cookie of the user's is touched.
 *
 * A page that works by itself says how it is getting on in its title:
 * `vs:running`, then `vs:done`, or `vs:error` and the reason. `pageDone` waits
 * for that.
 */
import { createRequire } from "node:module";
import type { Browser, BrowserType, Page } from "playwright-core";
import { setupCommand } from "./folders.js";
import { VsError, type Toolchain } from "./toolchain.js";

/** The browsers that can be asked for, by the name Playwright knows them under. */
export const BROWSERS = ["msedge", "chrome"] as const;
export type BrowserName = (typeof BROWSERS)[number];

const TITLES: Readonly<Record<BrowserName, string>> = { msedge: "Microsoft Edge", chrome: "Google Chrome" };

export interface OpenOptions {
  /** Show the window. Off, the page is drawn on the same GPU and nobody sees it (Gate B in docs/perf.md). */
  headed?: boolean;
  /** Microsoft Edge unless this says otherwise. */
  browser?: BrowserName;
  /** More arguments for the browser's command line. */
  extraArgs?: string[];
  /**
   * Aborting it while the browser starts closes the browser again, and the
   * call rejects with the signal's reason. Whoever gives one sees to Ctrl+C as
   * well: without it Playwright does, by closing the browser and ending the
   * whole process on the spot, with nothing cleared away.
   */
  signal?: AbortSignal;
}

export interface OpenedPage {
  page: Page;
  /** Closes the browser the page is in: that process and its own children, and nothing else. Safe to call twice. */
  close(): Promise<void>;
}

/** What every page that draws needs: the GPU, whatever list the driver is on, and full speed though nobody is looking. */
const ARGS: readonly string[] = [
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--disable-backgrounding-occluded-windows",
];

/** How long the browser may take to start, and the page to answer. A machine that is busy with other work can need long. */
const START_MS = 60_000;

/** The first line of an error's words, without what Playwright puts around them (the call's name, colours, a log). */
export function reason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  const lines = text.replace(/\u001b\[[0-9;]*m/g, "").split("\n").map((line) => line.trim());
  return (lines.find((line) => line !== "") ?? "no reason was given").replace(/^[A-Za-z]+\.[A-Za-z]+: /, "");
}

/**
 * Playwright's Chromium driver from the first of `places` that has it. A place
 * is the folder of a `playwright-core` module, or a module's name.
 *
 * @throws VsError `X001` when none has.
 */
export function loadDriver(places: readonly string[], dataDir: string): BrowserType {
  const require = createRequire(import.meta.url);
  for (const place of places) {
    try {
      const { chromium } = require(place) as { chromium?: BrowserType };
      if (chromium) return chromium;
    } catch {
      // Not there, or not whole: the next place may do.
    }
  }
  throw new VsError("X001", `toolchain missing: run setup (${setupCommand(dataDir)}): playwright-core, which drives the browser, is not installed`);
}

/**
 * Opens `url` in a browser of its own and resolves when the page has answered.
 * The caller closes it.
 *
 * @throws VsError `X202` when the browser is not installed, `X203` when it is
 *   and cannot be used (it does not start, the page does not answer), `X001`
 *   when there is no driver. The browser is closed again by then.
 */
export async function openPage(tc: Toolchain, url: string, opts: OpenOptions = {}): Promise<OpenedPage> {
  const name = opts.browser ?? "msedge";
  opts.signal?.throwIfAborted();
  // The one setup installed, else the one this program was developed with.
  const driver = loadDriver([...(tc.playwright === null ? [] : [tc.playwright]), "playwright-core"], tc.dataDir);

  let browser: Browser;
  try {
    // Without a user data directory of ours to name, Playwright makes a new one for the run and deletes it after.
    const interrupts = opts.signal === undefined ? {} : { handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false };
    // Left to itself, Playwright starts the browser without its sandbox, and what is opened here can be anybody's project.
    browser = await driver.launch({ channel: name, headless: opts.headed !== true, chromiumSandbox: true, args: [...ARGS, ...(opts.extraArgs ?? [])], timeout: START_MS, ...interrupts });
  } catch (error) {
    opts.signal?.throwIfAborted();
    const why = reason(error);
    if (/is not found|is not supported on|executable doesn't exist|ENOENT/i.test(why)) {
      const other = BROWSERS.find((b) => b !== name)!;
      throw new VsError("X202", `browser not found: ${TITLES[name]} is not installed on this machine; if ${TITLES[other]} is, use it with --browser ${other}`);
    }
    throw new VsError("X203", `${TITLES[name]} could not be started: ${why}`);
  }

  let closing: Promise<void> | null = null;
  // One that is gone already cannot be closed, and need not be.
  const close = (): Promise<void> => (closing ??= browser.close().catch(() => undefined));
  try {
    opts.signal?.throwIfAborted();
    const page = await browser.newPage();
    // Not until it has loaded: what a page does by itself, its title tells.
    const response = await page.goto(url, { waitUntil: "commit", timeout: START_MS });
    if (response !== null && !response.ok()) throw new Error(`the page answered with status ${response.status()}`);
    opts.signal?.throwIfAborted();
    return { page, close };
  } catch (error) {
    await close();
    opts.signal?.throwIfAborted();
    throw new VsError("X203", `${TITLES[name]} could not open the page that draws: ${reason(error)}`);
  }
}

/** How long a time is, in words. */
export const inSeconds = (ms: number): string => `${Math.round(ms / 100) / 10} seconds`;

/**
 * Waits until a page that works by itself is done, for `timeoutMs` at the most
 * (0: for as long as it takes). `work` is what it is doing, as the errors name
 * it ("the storyboard could not be drawn").
 *
 * @throws VsError `X204` when the page says it has failed, with its reason, or
 *   when it has not said anything after `timeoutMs`; `X203` when the browser
 *   went away before it was done.
 */
export async function pageDone(page: Page, work: string, timeoutMs: number): Promise<void> {
  let gone!: () => void;
  const lost = new Promise<"lost">((resolve) => {
    gone = () => resolve("lost");
  });
  page.once("crash", gone);
  page.once("close", gone);
  try {
    const said = page
      .waitForFunction(() => (/^vs:(done|error)/.test(document.title) ? document.title : false), undefined, { timeout: timeoutMs, polling: 100 })
      .then((title) => title.jsonValue() as Promise<string>);
    // When the browser goes first, this fails after the race is over.
    said.catch(() => undefined);
    const title = await Promise.race([said, lost]).catch((error: unknown) => {
      if ((error as Error | null)?.name === "TimeoutError") throw new VsError("X204", `${work}: the page that draws it was not done after ${inSeconds(timeoutMs)}`);
      return "lost" as const;
    });
    if (title === "lost") throw new VsError("X203", `${work}: the browser stopped before it was done`);
    if (title !== "vs:done") throw new VsError("X204", `${work}: ${title.replace(/^vs:error\s*/, "") || "the page gave no reason"}`);
  } finally {
    page.off("crash", gone);
    page.off("close", gone);
  }
}
