import { describe, expect, it } from "vitest";
import { busy } from "../testing.js";
import { pathBounds, readPath } from "../timeline/path.js";
import { readSvg, type DrawingPart } from "./svg.js";

/** A drawing of 100 by 100 with this in it. */
const drawing = (inner: string, head = 'viewBox="0 0 100 100"') => readSvg(`<svg xmlns="http://www.w3.org/2000/svg" ${head}>${inner}</svg>`);
const boxes = (inner: string, head?: string) => drawing(inner, head).parts.map((p) => {
  const { x, y, w, h } = pathBounds(p.d);
  return [x, y, w, h].map((v) => Math.round(v * 100) / 100 + 0);
});
const only = (inner: string): DrawingPart => {
  const { parts } = drawing(inner);
  expect(parts).toHaveLength(1);
  return parts[0]!;
};
const paints = (inner: string) => drawing(inner).parts.map((p) => [p.fill, p.stroke]);
const S = '<path d="M0 0H10V10H0Z"';

describe("readSvg", () => {
  it("reads a drawing", () => {
    const svg = `<svg viewBox="0 0 100 50"><style>.a{fill:#f00}</style><g transform="translate(10 0) scale(2)"><rect class="a" width="5" height="5"/></g><circle cx="80" cy="25" r="10" fill="none" stroke="#00f" stroke-width="2"/><text>x</text></svg>`;
    const r = readSvg(svg);
    expect(r).toMatchObject({ width: 100, height: 50, left: ["text"], problem: null });
    expect(r.parts.map((p) => [pathBounds(p.d), p.fill, p.stroke, p.strokeWidth])).toEqual([[{ x: 10, y: 0, w: 10, h: 10 }, "#f00", null, 0], [{ x: 70, y: 15, w: 20, h: 20 }, null, "#00f", 2]]);
  });

  describe("shapes", () => {
    it.each([
      ['<rect x="10" y="20" width="30" height="40"/>', [10, 20, 30, 40]],
      ['<rect x="10" y="20" width="30" height="40" rx="5"/>', [10, 20, 30, 40]],
      ['<rect x="10" y="20" width="30" height="40" rx="500" ry="2"/>', [10, 20, 30, 40]],
      ['<circle cx="50" cy="60" r="10"/>', [40, 50, 20, 20]],
      ['<ellipse cx="50" cy="60" rx="10" ry="20"/>', [40, 40, 20, 40]],
      ['<line x1="10" y1="90" x2="60" y2="20" stroke="red"/>', [10, 20, 50, 70]],
      ['<polyline points="10,10 20,30 40 5"/>', [10, 5, 30, 25]],
      ['<polygon points="10-10 20-30.5.5 5 7"/>', [0.5, -30.5, 19.5, 35.5]],
      ['<path d="M10 10h20v20z"/>', [10, 10, 20, 20]],
      ['<path d="m10 10 20 0a10 10 0 0 1 0 20h-20z"/>', [10, 10, 30, 20]],
      ['<rect width="50%" height="10%" x="25%"/>', [25, 0, 50, 10]],
      ['<rect width="1in" height="1cm"/>', [0, 0, 96, 37.8]],
    ])("%s", (shape, want) => expect(boxes(shape)).toEqual([want]));

    it("starts and turns as the language's own shapes do", () => {
      const starts = (inner: string) => readPath(only(inner).d).segs.slice(0, 2).map((s) => ("x" in s ? [s.x, s.y] : []));
      expect(starts('<rect x="10" y="20" width="30" height="40"/>')).toEqual([[10, 20], [40, 20]]);
      expect(starts('<circle cx="50" cy="60" r="10"/>')).toEqual([[50, 50], [60, 60]]);
    });

    it.each(['<rect width="0" height="10"/>', '<rect width="-5" height="10"/>', '<circle r="0"/>', '<path d=""/>', "<path/>", '<path d="M5 5"/>', '<polygon points="5"/>', '<line x1="1" y1="1" x2="9" y2="9"/>'])("%s draws nothing", (shape) =>
      expect(boxes(`${shape}${S}/>`)).toEqual([[0, 0, 10, 10]]));

    it("draws a path up to where it cannot be read", () => expect(boxes('<path d="M0 0H10V10H0Z M50 L"/>')).toEqual([[0, 0, 10, 10]]));

    it("knows that what lies on one line has no inside, whatever it is filled with: bent by a wobble it would have one", () => {
      const line = (d: string): (string | null)[] => paints(`<path d="${d}" stroke="red"/>`)[0]!;
      for (const d of ["M50 50L90 90", "M50 50L90 90Z", "M0 5h10h-20", "M50 50L90 90M0 0V9", "M0 0C1 1 2 2 9 9", "M0.1 0.1L0.3 0.3L0.7 0.7"]) expect(line(d), d).toEqual([null, "#ff0000"]);
      for (const d of ["M50 50L90 90L90 91", "M50 50L90 90M0 0H9V9", "M0 0C1 2 2 2 9 9", "M0 0H1000V0.1"]) expect(line(d), d).toEqual(["#000000", "#ff0000"]);
      expect(boxes(`<path d="M50 50L90 90"/>${S}/>`)).toEqual([[0, 0, 10, 10]]);
    });

    it("knows holes by either rule", () => {
      expect(only(`${S}/>`).rule).toBe("nonzero");
      expect(only(`<g fill-rule="evenodd">${S}/></g>`).rule).toBe("evenodd");
    });
  });

  describe("places", () => {
    it.each([
      ["translate(10)", [10, 0, 10, 10]],
      ["translate(10,20)", [10, 20, 10, 10]],
      ["scale(2) translate(10 20)", [20, 40, 20, 20]],
      ["translate(10 20)scale(2,3)", [10, 20, 20, 30]],
      ["rotate(90)", [-10, 0, 10, 10]],
      ["rotate(90 5 5)", [0, 0, 10, 10]],
      ["matrix(1 0 0 1 5-3)", [5, -3, 10, 10]],
      ["matrix(0,1,-1,0,30,0)", [20, 0, 10, 10]],
      ["skewX(45)", [0, 0, 20, 10]],
      ["skewY(45)", [0, 0, 10, 20]],
      ["", [0, 0, 10, 10]],
      ["wobble(3)", [0, 0, 10, 10]],
      ["scale(2) translate(", [0, 0, 10, 10]],
      ["translate(10px, 20px) rotate(90deg)", [0, 20, 10, 10]],
    ])("%s", (transform, want) => expect(boxes(`${S} transform="${transform}"/>`)).toEqual([want]));

    it("puts one place into another", () =>
      expect(boxes(`<g transform="translate(10 10)"><g transform="scale(2)">${S} transform="translate(5 0)"/></g></g>`)).toEqual([[20, 10, 20, 20]]));

    it("counts from the corner of the viewBox", () => {
      expect(boxes(`${S}/>`, 'viewBox="-10 -20 100 50"')).toEqual([[10, 20, 10, 10]]);
      expect(drawing(`${S}/>`, 'viewBox="-10,-20,100,50" width="999"')).toMatchObject({ width: 100, height: 50 });
    });

    it("takes its size from its width and height, or from what is in it, when there is no viewBox", () => {
      expect(drawing(`${S}/>`, 'width="64px" height="1in"')).toMatchObject({ width: 64, height: 96 });
      expect(drawing('<rect x="30" y="40" width="20" height="10" stroke="red" stroke-width="4"/>', "")).toMatchObject({ width: 24, height: 14 });
      expect(boxes('<rect x="30" y="40" width="20" height="10" stroke="red" stroke-width="4"/>', 'width="100%" height="100%"')).toEqual([[2, 2, 20, 10]]);
      expect(drawing(`${S}/>`, 'viewBox="0 0 0 0"')).toMatchObject({ width: 10, height: 10 });
    });
  });

  describe("paint", () => {
    it("is black without a line, until somebody says otherwise", () => expect(only(`${S}/>`)).toMatchObject({ fill: "#000000", stroke: null, strokeWidth: 0, opacity: 1, cap: "butt", join: "miter", dash: null }));

    it("comes down from what an element stands in", () =>
      expect(paints(`<g fill="none" stroke="currentColor" color="#123456" stroke-width="2">${S}/><g color="red">${S} fill="#abc"/></g></g>`)).toEqual([[null, "#123456"], ["#abc", "#ff0000"]]));

    it("makes one opacity of all of them", () => {
      expect(only(`<g opacity="0.5"><g opacity="50%">${S} opacity="0.8"/></g></g>`).opacity).toBeCloseTo(0.2, 9);
      expect(paints(`${S} fill="red" fill-opacity="0.5" stroke="blue" stroke-opacity="25%"/>`)).toEqual([["#ff000080", "#0000ff40"]]);
    });

    it("leaves out what cannot be seen", () =>
      expect(boxes(`${S} fill="none"/>${S} display="none"/><g display="none">${S}/></g>${S} visibility="hidden"/>${S} opacity="0"/>${S} fill="transparent"/>${S} fill-opacity="0"/><g visibility="hidden">${S} visibility="visible" transform="translate(7)"/></g>`)).toEqual([[7, 0, 10, 10]]));

    it("scales a line with what it stands in, unless it says not to", () => {
      expect(only(`<g transform="scale(3)">${S} stroke="red" stroke-width="2" stroke-dasharray="1 2 3"/></g>`)).toMatchObject({ strokeWidth: 6, dash: [3, 6, 9, 3, 6, 9] });
      expect(only(`<g transform="scale(2 8)">${S} stroke="red"/></g>`).strokeWidth).toBeCloseTo(4, 9);
      expect(only(`<g transform="scale(3)">${S} stroke="red" vector-effect="non-scaling-stroke"/></g>`).strokeWidth).toBe(1);
      expect(only(`${S} fill="none" stroke="red" stroke-linecap="round" stroke-linejoin="bevel"/>`)).toMatchObject({ cap: "round", join: "round" });
      expect(paints(`${S} fill="red" stroke="red" stroke-width="0"/>`)).toEqual([["#ff0000", null]]);
      expect(only(`${S} stroke="red" stroke-dasharray="0 0"/>`).dash).toBeNull();
    });

    it("has the mean of a gradient, and says so", () => {
      const defs = '<defs><linearGradient id="a"><stop offset="0" stop-color="#000"/><stop offset="100%" stop-color="#fff"/></linearGradient><radialGradient id="b" xlink:href="#a"/><linearGradient id="c"><stop offset="0.9" stop-color="red"/><stop offset="1" style="stop-color:blue;stop-opacity:0"/></linearGradient><linearGradient id="d"/></defs>';
      const r = drawing(`${defs}${S} fill="url(#a)"/>${S} fill="url('#b')"/>${S} fill="url(#c)"/>${S} fill="url(#d)" stroke="red"/>`);
      expect(r.parts.map((p) => p.fill)).toEqual(["#808080", "#808080", "#ff0000f2", null]);
      expect(r.left).toEqual(["gradients"]);
    });

    it("falls back to the colour beside a paint that is not there", () => expect(paints(`${S} fill="url(#nowhere) #0f0"/>${S} fill="url(#nowhere)" stroke="red"/>`)).toEqual([["#0f0", null], [null, "#ff0000"]]));
  });

  describe("use", () => {
    it("draws a thing again, elsewhere and in the paint of the one who asks", () => {
      const defs = `<defs><g id="g">${S}/>${S} fill="red" transform="translate(20)"/></g></defs>`;
      expect(boxes(`${defs}<use href="#g" x="5" y="6"/><use xlink:href="#g" transform="scale(2)"/>`)).toEqual([[5, 6, 10, 10], [25, 6, 10, 10], [0, 0, 20, 20], [40, 0, 20, 20]]);
      expect(paints(`${defs}<use href="#g" fill="blue"/>`)).toEqual([["#0000ff", null], ["#ff0000", null]]);
    });

    it("fits a symbol into its frame", () => {
      const symbol = `<symbol id="s" viewBox="0 0 10 20">${S}/></symbol>`;
      expect(boxes(`${symbol}<use href="#s" x="10" width="40" height="40"/>`)).toEqual([[20, 0, 20, 20]]);
      expect(boxes(`${symbol.replace("<symbol", '<symbol preserveAspectRatio="none"')}<use href="#s" width="40" height="40"/>`)).toEqual([[0, 0, 40, 20]]);
      expect(boxes(`${symbol.replace("<symbol", '<symbol preserveAspectRatio="xMinYMax slice"')}<use href="#s" width="40" height="40"/>`)).toEqual([[0, -40, 40, 40]]);
      expect(boxes(`<svg x="10" y="10" width="20" height="20" viewBox="0 0 10 10">${S}/></svg>`)).toEqual([[10, 10, 20, 20]]);
    });

    it("does not follow a thing into itself, or out of the file", () => {
      const r = drawing(`<g id="a">${S}/><use href="#a"/><use href="#b"/></g><g id="b"><use href="#a"/></g><use href="other.svg#x"/><use href="#nothing"/><use/>`);
      expect(r.problem).toBeNull();
      expect(r.parts.length).toBeLessThan(5);
      expect(r.left).toEqual(["linked files"]);
    });
  });

  it("says what it leaves out, once each", () => {
    const r = drawing(`<text>a</text><text>b</text><image href="x.png"/><foreignObject><p>x</p></foreignObject><g mask="url(#m)" filter="url(#f)">${S}/></g>
      <mask id="m">${S}/></mask><filter id="f"/><clipPath id="c"><circle r="5"/></clipPath>${S} clip-path="url(#c)"/>${S} marker-end="url(#x)"/>
      ${S}><animate attributeName="x"/></path><pattern id="p">${S}/></pattern>${S} fill="url(#p)"/><style>g > path { fill: red }</style>`);
    expect(r.left).toEqual(["text", "images", "HTML", "masks", "filters", "clip paths", "markers", "animations", "patterns", "some of its style rules"]);
    expect(r.parts).toHaveLength(4);
  });

  it("says when parts would show through each other that the file fades as one", () => {
    const at = (x: number): string => `<rect x="${x}" width="10" height="10"/>`;
    const through = (inner: string): boolean => drawing(inner).showsThrough;
    expect(through(`<g opacity="0.5">${at(0)}${at(5)}</g>`)).toBe(true);
    expect(through(`<g opacity="0.5"><g>${at(0)}</g>${at(20)}<g>${at(5)}</g></g>`)).toBe(true);
    expect(through(`<use href="#g" opacity="0.5"/><defs><g id="g">${at(0)}${at(5)}</g></defs>`)).toBe(true);
    expect(through(`<use href="#s" opacity="0.5"/><symbol id="s">${at(0)}${at(5)}</symbol>`)).toBe(true);
    expect(through(`<svg opacity="0.5">${at(0)}${at(5)}</svg>`)).toBe(true);
    expect(through(`<g opacity="0.5" stroke="red" stroke-width="4">${at(0)}${at(12)}</g>`)).toBe(true);
    // Beside each other, faded one by one, one alone, or not faded at all: that is what is drawn.
    expect(through(`<g opacity="0.5">${at(0)}${at(10)}${at(30)}</g>`)).toBe(false);
    expect(through(`<rect width="10" height="10" opacity="0.5"/><rect width="10" height="10" opacity="0.5"/>`)).toBe(false);
    expect(through(`<g opacity="0.5">${at(0)}</g>${at(5)}<g>${at(0)}${at(5)}</g>`)).toBe(false);
    expect(through(`<g opacity="0">${at(0)}${at(5)}</g>${at(5)}`)).toBe(false);
  });

  it("does not speak of a clip path that cuts nothing off", () => {
    const clip = (rect: string) => drawing(`<g clip-path="url(#c)">${S}/></g><defs><clipPath id="c">${rect}</clipPath></defs>`).left;
    expect(clip('<rect width="100" height="100" fill="white"/>')).toEqual([]);
    expect(clip('<rect width="100" height="99" fill="white"/>')).toEqual(["clip paths"]);
    expect(clip('<rect width="100" height="100" transform="translate(3)"/>')).toEqual(["clip paths"]);
  });

  it("passes over what other programs keep in a file", () => {
    const r = readSvg(`<?xml version="1.0"?><svg:svg xmlns:svg="http://www.w3.org/2000/svg" viewBox="0 0 10 10" xmlns:inkscape="x"><metadata><rdf:RDF><path d="M0 0h9v9z"/></rdf:RDF></metadata>
      <sodipodi:namedview><path d="M0 0h9v9z"/></sodipodi:namedview><title>t</title><desc>d</desc><script>x</script><svg:g inkscape:label="x"><svg:path d="M0 0h1v1z"/></svg:g></svg:svg>`);
    expect(r).toMatchObject({ left: [], problem: null });
    expect(r.parts).toHaveLength(1);
  });

  it.each([
    ["", "it is empty"],
    ["<svg", "line 1: a tag is never finished"],
    ["<html></html>", "it is no SVG drawing: its first element is <html>"],
    [`<!DOCTYPE x [<!ENTITY a "${"b".repeat(99)}">]><svg>&a;</svg>`, "nothing in it can be drawn"],
    [`<svg>${"<g>".repeat(40)}${"</g>".repeat(40)}</svg>`, "line 1: elements stand more than 32 deep in each other"],
    ['<svg viewBox="0 0 9 9"><text>x</text><image/></svg>', "nothing in it can be drawn: it has only text and images"],
    ["\u001f\u008b\u0008", "line 1: there is text where the first element should be"],
  ])("has a reason when it cannot read one: %#", (text, want) => {
    const r = readSvg(text);
    expect(r.problem).toBe(want);
    expect(r.parts).toEqual([]);
  });

  it("stops at what would never end", () => {
    const started = busy();
    expect(drawing(`${S}/>`.repeat(2001)).problem).toBe("it has more than 2000 parts");
    expect(drawing(`${S}/>`.repeat(2000)).parts).toHaveLength(2000);
    // Ten of the one before, over and over: a file of 2 KB with 10^14 parts, or with none at all.
    const bomb = (levels: number, seed: string): string => `<defs><g id="g0">${seed}</g>${Array.from({ length: levels }, (_, i) => `<g id="g${i + 1}">${`<use href="#g${i}"/>`.repeat(10)}</g>`).join("")}</defs><use href="#g${levels}"/>`;
    expect(drawing(bomb(14, `${S}/>`)).problem).toBe("it has more than 2000 parts");
    expect(drawing(bomb(14, "")).problem).toBe("it is made of more elements than can be read");
    expect(drawing(bomb(30, `${S}/>`)).problem).toBe("elements stand more than 32 deep in each other");
    expect(drawing(`<path d="M0 0${"L1 1".repeat(400_000)}"/>`).problem).toBe("its outlines have more than 200000 points");
    expect(readSvg("x".repeat(6_000_000)).problem).toBe("it is larger than 5 MB");
    expect(busy() - started).toBeLessThan(5000);
  });

  it("writes numbers as finely as the size of the drawing asks for, and none that is none", () => {
    expect(readSvg('<svg viewBox="0 0 1 1"><path d="M0.123456789 0H1V1z"/></svg>').parts[0]!.d).toBe("M0.12346 0L1 0L1 1Z");
    expect(readSvg('<svg viewBox="0 0 2000 2000"><path d="M0.123456789 0H1000V1z"/></svg>').parts[0]!.d).toBe("M0.12 0L1000 0L1000 1Z");
    const r = drawing(`${"<g transform='scale(1e9)'>".repeat(28)}${S}/>${"</g>".repeat(28)}${S}/>`);
    expect(r.parts).toHaveLength(1);
    expect(JSON.stringify(drawing(`${S} transform="scale(0)" stroke="red"/>${S} transform="rotate(1e999)"/>${S}/>`))).not.toMatch(/NaN|null,"y"|Infinity/);
  });
});
