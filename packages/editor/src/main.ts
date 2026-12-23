/**
 * The editor's page (index.html): the piece as it is on the disk, live. The
 * file is written elsewhere; here it is looked at. This module holds what the
 * page knows and passes it on; each part of the page is a module in ui/.
 *
 *   the server  ->  api.ts  ->  state.ts  ->  the player, the timeline, the board, the problems
 */
import "./styles.css";
import { Player } from "@videoscript/engine";
import workerUrl from "@videoscript/engine/worker?worker&url";
import { hasMotion, sceneAt } from "@videoscript/lang";
import { FONTS, MEDIA, connect, type Link, type StatePayload } from "./api.js";
import { counts, hasPicture, takeSegments, takeState, type Project } from "./state.js";
import { createBoard } from "./ui/board.js";
import { createProblems } from "./ui/diagnostics.js";
import { el } from "./ui/dom.js";
import { createExport } from "./ui/export-panel.js";
import { createShell, type View } from "./ui/shell.js";
import { createTimeline } from "./ui/timeline.js";
import { createTransport } from "./ui/transport.js";

let project: Project | null = null;
let link: Link = "connecting";
/** The view the user has asked for. Until then the piece decides: the storyboard while nothing in it moves. */
let chosen: View | null = null;
/** What the preview failed with since it was last given a piece. */
let fault: string | null = null;
/** Why the preview will never show anything: it could not start. */
let dead: string | null = null;
/** Whether the piece was playing when the playhead was taken hold of. */
let heldPlaying = false;

// ---------------------------------------------------------------------------
// The parts
// ---------------------------------------------------------------------------

const canvas = el("canvas", { class: "picture", "data-vs": "player", role: "img", "aria-label": "Preview" });
const player = startPlayer();

const transport = createTransport({ toggle, step });
const timeline = createTimeline({
  hold() {
    heldPlaying = player?.playing ?? false;
    player?.pause();
  },
  release() {
    if (heldPlaying) player?.play();
    heldPlaying = false;
  },
  seek,
});
const board = createBoard({
  draw: (panels) => (player ? player.renderBoard(panels) : Promise.reject(new Error(dead ?? "the preview did not start"))),
  open(panel, byKeyboard) {
    choose("timeline");
    seek(panel.frame);
    // The panel is gone from under the keyboard. The playhead is where it goes on.
    if (byKeyboard) timeline.playhead.focus();
  },
});
const exporting = createExport({
  player: () => player,
  piece: () => (hasPicture(project) ? project.timeline : null),
  obstacle: () => (link === "live" ? null : "The server that puts an export together cannot be reached. Start it again, and then export."),
});
const problems = createProblems(exporting.root);
const shell = createShell({ canvas, transport: transport.root, timeline: timeline.root, board: board.root, side: problems.root, exportButton: exporting.button }, { view: choose });
document.body.append(shell.root);

function startPlayer(): Player | null {
  try {
    const made = new Player(canvas, { mediaBase: MEDIA, fontsBase: FONTS, workerUrl: new URL(workerUrl, import.meta.url) });
    made.ready().catch((err: unknown) => {
      dead = words(err);
      show();
    });
    made.on("frame", showFrame);
    made.on("state", showFrame);
    made.on("error", (data) => {
      fault = (data as { message: string }).message;
      show();
    });
    return made;
  } catch (err) {
    dead = words(err);
    return null;
  }
}

