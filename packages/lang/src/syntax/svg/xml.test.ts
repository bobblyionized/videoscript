import { describe, expect, it } from "vitest";
import { busy } from "../../testing.js";
import { readXml, type XmlElement } from "./xml.js";

/** An element as `name(attributes)[children]text`, to compare at a glance. */
const show = (e: XmlElement): string =>
  `${e.name}${e.attributes.size > 0 ? `(${[...e.attributes].map(([k, v]) => `${k}=${v}`).join(" ")})` : ""}${e.children.length > 0 ? `[${e.children.map(show).join(" ")}]` : ""}${e.text}`;
const read = (text: string): string => {
  const { root, problem } = readXml(text);
  return problem ?? (root ? show(root) : "nothing");
};

describe("readXml", () => {
  it("reads elements, attributes and text", () => {
    expect(read('<a x="1" y=\'two\'><b/><c z = "3" >hello</c></a>')).toBe("a(x=1 y=two)[b c(z=3)hello]");
  });

  it("passes over what is not an element", () => {
    expect(read('\uFEFF<?xml version="1.0" encoding="UTF-8"?>\n<!-- <x> -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/x.dtd">\n<a><!-- > --><?php echo ">" ?><b/></a>\n<!-- end -->\n')).toBe("a[b]");
  });

  it("takes CDATA as it stands", () => expect(read("<style><![CDATA[ a > b { } ]]></style>")).toBe("style a > b { } "));

  it("knows the five entities of XML, and characters by number", () => {
    expect(read('<a b="&lt;&gt;&amp;&quot;&apos;&#65;&#x42;">x&amp;y</a>')).toBe("a(b=<>&\"'AB)x&y");
  });

  it("leaves every other entity as it is written, also one that the file explains itself", () => {
    expect(read('<!DOCTYPE a [ <!ENTITY big "aaaaaaaaaa"> <!ENTITY b "]>"> ]><a x="&big;">&big;&nbsp;&#0;&#x110000;</a>')).toBe("a(x=&big;)&big;&nbsp;&#0;&#x110000;");
  });

  it("knows the line of an element", () => {
    const { root } = readXml('<a>\n\n  <b\n   x="1"/>\n<c/></a>');
    expect(root!.children.map((e) => [e.name, e.line])).toEqual([["b", 3], ["c", 5]]);
  });

  it.each([
    ["", "it is empty"],
    ["   \n", "it is empty"],
    ["hello", "line 1: there is text where the first element should be"],
    ["<a>", "line 1: <a> is never closed"],
    ["<a>\n<b></a>", "line 2: <b> is closed by </a>"],
    ["<a></b>", "line 1: <a> is closed by </b>"],
    ["<a/></a>", "line 1: </a> closes nothing"],
    ["<a/><b/>", "line 1: there is a second element after the first has ended"],
    ["<a", "line 1: a tag is never finished"],
    ['<a x="1', "line 1: a tag is never finished"],
    ["<a x=1/>", "line 1: a value without quotes in <a>"],
    ["<a x/>", "line 1: a value is missing in <a>"],
    ["<a><!-- ", "line 1: a comment is never finished"],
    ["<a><![CDATA[", "line 1: a CDATA section is never finished"],
    ["<!DOCTYPE a [", "line 1: the DOCTYPE is never finished"],
    ["<a>< b/></a>", 'line 1: "<" is followed by no name'],
  ])("says what is wrong with %j", (text, want) => expect(read(text)).toBe(want));

  it("goes down as far as it is told, and no farther", () => {
    const nested = (n: number): string => `${"<g>".repeat(n)}${"</g>".repeat(n)}`;
    expect(readXml(nested(32)).problem).toBeNull();
    expect(readXml(nested(33)).problem).toBe("line 1: elements stand more than 32 deep in each other");
    expect(readXml(nested(200_000)).problem).toMatch(/more than 32 deep/);
  });

  it("is quick with a large file, whatever is in it", () => {
    const started = busy();
    expect(readXml(`<a>${'<b c="d"/>'.repeat(200_000)}</a>`).root!.children).toHaveLength(200_000);
    readXml(`<a ${"x".repeat(1_000_000)}`);
    readXml(`<a>${"<!--".repeat(250_000)}`);
    readXml(`<a>${"&".repeat(1_000_000)}</a>`);
    readXml(`<a x="${"&#".repeat(500_000)}"/>`);
    readXml(`<!DOCTYPE a [${'"'.repeat(1_000_000)}`);
    expect(busy() - started).toBeLessThan(3000);
  });
});
