import { describe, expect, it } from "vitest";
import { busy } from "../../testing.js";
import { PLAIN, Styles, type Style } from "./style.js";
import { readXml } from "./xml.js";

/** The style of the innermost element of a small piece of XML, down through all that it stands in. */
function styled(xml: string, css = ""): Style {
  const styles = new Styles(css);
  let style = PLAIN;
  for (let e = readXml(xml).root; e; e = e.children[0] ?? null) style = styles.of(e, style);
  return style;
}

describe("Styles", () => {
  it("knows what holds when nobody says anything", () =>
    expect(styled("<path/>")).toMatchObject({ fill: "black", stroke: "none", "stroke-width": "1", opacity: "1", "fill-rule": "nonzero" }));

  it("lets a rule go before an attribute, and the element's own style before a rule", () => {
    const css = ".a { fill: red; stroke: red } #b { stroke: blue } path { fill: lime; stroke-width: 9 }";
    expect(styled('<path class="x a" id="b" fill="white" stroke-width="3" style="stroke-width: 4"/>', css)).toMatchObject({ fill: "red", stroke: "blue", "stroke-width": "4" });
  });

  it("lets the later of two equal rules win, and an important one always", () => {
    expect(styled('<path class="a b"/>', ".b{fill:red}.a{fill:blue}").fill).toBe("blue");
    expect(styled('<path class="a" id="i" style="fill:white"/>', ".a{fill:red !important}#i{fill:blue}").fill).toBe("red");
  });

  it("reads lists of selectors, and selectors that ask for more than one thing", () => {
    const css = ".x, .a.b, circle.a { fill: red } * { stroke: blue }";
    expect(styled('<path class="b a"/>', css)).toMatchObject({ fill: "red", stroke: "blue" });
    expect(styled('<path class="a"/>', css).fill).toBe("black");
    expect(styled('<circle class="a"/>', css).fill).toBe("red");
  });

  it("hands on what is handed on, and no more", () => {
    expect(styled('<g fill="red" stroke-width="3" opacity="0.5" transform="scale(2)" clip-path="url(#c)"><path/></g>'))
      .toMatchObject({ fill: "red", "stroke-width": "3", opacity: "1", transform: "none", "clip-path": "none" });
    expect(styled('<g opacity="0.5"><path opacity="inherit"/></g>').opacity).toBe("0.5");
    expect(styled('<g fill="red"><g fill="blue"><path style="fill: inherit"/></g></g>').fill).toBe("blue");
  });

  it("passes over a value that means nothing here, so that the one before it holds", () => {
    expect(styled('<path fill="#123456" style="fill:#d9d9d9;fill:color(display-p3 0.85 0.85 0.85);stroke-width:wide;opacity:"/>')).toMatchObject({ fill: "#d9d9d9", "stroke-width": "1", opacity: "1" });
    expect(styled('<path fill="url(#a) red" stroke="currentColor"/>')).toMatchObject({ fill: "url(#a) red", stroke: "currentColor" });
  });

  it("does not trip over comments, at-rules, quotes and brackets", () => {
    const css = '/* .a{fill:lime} */ @import url("x.css"); @media (prefers-color-scheme: dark) { .a { fill: lime } } @font-face{font-family:x} .a{background:url("a;b}c");fill:red} } .b { stroke: blue';
    expect(styled('<path class="a b"/>', css)).toMatchObject({ fill: "red", stroke: "blue" });
  });

  it("says when it has met a selector that it does not follow", () => {
    expect(new Styles(".a{fill:red}").complete).toBe(true);
    expect(new Styles("g > .a{fill:red}").complete).toBe(false);
    expect(new Styles("path:hover{fill:red}").complete).toBe(false);
    expect(new Styles("@media print{.a{fill:red}}").complete).toBe(true);
    // A selector that sets nothing that is read here is no loss.
    expect(new Styles("text > .a{font-size:3px}").complete).toBe(true);
  });

  it("is quick, whatever is in it", () => {
    const started = busy();
    for (const css of ["/*".repeat(500_000), "@a;".repeat(300_000), "{".repeat(500_000), "a".repeat(1_000_000), `.a{${"x".repeat(1_000_000)}}`, ".a{fill:red}".repeat(100_000), `${"a,".repeat(300_000)}{fill:red}`]) styled('<path class="a"/>', css);
    expect(busy() - started).toBeLessThan(2000);
  });
});
