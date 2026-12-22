/** How wide the browser draws a line in a font, given as a CSS shorthand: in a page and in a Worker alike. */
export function widthOf(line: string, font: string): number {
  const ctx = new OffscreenCanvas(1, 1).getContext("2d")!;
  ctx.font = font;
  ctx.fontKerning = "normal";
  ctx.textRendering = "geometricPrecision";
  return ctx.measureText(line).width;
}
