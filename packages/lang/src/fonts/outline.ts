/**
 * The outline of a glyph as path data with nothing lying over anything.
 *
 * Many fonts draw a letter from strokes that cross: an "A" from two legs and a
 * bar. Filled, nobody sees it. Stroked, trimmed or bent, the crossings show, so
 * they are merged into one outline here, once for each glyph.
 */
/// <reference path="./clipper.d.ts" />
import ClipperLib from "clipper-lib";

/** One command of a font's path, in the font's own units, Y up. */
export interface FontCommand {
  command: string;
  args: number[];
}

/** Units to the font size in what comes out. */
const UNITS = 1000;
/** How far a flattened curve may be from the true one, in those units: a sixteenth of a pixel for a letter 1000 px high. */
const TOLERANCE = 1 / 16;
/** Clipper counts in whole numbers: so many to a unit. */
const GRID = 1024;
/** Merging that takes less than this part of the outline's length away has found no overlap, only rounding. */
const NOTHING = 0.002;

type Point = [number, number];

/** A number with two decimals at most, and never "-0". */
const n = (value: number): string => String(Math.round(value * 100) / 100 + 0);
/** Numbers one after another, with as little between them as path data needs. */
const numbers = (values: number[]): string => values.map((v, i) => (i > 0 && !n(v).startsWith("-") ? ` ${n(v)}` : n(v))).join("");

/** The path as commands with Y down, 1000 units to the font size. */
function scaled(commands: FontCommand[], unitsPerEm: number): FontCommand[] {
  const k = UNITS / unitsPerEm;
  return commands.map(({ command, args }) => ({ command, args: args.map((v, i) => (i % 2 === 0 ? v * k : -v * k)) }));
}

/** The path's outlines as points. A curve is split into so few equal steps that none is farther off than the tolerance. */
function flatten(commands: FontCommand[]): Point[][] {
  const out: Point[][] = [];
  let line: Point[] = [];
  const end = (): void => {
    if (line.length > 2) out.push(line);
    line = [];
  };
  for (const { command, args: a } of commands) {
    const [x, y] = line[line.length - 1] ?? [0, 0];
    if (command === "moveTo") {
      end();
      line.push([a[0]!, a[1]!]);
    } else if (command === "lineTo") {
      line.push([a[0]!, a[1]!]);
    } else if (command === "quadraticCurveTo") {
      const [cx, cy, ex, ey] = a as [number, number, number, number];
      const steps = Math.max(1, Math.ceil(Math.sqrt(Math.hypot(x - 2 * cx + ex, y - 2 * cy + ey) / (4 * TOLERANCE))));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        line.push([u * u * x + 2 * u * t * cx + t * t * ex, u * u * y + 2 * u * t * cy + t * t * ey]);
      }
    } else if (command === "bezierCurveTo") {
      const [ax, ay, bx, by, ex, ey] = a as [number, number, number, number, number, number];
      const bend = Math.max(Math.hypot(x - 2 * ax + bx, y - 2 * ay + by), Math.hypot(ax - 2 * bx + ex, ay - 2 * by + ey));
      const steps = Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / TOLERANCE)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        line.push([
          u * u * u * x + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * ex,
          u * u * u * y + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * ey,
        ]);
      }
    } else end();
  }
  end();
  return out;
}

const around = (lines: Point[][]): number =>
  lines.reduce((sum, line) => sum + line.reduce((part, [x, y], i) => {
    const [px, py] = line[(i + line.length - 1) % line.length]!;
    return part + Math.hypot(x - px, y - py);
  }, 0), 0);

/** What the outlines cover, holes taken off: above zero when they run clockwise on screen, and below when they run the other way. */
const turn = (lines: Point[][]): number =>
  lines.reduce((sum, line) => sum + line.reduce((part, [x, y], i) => {
    const [px, py] = line[(i + line.length - 1) % line.length]!;
    return part + px * y - x * py;
  }, 0), 0);

function merged(lines: Point[][]): Point[][] {
  const clipper = new ClipperLib.Clipper();
  clipper.AddPaths(lines.map((line) => line.map(([x, y]) => ({ X: Math.round(x * GRID), Y: Math.round(y * GRID) }))), ClipperLib.PolyType.ptSubject, true);
  const out: { X: number; Y: number }[][] = [];
  clipper.Execute(ClipperLib.ClipType.ctUnion, out, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
  return out.map((line) => line.map(({ X, Y }): Point => [X / GRID, Y / GRID]));
}

const LETTER: Record<string, string> = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };

/** The path data of a glyph: the font's own curves, or, where its strokes overlap, one line around what they cover. */
export function outlineData(commands: FontCommand[], unitsPerEm: number): string {
  const own = scaled(commands, unitsPerEm);
  const lines = flatten(own);
  if (lines.length === 0) return "";
  const union = merged(lines);
  if (around(union) < (1 - NOTHING) * around(lines)) {
    // Clipper's always run clockwise. Letters are filled together, and where two of them meet that run opposite ways there would be a hole.
    if (turn(lines) < 0) for (const line of union) line.reverse();
    return union.map((line) => `${line.map((p, i) => (i === 0 ? "M" : "L") + numbers(p)).join("")}Z`).join("");
  }
  return own.map(({ command, args }) => (LETTER[command] ?? "") + numbers(args)).join("");
}