function words(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// ---------------------------------------------------------------------------
// What the server says
// ---------------------------------------------------------------------------

function take(state: StatePayload, first: boolean): void {
  const held = project;
  const { project: next, picture, changed } = takeState(held, state, first);
  project = next;
  if (held !== null && held.file !== next.file) {
    // Another piece altogether is served here now.
    chosen = null;
    player?.pause();
    player?.seek(0);
  }
  if (picture) {
    fault = null;
    if (next.timeline) {
      canvas.style.setProperty("--shape", String(next.timeline.width / next.timeline.height));
      player?.setTimeline(next.timeline);
      timeline.setTimeline(next.timeline, next.file);
    }
    // After the player has it: the panels are drawn from the player's.
    board.setTimeline(next.timeline);
    if (held !== null) shell.ping();
  }
  timeline.setSegments(next.segments, picture ? changed : undefined);
  show();
  showFrame();
}

connect(take, {
  onLink(now) {
    if (link === now) return;
    link = now;
    show();
  },
  onSegments(message) {
    const next = takeSegments(project, message);
    if (next === null) return;
    project = next;
    timeline.setSegments(next.segments, message.dirtyRanges);
  },
  onExport({ hash }) {
    // A part of an export was stored, by this page or another: its place on the timeline turns green at once.
    if (!project || hash === undefined || !project.segments.some((segment) => segment.hash === hash && !segment.cached)) return;
    project.segments = project.segments.map((segment) => (segment.hash === hash ? { ...segment, cached: true } : segment));
    timeline.setSegments(project.segments);
  },
});

// ---------------------------------------------------------------------------
// What is shown
// ---------------------------------------------------------------------------

/** The view that is on; null while there is nothing to view. */
function shown(): View | null {
  return hasPicture(project) ? view() : null;
}
const view = (): View => chosen ?? (project?.timeline && hasMotion(project.timeline) ? "timeline" : "board");

function show(): void {
  const on = shown();
  if (on !== "timeline") {
    player?.pause();
    // Nor does it go on when a playhead that is still held is let go of: there is no picture to see it in.
    heldPlaying = false;
  }
  shell.update({ project, link, view: view(), shown: on });
  board.show(on === "board");
  exporting.setAvailable(hasPicture(project) && player !== null);
  const diagnostics = project?.diagnostics ?? [];
  problems.update({ file: project?.file ?? "", link, diagnostics, stale: counts(diagnostics).errors > 0 && hasPicture(project), fault: dead ?? fault });
}

/** The playhead's frame, on everything that says where it is. */
function showFrame(): void {
  const tl = project?.timeline;
  if (!tl) return;
  const frame = player?.frame ?? 0;
  const playing = player?.playing ?? false;
  transport.setPlaying(playing);
  transport.setFrame(frame, tl.duration, tl.fps, sceneAt(tl, frame));
  timeline.setFrame(frame, !playing);
}

function choose(next: View): void {
  chosen = next;
  show();
}

// ---------------------------------------------------------------------------
// The playhead, by hand and by key
// ---------------------------------------------------------------------------

function seek(frame: number): void {
  player?.seek(frame);
  // At once, and not when the frame is drawn: the hand must not outrun the playhead.
  showFrame();
}

function step(frames: number): void {
  player?.pause();
  seek((player?.frame ?? 0) + frames);
}

function toggle(): void {
  if (player?.playing) player.pause();
  else player?.play();
}

const KEYS: Readonly<Record<string, () => void>> = {
  " ": toggle,
  ArrowLeft: () => step(-1),
  ArrowRight: () => step(1),
  Home: () => seek(0),
  End: () => seek((project?.timeline?.duration ?? 1) - 1),
};

document.addEventListener("keydown", (event) => {
  // With one of these held, a key is the browser's or the system's.
  if (event.ctrlKey || event.altKey || event.metaKey || event.defaultPrevented) return;
  const letter = letterOf(event);
  if (letter === "b" || letter === "t") {
    if (!event.repeat) choose(letter === "b" ? "board" : "timeline");
    return;
  }
  // The rest is about the playhead. Where there is none to be seen, the keys do what they do on any page.
  const action = shown() === "timeline" ? KEYS[event.key] : undefined;
  if (!action) return;
  // A button that has the focus is pressed by the space key, by the browser.
  if (event.key === " " && event.target instanceof Element && event.target.closest("button")) return;
  // Else the space key and Home and End would scroll the rows.
  event.preventDefault();
  if (event.key === " " && event.repeat) return;
  action();
});

/** The letter of a key, whether or not Caps Lock is on; on a keyboard of another script, the letter at that place on a Latin one. */
function letterOf(event: KeyboardEvent): string {
  if (/^[a-z]$/i.test(event.key)) return event.key.toLowerCase();
  return event.key.length === 1 && /\p{L}/u.test(event.key) && event.code.startsWith("Key") ? event.code.slice(3).toLowerCase() : "";
}

// A button that is clicked does not take the focus: the space key stays the player's, and is not that button's from then on.
document.addEventListener("mousedown", (event) => {
  if (!(event.target instanceof Element) || !event.target.closest("button")) return;
  event.preventDefault();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
});

show();
