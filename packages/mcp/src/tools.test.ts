import { expect, test } from "vitest";
import { INSTRUCTIONS, TOOLS } from "./tools.js";

// What every conversation that has the plugin carries with it, whether it makes a video or not.

test("the list of the tools and the words about them are short", () => {
  expect(TOOLS.map((tool) => tool.name)).toEqual(["vs_check", "vs_apply", "vs_sheet", "vs_board", "vs_explain", "vs_render", "vs_editor"]);
  expect(JSON.stringify(TOOLS).length).toBeLessThan(6000);
  // Claude Code shows this much of it, and older ones cut off the rest.
  expect(INSTRUCTIONS.length).toBeLessThan(2048);
  for (const { name } of TOOLS) if (name !== "vs_check") expect(INSTRUCTIONS, name).toContain(name);
});

test("each says what it needs, and whether it changes anything", () => {
  for (const { name, inputSchema, annotations, description } of TOOLS) {
    for (const needed of inputSchema.required ?? []) expect(inputSchema.properties, `${name}: ${needed}`).toHaveProperty(needed);
    expect(annotations?.title, name).toMatch(/^[A-Z]/);
    expect(description, name).toMatch(/\.$/);
  }
  // Only these write into the owner's folder what the owner has to see coming: the script itself, and a video.
  expect(TOOLS.filter((tool) => tool.annotations?.readOnlyHint !== true).map((tool) => tool.name)).toEqual(["vs_apply", "vs_render"]);
});
