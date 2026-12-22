/**
 * The icons, drawn for this page on a grid of 16. Lines are 1.4 wide with
 * square ends and sharp corners, like the edges of a frame; what is pressed to
 * make something happen to the picture is solid. They take the colour of the
 * text beside them.
 */
import { svg } from "./dom.js";

/** `line` is stroked and `solid` is filled: both are path data. */
interface Drawing {
  line?: string;
  solid?: string;
}

const CIRCLE = "M8 4.4a3.6 3.6 0 1 0 0 7.2a3.6 3.6 0 1 0 0-7.2z";

const DRAWINGS = {
  play: { solid: "M4 2.4v11.2L13.4 8z" },
  pause: { solid: "M3.8 3h3v10h-3zM9.2 3h3v10h-3z" },
  // A frame's edge, and the way over it.
  "step-back": { solid: "M3 3.4h1.8v9.2H3zM13 3.4v9.2L6 8z" },
  "step-forward": { solid: "M11.2 3.4H13v9.2h-1.8zM3 3.4v9.2L10 8z" },
  // Down into the tray: a file on this machine.
  export: { line: "M8 1.8v7.4M2.2 9.6v4.2h11.6V9.6", solid: "M4.4 7h7.2L8 11z" },
  dot: { solid: CIRCLE },
  // Two panels with their captions.
  board: { line: "M1.9 2.7h4.9v6.8H1.9zM9.2 2.7h4.9v6.8H9.2zM1.2 12.8h5.2M8.5 12.8h3.4" },
  // Three layers, one after the other, and the playhead through them.
  timeline: { solid: "M1 3h6.4v2.4H1zM4.4 6.9H9v2.4H4.4zM11.6 6.9H15v2.4h-3.4zM6.6 10.8H9v2.4H6.6zM11.6 10.8h2v2.4h-2z", line: "M10.3 1v14" },
  // The corners of a viewfinder, and where it goes.
  camera: { line: "M1.7 5.4V2.7h3M11.3 2.7h3v2.7M14.3 10.6v2.7h-3M4.7 13.3h-3v-2.7M3.8 8h5", solid: "M8.4 5.2L12.6 8l-4.2 2.8z" },
  // A picture that comes over another.
  transition: { line: "M10.6 5.2V2.7H1.7v7.6h2.6", solid: "M5.8 6.7h8.5v6.6H5.8z" },

  // What a row is.
  shape: { line: "M8 2.4a5.6 5.6 0 1 0 0 11.2a5.6 5.6 0 1 0 0-11.2z" },
  text: { line: "M3 5.4V3h10v2.4M8 3v10.4M5.8 13.4h4.4" },
  image: { line: "M1.8 3h12.4v10H1.8zM2 11.6l3.6-4.2 3 3.2 2-1.8 3.4 3" },
  group: { line: "M5.6 2.6H2.4v10.8h3.2M10.4 2.6h3.2v10.8h-3.2", solid: "M6.6 6.6h2.8v2.8H6.6z" },
  backdrop: { line: "M2 2.6h12v10.8H2zM2.4 9.4l6.6-6.6M6 13l7.6-7.6" },

  // How bad a problem is, by shape as well as by colour.
  error: { solid: "M8 1.6L14.4 8 8 14.4 1.6 8z" },
  warning: { solid: "M8 2.2l6.6 11.4H1.4z" },
  info: { solid: "M4.4 4.4h7.2v7.2H4.4z" },
} satisfies Record<string, Drawing>;

export type IconName = keyof typeof DRAWINGS;

/** An icon, for the eyes only: whatever carries it says in words what it is. */
export function icon(name: IconName, size = 16): SVGSVGElement {
  const { line, solid }: Drawing = DRAWINGS[name];
  return svg("svg", { class: "icon", viewBox: "0 0 16 16", width: size, height: size, "aria-hidden": "true", focusable: "false", "data-icon": name },
    solid ? svg("path", { d: solid, fill: "currentColor" }) : null,
    line ? svg("path", { d: line, fill: "none", stroke: "currentColor", "stroke-width": 1.4, "stroke-linecap": "butt", "stroke-linejoin": "miter" }) : null);
}

/** The playhead's grip: a tab that points down at its line. */
export const grip = (): SVGSVGElement =>
  svg("svg", { class: "grip", viewBox: "0 0 13 15", width: 13, height: 15, "aria-hidden": "true", focusable: "false" }, svg("path", { d: "M1 1h11v8l-5.5 5L1 9z", fill: "currentColor" }));
