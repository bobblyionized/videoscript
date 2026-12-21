/**
 * The export: its button in the top bar, and what it says while it runs and
 * after, at the head of the column on the right. The work is `exportProject`
 * in ../export.ts; here is only what is seen of it.
 */
import type { Player } from "@videoscript/engine";
import { exportProblem, exportProject, type ExportProgress } from "../export.js";
import { el, say } from "./dom.js";
import { icon } from "./icons.js";

/** `blocked`: it was not begun, because it could not have been finished. */
type State = "idle" | "running" | "done" | "failed" | "cancelled" | "blocked";

export interface Exporting {
  button: HTMLButtonElement;
  root: HTMLElement;
  /** Whether there is a piece to export. */
  setAvailable(available: boolean): void;
}

export interface ExportNeeds {
  player(): Player | null;
  /** The piece as it is now; null when there is none. */
  piece(): { width: number; height: number; fps: number } | null;
  /** Why an export cannot begin now, for a reason that is not the browser's; null when it can. */
  obstacle(): string | null;
}

export function createExport(needs: ExportNeeds): Exporting {
  const label = el("span", {}, "Export");
  const button = el("button", { type: "button", class: "export", "data-vs": "export", disabled: true }, icon("export"), label);

  const heading = el("h2");
  const amount = el("span", { class: "tally" });
  const filled = el("i");
  const bar = el("div", { class: "bar", role: "progressbar", "aria-label": "Export", "aria-valuemin": 0, "aria-valuemax": 100 }, filled);
  const file = el("p", { class: "file" });
  const words = el("p");
  const cancel = el("button", { type: "button", class: "small" }, "Cancel");
  const again = el("button", { type: "button", class: "small" }, "Try again");
  const close = el("button", { type: "button", class: "small" }, "Close");
  const root = el("section", { class: "exporting", "data-vs": "export-panel", hidden: true, "aria-label": "Export" },
    el("div", { class: "title", role: "status" }, heading, amount), bar, file, words, el("p", { class: "actions" }, cancel, again, close));

  let state: State = "idle";
  /** The export that is running. What another one still has to say is not said. */
  let running: AbortController | null = null;

  function show(next: State, title: string, text: string): void {
    // The button that was pressed may be gone after this, and the focus with it.
    const focused = root.contains(document.activeElement);
    state = next;
    root.dataset.state = next;
    root.hidden = next === "idle";
    say(heading, title);
    say(words, text);
    words.hidden = text === "";
    if (next !== "done") file.hidden = true;
    bar.hidden = cancel.hidden = next !== "running";
    again.hidden = next !== "failed";
    close.hidden = next === "running";
    if (next !== "running") {
      say(amount, "");
      say(label, "Export");
    }
    button.classList.toggle("live", next === "running");
    if (focused) (root.querySelector<HTMLElement>("button:not([hidden])") ?? button).focus();
  }

  function report({ phase, done, total, reused, fraction }: ExportProgress): void {
    const percent = phase === "starting" ? 0 : Math.min(100, Math.max(0, Math.floor(fraction * 100)));
    bar.setAttribute("aria-valuenow", String(percent));
    filled.style.transform = `scaleX(${percent / 100})`;
    say(amount, `${percent}%`);
    say(label, `Exporting ${percent}%`);
    say(heading, phase === "joining" ? "Joining the parts" : "Exporting");
    const ready = reused > 0 ? ` ${reused} more ${reused === 1 ? "was" : "were"} ready from before.` : "";
    say(words, phase === "starting" ? "Getting ready." : phase === "joining" ? "All of it is drawn. The file is being written." : `${done} of ${total} ${total === 1 ? "part" : "parts"} drawn.${ready}`);
  }

  async function start(): Promise<void> {
    if (running) return;
    const [player, piece] = [needs.player(), needs.piece()];
    if (!player || !piece) return;
    const mine = new AbortController();
    running = mine;
    const obstacle = needs.obstacle();
    const problem = obstacle ?? (await exportProblem(piece).catch((err: unknown) => reason(err)));
    if (running !== mine) return;
    if (problem !== null) {
      running = null;
      show("blocked", obstacle === null ? "This piece cannot be exported here" : "Not now", problem);
      return;
    }
    show("running", "Exporting", "Getting ready.");
    report({ phase: "starting", done: 0, total: 0, reused: 0, fraction: 0 });
    try {
      const made = await exportProject(player, { signal: mine.signal, onProgress: (progress) => running === mine && report(progress) });
      if (running !== mine) return;
      running = null;
      show("done", "Exported", `In the project's folder. ${made.frames} frames, ${Number(made.seconds.toFixed(2))} seconds. ${made.rendered} ${made.rendered === 1 ? "part" : "parts"} drawn${made.reused > 0 ? `, ${made.reused} ready from before` : ""}.`);
      say(file, made.output);
      file.hidden = false;
    } catch (err) {
      if (running !== mine) return;
      running = null;
      if (mine.signal.aborted) show("cancelled", "Export cancelled", "The parts that were already drawn are kept for the next one.");
      else show("failed", "The export failed", reason(err));
    }
  }

  button.addEventListener("click", () => void start());
  again.addEventListener("click", () => void start());
  cancel.addEventListener("click", () => running?.abort());
  close.addEventListener("click", () => show("idle", "", ""));
  show("idle", "", "");

  return {
    button,
    root,
    setAvailable(available) {
      button.disabled = !available && state !== "running";
      button.title = available ? "Export the piece as an MP4" : "There is nothing to export yet";
    },
  };
}

const reason = (err: unknown): string => (err instanceof Error ? err.message : String(err));
