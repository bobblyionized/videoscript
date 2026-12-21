/**
 * What the export asks of the browser's video encoder. The page finds out here
 * whether a piece can be encoded, with the same settings the Worker then
 * encodes it with.
 */

/** What the settings depend on besides the bitrate. */
export interface Piece {
  width: number;
  height: number;
  fps: number;
}

/**
 * The levels of H.264 (table A-1 of the standard): macroblocks a second,
 * macroblocks a frame, and kilobits a second in the Main profile.
 */
const LEVELS: readonly (readonly [level: number, perSecond: number, perFrame: number, kilobits: number])[] = [
  [0x0a, 1_485, 99, 64], [0x0b, 3_000, 396, 192], [0x0c, 6_000, 396, 384], [0x0d, 11_880, 396, 768],
  [0x14, 11_880, 396, 2_000], [0x15, 19_800, 792, 4_000], [0x16, 20_250, 1_620, 4_000],
  [0x1e, 40_500, 1_620, 10_000], [0x1f, 108_000, 3_600, 14_000], [0x20, 216_000, 5_120, 20_000],
  [0x28, 245_760, 8_192, 20_000], [0x29, 245_760, 8_192, 50_000], [0x2a, 522_240, 8_704, 50_000],
  [0x32, 589_824, 22_080, 135_000], [0x33, 983_040, 36_864, 240_000], [0x34, 2_073_600, 36_864, 240_000],
  [0x3c, 4_177_920, 139_264, 240_000], [0x3d, 8_355_840, 139_264, 480_000], [0x3e, 16_711_680, 139_264, 800_000],
];
const HIGHEST = 0x3e;
/** The High profile may use a quarter more bits than the table says. */
const HIGH_PROFILE = 1.25;

/**
 * The lowest level of H.264 a video fits in, as the number a codec string
 * takes; null when it fits in none. A file that names a lower one than it
 * needs is refused by players that go by the name.
 */
export function avcLevel(width: number, height: number, fps: number, bitrate: number): number | null {
  const across = Math.ceil(width / 16);
  const down = Math.ceil(height / 16);
  const blocks = across * down;
  const found = LEVELS.find(([, perSecond, perFrame, kilobits]) =>
    blocks <= perFrame && blocks * fps <= perSecond && Math.max(across, down) <= Math.sqrt(8 * perFrame) && bitrate <= kilobits * 1000 * HIGH_PROFILE);
  return found?.[0] ?? null;
}

/**
 * The encoder's settings for a piece: H.264 in the High profile at a variable
 * bitrate. They depend on nothing else, so all segments of an export, whenever
 * they are drawn, are encoded the same way and can be joined.
 *
 * Which encoder does it is left to the browser: it takes the GPU's when there
 * is one for the size, and its own otherwise (Gate A in docs/perf.md found the
 * two equally fast). "quality" is what forbids the encoder to drop a frame.
 */
export function encoderConfig(piece: Piece, bitrate: number): VideoEncoderConfig {
  const { width, height, fps } = piece;
  const level = avcLevel(width, height, fps, bitrate) ?? HIGHEST;
  return {
    codec: `avc1.6400${level.toString(16).padStart(2, "0")}`,
    width, height, framerate: fps, bitrate,
    bitrateMode: "variable", latencyMode: "quality", hardwareAcceleration: "no-preference",
    avc: { format: "avc" },
  };
}

/**
 * Why no H.264 video can have this size, in words for the user; null when one
 * can. The colour of a video is kept for every second pixel of every second
 * row, so there has to be an even number of both.
 */
export function sizeProblem({ width, height }: { width: number; height: number }): string | null {
  const whole = (n: number): boolean => Number.isInteger(n) && n > 0;
  if (!whole(width) || !whole(height)) return `The piece is ${width}x${height}, which is no size for a video. Give it one in the project line, for example 1080x1920.`;
  if (width % 2 === 0 && height % 2 === 0) return null;
  const even = (n: number): number => Math.max(2, n - (n % 2));
  return `The piece is ${width}x${height}, and a video needs an even width and an even height. Change the size in the project line, for example to ${even(width)}x${even(height)}, and export again.`;
}

/**
 * Why this browser cannot encode a piece, in words for the user; null when it
 * can. Works in a page and in a Worker, and says the same in both.
 */
export async function encoderProblem(piece: Piece, bitrate: number): Promise<string | null> {
  if (typeof VideoEncoder === "undefined") return "This browser cannot encode video. Open the editor in Microsoft Edge or Google Chrome to export.";
  const size = sizeProblem(piece);
  if (size !== null) return size;
  let supported: boolean | undefined;
  try {
    ({ supported } = await VideoEncoder.isConfigSupported(encoderConfig(piece, bitrate)));
  } catch {
    // Settings it cannot even read are settings it does not support.
  }
  if (supported === true) return null;
  return `This browser cannot encode a video of ${piece.width}x${piece.height} at ${piece.fps} frames a second. Give the piece a common size in the project line, for example 1080x1920 at 60, and export again.`;
}
