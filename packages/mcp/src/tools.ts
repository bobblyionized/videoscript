/**
 * What Claude reads of the server: a few words on when to use it, and the list
 * of its tools. How the tools do what they say is in `work.ts`, which is
 * loaded when the first of them is called.
 *
 * All of this is in every conversation that has the plugin, whether it makes a
 * video or not, so it is short: the whole list stays under 6,000 characters.
 * Each description says what comes back, when to use the tool, and which other
 * one is better for the rest.
 */
import type { Tool } from "./protocol.js";

export const INSTRUCTIONS = `Videoscript makes motion graphics from .vs files. Load the plugin's "videoscript" skill before you write or change one: it has the language and the way a piece is made.

Write a new piece with your file tools, then call vs_check. From then on change it with vs_apply: one call puts the edits in, saves only what compiles, and shows the frames they changed. To look: vs_board is the storyboard, before anything moves; vs_sheet shows frames side by side, and needs no render; vs_explain gives the numbers behind a frame or an element. vs_render makes the video, vs_editor the address where the owner watches the piece change.

A file is named from the project folder, or in full. A time is written as in the language: 1.5s, 90f, 2b, a mark, SCENE.start, SCENE.end-10f.`;

const file = { type: "string", description: "The .vs file" };
const full = { type: "string", enum: ["short", "full"], description: "short leaves out what is rarely needed, and says so" };
const time = { type: "string" };

const tool = (name: string, title: string, description: string, properties: Record<string, object>, required: string[], readOnlyHint = true): Tool =>
  ({ name, description, inputSchema: { type: "object", properties, required }, annotations: { title, readOnlyHint } });

export const TOOLS: readonly Tool[] = [
  tool(
    "vs_check", "Check a script",
    "Lists every problem in a .vs file with its line and what to write instead, or says how long the piece is and which scenes it has. For a file you have written or changed with other tools: vs_apply checks its own edits.",
    { file, detail: full }, ["file"],
  ),
  tool(
    "vs_apply", "Change a script",
    "Changes lines of a .vs file and shows the result in one call: checks the edits, saves the file only if it then compiles, and answers with the times that changed and a picture of up to 12 frames from them. When something is wrong nothing is saved, and the answer says what. Give all edits that belong together at once. For a new file, or to rewrite most of one, use your file tools and vs_check.",
    {
      file,
      edits: {
        type: "array", minItems: 1,
        description: "All of them mean the file as it is now",
        items: {
          type: "object",
          properties: {
            op: { type: "string", enum: ["replace", "insert_after", "delete"] },
            at: { type: "string", description: "The statement: its #id, or its line number. The indented lines under it belong to it" },
            expect: { type: "string", description: "Its first line as you know it. If the file says something else, nothing is changed" },
            text: { type: "string", description: "The new lines, moved to the depth of the statement; not for delete. A head alone, as `scene two for 3s:`, keeps the lines under it" },
          },
          required: ["op", "at", "expect"],
        },
      },
      pictures: { type: "boolean", description: "false: no picture, which is quicker" },
      detail: full,
    }, ["file", "edits"], false,
  ),
  tool(
    "vs_sheet", "Look at frames",
    "Shows frames of a piece side by side on one picture, each with its number, time and scene, exactly as the video will have them. Nothing has to be rendered first. With only the file: the 12 frames that say most about the piece. from, to and count: evenly spread, to judge a move or a cut. at: just these times; a single one is shown large.",
    {
      file,
      at: { type: "array", items: time, description: "Times to show, as 1.5s, 90f, hit, two.start" },
      from: time, to: time,
      count: { type: "integer", minimum: 1, maximum: 36, description: "How many frames; 12 if left out" },
    }, ["file"],
  ),
  tool(
    "vs_board", "Draw the storyboard",
    "Draws the storyboard: each scene as pencil panels at its start, its poses and its end, with arrows for what moves. Answers with the panels in words, the first sheet as a picture, and the paths of all sheets for the user. For composition, order and timing before anything is animated; colour, light and type are judged on vs_sheet.",
    { file, detail: full }, ["file"],
  ),
  tool(
    "vs_explain", "Explain a frame, an element or a code",
    "Gives numbers and causes in words. at: everything on screen at that time, with its values and the line that wrote them. id: where one element is over its life, and where on the frame it ends up; with at, only at that time. code: what a diagnostic code such as E305 means, which needs no file.",
    { file, at: { type: "string", description: "A time, as 1.5s or 90f" }, id: { type: "string", description: "The element, as #title; or one letter, word or part of it, as #title.2" }, code: { type: "string" }, detail: full }, [],
  ),
  tool(
    "vs_render", "Render the video",
    "Makes the MP4 and answers with its path. Only what has changed since the last render is drawn. draft: half the width and height, quicker. from and to: only that part, with its music. Takes about as long as the piece lasts, the first time several times that; to look at a change, vs_sheet takes a second.",
    { file, from: time, to: time, draft: { type: "boolean" }, out: { type: "string", description: "Another .mp4 in the folder of the script, or below it" } }, ["file"], false,
  ),
  tool(
    "vs_editor", "Open the editor",
    "Opens a piece in the editor, a page on this machine where the owner plays it, scrubs through it and sees every change as it is saved, and answers with its address. If it is open already, that is the address. Give it to the user as a link.",
    { file }, ["file"],
  ),
];
