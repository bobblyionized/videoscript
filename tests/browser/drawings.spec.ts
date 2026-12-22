import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { CSS_COLORS, readColor } from "../../packages/lang/dist/syntax/svg/colors.js";
import { readSvg, type Drawing } from "../../packages/lang/dist/syntax/svg.js";
import { compile } from "@videoscript/lang";
import { count, differing, fonts, openHarness, renderPicture } from "./helpers.js";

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
        Object.assign(c, { strokeStyle: part.stroke, lineWidth: part.strokeWidth, lineCap: part.cap, lineJoin: part.join, miterLimit: 4 });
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

const FRAME = { w: 480, h: 400 };

/** How many times as large the browser draws a file whose edges are to be exact. */
const FINE = 4;

/**
 * What the browser makes of a file in a white frame. It draws it larger, and every pixel is the mean of what is then in
 * it: at its own size the edges of a thick line are up to a third of a pixel off, even those that lie on whole ones.
 */
const drawnByBrowser = (page: Page, svg: string, box: { left: number; top: number; w: number; h: number }): Promise<number[]> =>
  page.evaluate(async ({ svg, box: { left, top, w, h }, frame, fine }) => {
    const sized = new DOMParser().parseFromString(svg, "image/svg+xml");
    sized.documentElement.setAttribute("width", `${w * fine}`);
    sized.documentElement.setAttribute("height", `${h * fine}`);
    const image = new Image();
    image.src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(sized)], { type: "image/svg+xml" }));
    await image.decode();
    const c = new OffscreenCanvas(frame.w * fine, frame.h * fine).getContext("2d")!;
    c.fillStyle = "white";
    c.fillRect(0, 0, frame.w * fine, frame.h * fine);
    c.drawImage(image, left * fine, top * fine, w * fine, h * fine);
    const large = c.getImageData(0, 0, frame.w * fine, frame.h * fine).data;
    const mean = new Array<number>(frame.w * frame.h * 4).fill(0);
    for (let y = 0; y < frame.h * fine; y++) for (let x = 0; x < frame.w * fine; x++) {
      const at = (Math.floor(y / fine) * frame.w + Math.floor(x / fine)) * 4;
      for (let k = 0; k < 4; k++) mean[at + k]! += large[(y * frame.w * fine + x) * 4 + k]! / fine ** 2;
    }
    return mean;
  }, { svg, box, frame: FRAME, fine: FINE });

test("in a piece a drawing looks as the browser draws the file, holes, dashes and all", async ({ page }) => {
  await openHarness(page);
  for (const name of readdirSync(FOLDER).filter((f) => f.endsWith(".svg"))) {
    const svg = readFileSync(`${FOLDER}${name}`, "utf8");
    const { width, height } = readSvg(svg);
    const w = 2 * Math.floor(Math.min(440, (360 * width) / height) / 2);
    const h = (w * height) / width;
    // On whole pixels: between two of them every edge that lies flat would be softer than the browser's.
    const [left, top] = [(FRAME.w - w) / 2, Math.floor((FRAME.h - h) / 2)];
    const { timeline, diagnostics } = compile({
      file: "t.vs", text: `project "t" ${FRAME.w}x${FRAME.h} @30\nsvg logo = "${name}"\nscene s for 1s:\n  bg white\n  svg logo ${w}:\n    pos ${left + w / 2}px ${top + h / 2}px\n`, sources: {}, fonts, drawings: { [name]: svg },
    });
    expect(diagnostics, name).toEqual([]);
    const [ours, theirs] = [(await renderPicture(page, timeline!, 0)).bytes, await drawnByBrowser(page, svg, { left, top, w, h })];
    let [far, ink] = [0, 0];
    for (let i = 0; i < ours.length; i += 4) {
      if ([0, 1, 2].some((k) => Math.abs(ours[i + k]! - theirs[i + k]!) > 40)) far++;
      if ([0, 1, 2].some((k) => theirs[i + k]! < 240)) ink++;
    }
    expect(ink / (FRAME.w * FRAME.h), name).toBeGreaterThan(0.03);
    expect(far / ink, name).toBeLessThan(0.004);
  }
});

test("the parts of a drawing go where they belong one by one, and are the drawing when they are there", async ({ page }) => {
  await openHarness(page);
  for (const name of ["badge.svg", "boat.svg", "turns.svg"]) {
    const drawn = async (frame: number, ...props: string[]) => {
      const text = [`project "t" ${FRAME.w}x${FRAME.h} @30`, `svg logo = "${name}"`, "scene s for 1s:", "  bg white", "  svg logo 340:", ...props.map((p) => `    ${p}`), ""].join("\n");
      const { timeline, diagnostics } = compile({ file: "t.vs", text, sources: {}, fonts, drawings: { [name]: readFileSync(`${FOLDER}${name}`, "utf8") } });
      expect(diagnostics, name).toEqual([]);
      return (await renderPicture(page, timeline!, frame)).bytes;
    };
    const still = await drawn(0, "scale 100%");
    const moving = ["each path stagger 1f:", "  pos rand(-200px, 200px) 90px -> 0px 0px over 8f", "  rotate 60deg -> 0deg over 8f", "  scale 30% -> 100% over 8f", "  opacity 0% -> 100% over 5f"];
    expect(differing(await drawn(29, ...moving), still, 2), name).toBe(0);
    expect(differing(await drawn(4, ...moving), still, 40), name).toBeGreaterThan(5000);
    // Before its turn a part is not there: on the first frame there is only the first one, and that has yet to appear.
    expect(count(await drawn(0, ...moving), (r, g, b) => r + g + b < 740), name).toBe(0);
  }
});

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
