/**
 * What comes and goes between two frames, for the line under a panel: of an
 * arrow nobody could say that a word is typed, or that its letters fly in from
 * all sides, and a pencil drawing has no place for it either.
 */
import type { Layer } from "../timeline/ir.js";
import { isPanel } from "../timeline/picture.js";
import { nameOfLayer } from "./moves.js";
import type { Stage } from "./stage.js";

/** What something without a name is called. */
const kindOf = (layer: Layer): string => (layer.kind === "group" ? (isPanel(layer) ? "panel" : "group") : layer.shape?.kind ?? layer.kind);

/**
 * The ready-made moves that begin from `from` on and before `to`, each with what it is about: `Loop: in scatter by letter`.
 * Copies of one line are said once, and what is said of one thing stands together.
 */
export function changesBetween(stage: Stage, from: number, to: number): string[] {
  const { tl } = stage;
  const said = new Map<string, Set<string>>();
  const found = tl.layers.flatMap((layer) => (Object.hasOwn(tl.statements, layer.id) ? (tl.statements[layer.id]!.moves ?? []).map((move) => ({ layer, move })) : []))
    .filter(({ layer, move }) => move.start >= from && move.start < to && !stage.isMask(layer));
  found.sort((a, b) => a.move.start - b.move.start);
  for (const { layer, move } of found) {
    const name = nameOfLayer(tl, layer) ?? kindOf(layer);
    said.set(name, (said.get(name) ?? new Set()).add(move.line));
  }
  return [...said].map(([name, lines]) => `${name}: ${[...lines].join(", ")}`);
}
