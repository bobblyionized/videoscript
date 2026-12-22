import { describe, expect, test } from "vitest";
import { ALL_CODES, diagnostic, formatDiagnostic, severityOf, type Diagnostic } from "./diagnostics.js";

describe("diagnostics", () => {
  test("formatDiagnostic", () => {
    expect(formatDiagnostic({ code: "E203", severity: "error", file: "drop.vs", line: 14, col: 9, endLine: 14, endCol: 14,
      message: 'unknown easing "snapp"', suggestion: "snap", fix: { line: 14, col: 9, endLine: 14, endCol: 14, text: "snap" } }))
      .toBe('E203 drop.vs:14:9 unknown easing "snapp" → did you mean "snap"? fix: 14:9-14:14="snap"');
  });
  test("the suggestion and the fix are each optional", () => {
    const base: Diagnostic = { code: "W404", severity: "warning", file: "a b/halo.vs", line: 1, col: 1, endLine: 1, endCol: 2, message: "no scenes" };
    expect(formatDiagnostic(base)).toBe("W404 a b/halo.vs:1:1 no scenes");
    expect(formatDiagnostic({ ...base, suggestion: "scene" })).toBe('W404 a b/halo.vs:1:1 no scenes → did you mean "scene"?');
    expect(formatDiagnostic({ ...base, fix: { line: 2, col: 3, endLine: 2, endCol: 3, text: " " } })).toBe('W404 a b/halo.vs:1:1 no scenes fix: 2:3-2:3=" "');
  });
  test("a fix is printed on one line even when its text has quotes or line breaks", () => {
    const d: Diagnostic = { code: "E110", severity: "error", file: "t.vs", line: 1, col: 1, endLine: 1, endCol: 1, message: "m", fix: { line: 1, col: 1, endLine: 1, endCol: 1, text: 'a "b"\nc' } };
    expect(formatDiagnostic(d)).toBe('E110 t.vs:1:1 m fix: 1:1-1:1="a \\"b\\"\\nc"');
  });
  test("ALL_CODES is the list in the plan", () => {
    expect(ALL_CODES).toEqual([
      "E101", "E102", "E103", "E110", "E111",
      "E201", "E202", "E203", "E204", "E205", "E206", "E208", "E209", "E210", "E211", "E212", "E213", "E214", "E215", "E216", "E217",
      "E301", "E302", "E303", "E304", "E305", "E306", "E307", "E308", "E309", "E310",
      "W401", "W404", "W405", "W406", "W407", "W408", "W409", "W410",
      "W501", "W502", "W503", "W504", "W505", "W506",
    ]);
    expect(new Set(ALL_CODES).size).toBe(ALL_CODES.length);
  });
  test("the first letter of a code is its severity", () => {
    expect(severityOf("E110")).toBe("error");
    expect(severityOf("W401")).toBe("warning");
    expect(severityOf("I900")).toBe("info");
  });
  test("diagnostic() fills the position from a span and leaves out what is not given", () => {
    const span = { line: 3, col: 5, endLine: 3, endCol: 9 };
    expect(diagnostic("W401", "t.vs", span, "unused")).toEqual({ code: "W401", severity: "warning", file: "t.vs", line: 3, col: 5, endLine: 3, endCol: 9, message: "unused" });
    const full = diagnostic("E111", "t.vs", span, "unknown", { suggestion: "scene", fix: { ...span, text: "scene" } });
    expect(full).toMatchObject({ severity: "error", suggestion: "scene", fix: { line: 3, col: 5, endLine: 3, endCol: 9, text: "scene" } });
    expect(Object.keys(diagnostic("E110", "t.vs", span, "m"))).not.toContain("suggestion");
  });
});
