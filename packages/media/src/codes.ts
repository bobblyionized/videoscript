/**
 * What the codes of this package mean. The language package explains its own
 * (`explainCode`).
 */

/** The codes this package reports itself. The language package explains its own. */
export const TOOL_CODES: ReadonlyMap<string, string> = new Map([
  [
    "X001",
    'X001 toolchain missing. The command needs FFmpeg and ffprobe, which are not part of the package: the setup script installs them into the data directory and describes them in toolchain.json there. The code is given when no data directory is named, when that file is missing or cannot be trusted, when it names a program that is no longer there, and when ffprobe cannot be started. What draws ("vs board", "vs frame", "vs render") also needs playwright-core, which drives the browser and is installed the same way. The data directory is the one given with --data, else the one in the VIDEOSCRIPT_DATA variable, else the one in CLAUDE_PLUGIN_DATA, else, in a checkout of the repository, .vsdata there. The working directory is never looked in, and a program that toolchain.json names outside the data directory is not run. Run the setup command the message gives, or point --data at a directory that has been set up.',
  ],
  [
    "X002",
    "X002 file cannot be read. The .vs file named on the command line does not exist, is a folder, or cannot be opened. A path that is not written in full is taken from the working directory. Check the spelling of the path and where the command is run from.",
  ],
  [
    "X003",
    'X003 file cannot be written. The file "vs check --fix" or "vs fmt --write" was to rewrite, the output of "vs compile -o", a picture of "vs board", "vs frame" or "vs sheet" or the video of "vs render" cannot be written: the file is read-only or in use (a video that is open in a player is), the folder cannot be created, a file is where a folder would have to be, or the name of a video does not end in .mp4. It is also refused when something would be lost by it: when the output is the script or a file the script uses, when one would replace a picture that this tool did not make, and when a script that was to be rewritten is being changed by another program all the time. Free the file or choose another path. A video that was drawn and could not be written is not lost: its parts are kept, and the next render only joins them.',
  ],
  [
    "X004",
    'X004 the server cannot listen. "vs serve" listens on 127.0.0.1 only, on port 4717 or the one given with --port; when that port is taken it tries the next, up to twenty in all. The code is given when every one of them is taken or set aside by the system, when the number is not a port, and when the system refuses for a reason of its own, which the message then gives. Stop the program that holds the port, or give another with --port; --port 0 takes any free port.',
  ],
  [
    "X005",
    'X005 the project could not be read again. A running server looked at the project after a change on disk and failed, for a reason that is a fault in the program and not in the file. It appears in the editor\'s list of problems, at the top of the file since it has no place in the text; what is shown is the project as it was before the change. Saving the file again makes the server look again. If the code comes back, run "vs check" on the file in a terminal: it reads the project the same way and prints the failure itself.',
  ],
  [
    "X006",
    'X006 the file has errors. What was asked for is made from what the file compiles to, and the file does not compile. The message has the first problem; "vs check" lists them all, and "vs check --fix" applies the fixes they carry. On the command line the problems are printed themselves, as "vs check" prints them.',
  ],
  [
    "X007",
    "X007 the fonts are missing. The four fonts that come with Videoscript are files beside the command, and one of them is not there or cannot be read. They are opened for every script with a text in it, whatever font that text has. The message has the folder where they were looked for. Nothing is wrong with the script: put the files back by installing the plugin again, or in the repository by checking out packages/engine/assets/fonts.",
  ],
  [
    "X101",
    "X101 segments missing. A video is exported in pieces of two seconds, which are drawn and encoded one by one, kept in .videoscript/cache/segments, and joined at the end. The code is given when the pieces are to be joined and some are not there: not all of them were drawn, the cache was emptied meanwhile, or files in it turned out to be damaged or to come from another encoder than the newest, and were deleted because they cannot be joined. Export again: only the missing pieces are drawn.",
  ],
  [
    "X102",
    "X102 invalid segment. An encoded piece of the video was handed in and is not what it should be: it was cut short on the way, it is not H.264 with 8-bit 4:2:0 colour, its frame size, frame rate or number of frames is not the project's, or no export that is under way is waiting for it. Nothing of it is kept. Export again; if the code comes back with the same reason, the encoder of this browser or graphics driver is at fault, and another browser may do better.",
  ],
  [
    "X103",
    "X103 nothing to export or to draw. The file has never compiled since it was opened, or it has no scenes and so no length: \"vs check\" lists what is wrong. The code is also given when an export is to be finished that the server does not know, because it was started again since the export began, or because many others were begun after it. Export again: the pieces that were already drawn are kept and used.",
  ],
  [
    "X104",
    'X104 nothing to render. The part of the piece that was asked for has no frame in it: it ends where it begins or before, or it reaches out of the piece. With "vs render", --from is the time of its first frame and --to the time where it stops, so the frame at that time is not in it any more: --from 1s --to 2s is one second long. Without --from it begins with the piece, without --to it ends with it. The message has the frames that were asked for and those the piece has; a scene is written as --from NAME.start --to NAME.end.',
  ],
  [
    "X201",
    'X201 no GPU to render with. Every frame is drawn with WebGL2 in a browser. The browser that was started draws with the CPU, because it finds no graphics driver it can use, and that takes many times as long as a GPU; or it has no WebGL2 at all. Nothing has been drawn. Update the graphics driver, see that the browser may use the GPU (in a remote session or a virtual machine there is often none), or try the other browser with --browser. "vs render --allow-software" renders with the CPU all the same, and the picture is as good; "vs board" and "vs frame" do so without being asked, since theirs are a few pictures.',
  ],
  [
    "X202",
    'X202 browser not found. The pictures are drawn by a browser that is installed on the machine, started without a window and with a profile of its own: Microsoft Edge, unless --browser names another. The code is given when that browser is not installed where Windows installs it. Use the other one with --browser chrome or --browser msedge, or install it.',
  ],
  [
    "X203",
    "X203 the browser failed. It is installed, and it could not be started, could not open the page that draws, or stopped before the page was done: it was closed or killed, it crashed, or the graphics driver took it down. Run the command again. If the code comes back, try the other browser with --browser, or --headed, which shows the window, to see what happens in it.",
  ],
  [
    "X204",
    'X204 the page that draws failed. The browser runs and the page in it did not do its work: it said what went wrong, and the message has its words; or it had not finished after a time that is ample even on a machine without a graphics card; or the page was never built, which "npm run build" does in the repository. What an earlier run has made is left as it was. If it took too long, close other programs that use the graphics card and run the command again. If it was the browser\'s video encoder, "vs render --raw" does without it.',
  ],
  [
    "X205",
    "X205 FFmpeg could not encode. With --raw, or when the browser's own encoder is of no use, the frames of a video are encoded by FFmpeg, two seconds at a time. It ended before a part was done; the message has the frames of that part and the last thing FFmpeg said. The parts before it are kept. Render again; if the code comes back, the disk may be full, or the FFmpeg in the data directory damaged, which the setup script puts right.",
  ],
  [
    "X206",
    "X206 the piece cannot be rendered. Something in it cannot be drawn into a video, however often it is tried: a picture that is damaged or of a kind the browser cannot decode, which shows only when it is decoded and not when the file is checked, or a frame larger than this graphics card can draw. The message names it. Change it in the project and render again; the parts that were already drawn are kept.",
  ],
  [
    "X301",
    'X301 no video to take frames from. "vs sheet" shows the frames of a finished video. Given a .vs file it uses the one that "vs render" and the editor write to .videoscript/out beside it, named after the project: render the piece first, or name the .mp4 if it was rendered to another place with -o. A draft is a file of its own, which --draft asks for in both commands. The code is also given when the file is no video, when it has sound and no picture, and when FFmpeg cannot read it to its end, which is what a damaged file or a copy that was cut short looks like.',
  ],
]);
