import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { CSS_COLORS, readColor } from "../../packages/lang/dist/syntax/svg/colors.js";
import { readSvg, type Drawing } from "../../packages/lang/dist/syntax/svg.js";

/**
 * What the reader makes of a drawing, held against what the browser draws of
 * the same file. The browser is the judge: it is what the file was made for.
 */

const FOLDER = fileURLToPath(new URL("../fixtures/drawings/", import.meta.url));
const SCALE = 4;

/** Draws a file as the browser does and as its parts, both enlarged, and counts the pixels that differ by more than a little. */
const compare = (page: Page, svg: string, drawing: Drawing) =>
  page.evaluate(async ({ svg, drawing, scale }) => {
    const [w, h] = [Math.round(drawing.width * scale), Math.round(drawing.height * scale)];
    const canvas = () => {
      const c = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
      return c;
    };
    // The file says how large it is; here it is as large as it is asked to be.
    const sized = new DOMParser().parseFromString(svg, "image/svg+xml");
    const root = sized.documentElement;
    if (root.querySelector("parsererror")) throw new Error(root.textContent ?? "");
    root.setAttribute("width", `${w}`);
    root.setAttribute("height", `${h}`);
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sized)], { type: "image/svg+xml" }));
    await image.decode();
    const theirs = canvas();
    theirs.drawImage(image, 0, 0, w, h);

    const ours = canvas();
    for (const part of drawing.parts) {
      const c = canvas();
      c.scale(w / drawing.width, h / drawing.height);
      const path = new Path2D(part.d);
      if (part.fill) {
        c.fillStyle = part.fill;
        c.fill(path, part.rule);
      }
      if (part.stroke) {
        Object.assign(c, { strokeStyle: part.stroke, lineWidth: part.strokeWidth, lineCap: part.cap, lineJoin: part.join, miterLimit: 10 });
        c.setLineDash(part.dash ?? []);
        c.stroke(path);
      }
      ours.globalAlpha = part.opacity;
      ours.drawImage(c.canvas, 0, 0);
    }
    const [a, b] = [theirs, ours].map((c) => c.getImageData(0, 0, w, h).data) as [Uint8ClampedArray, Uint8ClampedArray];
    let [far, ink] = [0, 0];
    for (let i = 0; i < a.length; i += 4) {
      const off = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(a[i + k]! * (k < 3 ? a[i + 3]! / 255 : 1) - b[i + k]! * (k < 3 ? b[i + 3]! / 255 : 1))));
      if (off > 40) far++;
      if (a[i + 3]! > 0) ink++;
    }
    return { share: far / (w * h), ink: ink / (w * h) };
  }, { svg, drawing, scale: SCALE });

for (const name of readdirSync(FOLDER).filter((f) => f.endsWith(".svg"))) {
  test(`${name} is read as the browser draws it`, async ({ page }) => {
    const svg = readFileSync(`${FOLDER}${name}`, "utf8");
    const drawing = readSvg(svg);
    expect(drawing.problem).toBeNull();
    expect(drawing.left).toEqual([]);
    const { share, ink } = await compare(page, svg, drawing);
    expect(ink).toBeGreaterThan(0.05);
    // Edges are softened a little differently; anything that stands elsewhere is far more than that.
    expect(share).toBeLessThan(0.001);
  });
}

test("knows CSS's colours as the browser does", async ({ page }) => {
  const words = [...CSS_COLORS.keys(), "transparent", "#abc", "#abcd", "#12345678", "rgb(1 2 3 / 40%)", "rgb(10%, 20%, 30%)", "hsl(210 50% 40%)", "hsl(-30, 100%, 50%)", "hsla(400, 20%, 70%, .3)"];
  const theirs = await page.evaluate((words) => {
    const c = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
    return words.map((word) => {
      c.clearRect(0, 0, 1, 1);
      c.fillStyle = "#010203";
      c.fillStyle = word;
      return c.fillStyle;
    });
  }, words);
  // The browser says its colours as #rrggbb, or as rgba(r, g, b, a) when they can be seen through.
  words.forEach((word, i) => {
    const [mine, its] = [readColor(word)!, readColor(theirs[i]!)!];
    mine.forEach((v, k) => expect(Math.abs(v - its[k]!), word).toBeLessThan(k < 3 ? 0.51 : 0.003));
  });
});
