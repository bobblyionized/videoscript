// The page that draws a project's storyboard (board.html). It needs nobody at the keyboard:
//
//   board.html          draws the sheets and shows them
//   board.html?auto=1   draws them and hands each to the server that serves the page (PUT /api/board/sheet/N): `vs board`
//
// How it is getting on is in the page's title: `vs:running`, then `vs:done`, or `vs:error` and the reason.
import { PANELS_PER_SHEET, Player, composeSheets, loadFonts } from "@videoscript/engine";
import workerUrl from "@videoscript/engine/worker?worker&url";
import { boardPanels, type Timeline } from "@videoscript/lang";

/** What the server says of the project. Only what is needed here. */
interface State {
  timeline: Timeline | null;
}

const MEDIA = "/media/source/";
const FONTS = "/fonts/";
/** The server numbers the sheets with two digits. */
const MAX_SHEETS = 99;

const element = <T extends HTMLElement>(id: string, kind: new () => T): T => {
  const found = document.getElementById(id);
  if (!(found instanceof kind)) throw new Error(`the page has no #${id}`);
  return found;
};

async function json(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

async function handIn(sheet: number, png: Blob): Promise<void> {
  const response = await fetch(`/api/board/sheet/${sheet}`, { method: "PUT", headers: { "Content-Type": "image/png" }, body: png });
  if (response.ok) return;
  const { message } = await json(response);
  throw new Error(`sheet ${sheet} was not taken: ${typeof message === "string" ? message : `status ${response.status}`}`);
}

function show(png: Blob): void {
  const image = document.createElement("img");
  image.src = URL.createObjectURL(png);
  element("sheets", HTMLDivElement).append(image);
}

/** Draws every sheet and gives it to `take`. Returns how many there were. */
async function drawSheets(take: (sheet: number, png: Blob) => Promise<void> | void): Promise<number> {
  const response = await fetch("/api/state");
  if (!response.ok) throw new Error(`the server did not say what the project is (status ${response.status})`);
  const { timeline } = (await response.json()) as State;
  if (!timeline) throw new Error('the file does not compile: "vs check" says why');
  const panels = boardPanels(timeline);
  const sheets = Math.ceil(panels.length / PANELS_PER_SHEET);
  if (sheets > MAX_SHEETS) throw new Error(`the piece has ${panels.length} panels, and a storyboard has room for ${MAX_SHEETS * PANELS_PER_SHEET}`);

  // The sheets are lettered here in the page; the Worker loads its fonts for itself.
  const fonts = loadFonts(FONTS);
  fonts.catch(() => undefined);
  const player = new Player(element("view", HTMLCanvasElement), { mediaBase: MEDIA, fontsBase: FONTS, workerUrl: new URL(workerUrl, import.meta.url) });
  try {
    await player.ready();
    await fonts;
    // Nothing is played, so the music need not be loaded.
    player.setTimeline({ ...timeline, audio: [] });
    // A sheet at a time: the pictures of a long piece do not all fit in memory at once.
    for (let sheet = 1; sheet <= sheets; sheet++) {
      const some = panels.slice((sheet - 1) * PANELS_PER_SHEET, sheet * PANELS_PER_SHEET);
      const bitmaps = await player.renderBoard(some);
      const [composed] = composeSheets(some, bitmaps, timeline);
      for (const bitmap of bitmaps) bitmap.close();
      await take(sheet, await composed!.canvas.convertToBlob({ type: "image/png" }));
    }
  } finally {
    player.dispose();
  }
  return sheets;
}

const status = element("status", HTMLParagraphElement);
document.title = "vs:running";
try {
  const auto = new URLSearchParams(location.search).get("auto") === "1";
  const sheets = await drawSheets(auto ? handIn : (_, png) => show(png));
  status.textContent = sheets === 0 ? "No scenes: nothing to board" : "";
  document.title = "vs:done";
} catch (err) {
  // One line: a title has no others.
  const message = (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").slice(0, 500);
  status.textContent = message;
  document.title = `vs:error ${message}`;
}
