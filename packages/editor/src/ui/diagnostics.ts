/** The column on the right: what is wrong, with the file, the server or the preview, and where. */
import type { Diagnostic } from "@videoscript/lang";
import type { Link } from "../api.js";
import { counts } from "../state.js";
import { el, say } from "./dom.js";
import { icon } from "./icons.js";

export interface Problems {
  root: HTMLElement;
  update(now: {
    /** The entry's name; empty until the server has said it. */
    file: string;
    link: Link;
    diagnostics: readonly Diagnostic[];
    /** Whether the picture on the page is of an earlier version of the file than the one the diagnostics are of. */
    stale: boolean;
    /** What the preview failed with; null while it works. */
    fault: string | null;
  }): void;
}

/** More than this are not listed: whoever has as many mends the first ones first. */
const MOST = 200;

/** `extra` is what stands over the list: the export, while there is one. */
export function createProblems(extra: HTMLElement): Problems {
  const lost = notice();
  const broken = notice();
  const tally = el("span", { class: "tally" });
  const verdict = el("p", { class: "verdict" });
  const list = el("ol", { class: "list" });
  const more = el("p", { class: "verdict", hidden: true });
  const root = el("aside", { class: "side", "data-vs": "diagnostics", "aria-label": "Problems" },
    extra, lost.root, broken.root, el("section", { class: "problems" }, el("h2", {}, "Problems", tally), verdict, list, more));

  let shown = "";
  return {
    root,
    update({ file, link, diagnostics, stale, fault }) {
      lost.show(link === "lost" ? "Disconnected" : "", `The server has stopped, or cannot be reached. This page keeps trying, and shows the last picture it was sent. To start it again: `, `vs serve ${file || "FILE"}`);
      broken.show(fault === null ? "" : "The preview has a problem", fault ?? "");
      const { errors, words } = counts(diagnostics);
      say(tally, diagnostics.length === 0 ? "" : String(diagnostics.length));
      say(verdict, file === "" ? "" : errors > 0 ? (stale ? `${file} does not compile. The picture is the last version that did.` : `${file} does not compile.`) : words === "" ? `None. ${file} compiles.` : `${file} compiles.`);

      const next = JSON.stringify([file, diagnostics]);
      if (next === shown) return;
      shown = next;
      list.replaceChildren(...diagnostics.slice(0, MOST).map((d) => entry(d, file)));
      list.hidden = diagnostics.length === 0;
      more.hidden = diagnostics.length <= MOST;
      say(more, `and ${diagnostics.length - MOST} more`);
    },
  };
}

function entry(d: Diagnostic, file: string): HTMLElement {
  // Only the names of other files are news.
  const place = `${d.file === file ? "" : `${d.file}:`}${d.line}:${d.col}`;
  return el("li", { "data-vs": "diagnostic", "data-severity": d.severity },
    icon(d.severity, 10),
    el("p", { class: "where" }, el("span", { class: "code" }, d.code), " ", el("span", { class: "place", title: `line ${d.line}, column ${d.col}` }, place)),
    el("p", { class: "message" }, d.message),
    d.suggestion === undefined ? null : el("p", { class: "hint" }, "Did you mean ", el("code", {}, d.suggestion), "?"),
    d.fix === undefined || d.fix.text === d.suggestion || d.fix.text.trim() === "" ? null : el("p", { class: "hint" }, "Can be fixed by writing ", el("code", {}, d.fix.text)));
}

/** A block over the list for what is not about the file: a heading, a sentence, and perhaps a command to type. */
function notice(): { root: HTMLElement; show(title: string, words: string, command?: string): void } {
  const heading = el("h2");
  const sentence = el("span");
  const code = el("code");
  const root = el("section", { class: "notice", hidden: true }, heading, el("p", {}, sentence, code));
  return {
    root,
    show(title, words, command = "") {
      root.hidden = title === "";
      // Hidden, it says nothing: neither to a reader of the page nor to a search in it.
      say(heading, title);
      say(sentence, title === "" ? "" : words);
      say(code, title === "" ? "" : command);
      code.hidden = command === "";
    },
  };
}
