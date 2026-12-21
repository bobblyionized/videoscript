/**
 * Encoded segments made with FFmpeg, standing in for the ones a browser
 * uploads, and what the tests of the export need to look inside a video.
 *
 * Every frame made here is one flat grey, and the grey says which frame it is:
 * its luma is 16 plus the frame's number (over again after 200). So a decoded
 * export can be read back as a list of frame numbers, and a frame that is
 * missing, doubled or out of place shows.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Toolchain } from "../src/toolchain.js";

export interface Shape {
  /** How many frames. */
  frames: number;
  /** The number of the first one. */
  first?: number;
  width?: number;
  height?: number;
  fps?: number;
  /** Encoder options in place of the usual ones (H.264, no B-frames, as a browser's encoder makes it). */
  video?: string[];
  /** Add a sound track, which a segment must not have. */
  sound?: boolean;
}

const LUMAS = 200;
/** The luma of a frame, by its number. */
export const lumaOf = (frame: number): number => 16 + (frame % LUMAS);
/** The lumas of the frames `from` up to but not `to`. */
export const lumas = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => lumaOf(from + i));

export const H264 = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "6", "-bf", "0", "-pix_fmt", "yuv420p"];

const encoded = new Map<string, Buffer>();

/** One segment as an MP4 file in memory. The same shape is encoded once. */
export function encodeSegment(tc: Toolchain, shape: Shape): Buffer {
  const { frames, first = 0, width = 1080, height = 1920, fps = 30, video = H264, sound = false } = shape;
  const key = JSON.stringify([frames, first, width, height, fps, video, sound]);
  const known = encoded.get(key);
  if (known !== undefined) return known;
  const dir = mkdtempSync(join(tmpdir(), "vs-seg-"));
  try {
    const file = join(dir, "segment.mp4");
    const picture = `color=c=black:s=16x16:r=${fps},format=yuv420p,geq=lum='16+mod(N+${first}\\,${LUMAS})':cb=128:cr=128,scale=${width}:${height}:flags=neighbor`;
    const input = ["-f", "lavfi", "-i", picture, ...(sound ? ["-f", "lavfi", "-i", "sine=frequency=440", "-shortest", "-c:a", "aac"] : [])];
    execFileSync(tc.ffmpeg, ["-hide_banner", "-nostdin", "-v", "error", ...input, "-frames:v", String(frames), ...video, file], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    const bytes = readFileSync(file);
    encoded.set(key, bytes);
    return bytes;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function output(program: string, args: string[]): Buffer {
  const run = spawnSync(program, args, { windowsHide: true, maxBuffer: 256 * 1024 * 1024 });
  if (run.status !== 0) throw new Error(`${args.join(" ")}\n${String(run.stderr)}`);
  return run.stdout;
}

/** The lumas of a video's frames, decoded one by one, in the order they are shown. */
export function decodedLumas(tc: Toolchain, file: string): number[] {
  const bytes = output(tc.ffmpeg, [
    "-hide_banner", "-nostdin", "-v", "error", "-i", `file:${file}`, "-map", "0:v:0", "-fps_mode", "passthrough",
    "-vf", "crop=2:2:0:0,extractplanes=y", "-f", "rawvideo", "pipe:1",
  ]);
  return Array.from({ length: bytes.length / 4 }, (_, i) => bytes[i * 4]!);
}

/** The sound of a file as one channel of numbers at 48 kHz. */
export function samples(tc: Toolchain, file: string): Float32Array {
  const bytes = output(tc.ffmpeg, ["-hide_banner", "-nostdin", "-v", "error", "-i", `file:${file}`, "-map", "0:a:0", "-ac", "1", "-ar", "48000", "-f", "f32le", "pipe:1"]);
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
}

/** The loudness (root mean square) of the sound between two times, in seconds. */
export function loudness(sound: Float32Array, from: number, to: number): number {
  const part = sound.subarray(Math.round(from * 48000), Math.round(to * 48000));
  return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length);
}

export interface StreamInfo {
  codec_type: string;
  codec_name: string;
  width?: number;
  height?: number;
  pix_fmt?: string;
  color_range?: string;
  color_space?: string;
  color_transfer?: string;
  color_primaries?: string;
  avg_frame_rate?: string;
  sample_rate?: string;
  channels?: number;
  bit_rate?: string;
  start_time?: string;
  duration?: string;
  nb_read_frames?: string;
}

/** What ffprobe says of each stream of a file, with its frames counted by decoding them. */
export function streamInfo(tc: Toolchain, file: string): StreamInfo[] {
  const report = output(tc.ffprobe, ["-v", "error", "-count_frames", "-show_streams", "-print_format", "json", `file:${file}`]);
  return (JSON.parse(String(report)) as { streams: StreamInfo[] }).streams;
}

/** The time each packet of the picture is shown at, in seconds, in order. */
export function shownAt(tc: Toolchain, file: string): number[] {
  const report = output(tc.ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-print_format", "csv=p=0", `file:${file}`]);
  return String(report).split(/[\r\n,]+/).filter((line) => line !== "").map(Number).sort((a, b) => a - b);
}

/** The top-level parts of an MP4 file, in the order they are in it. */
export function boxes(bytes: Buffer): string[] {
  const names: string[] = [];
  for (let at = 0; at + 8 <= bytes.length; ) {
    names.push(bytes.toString("latin1", at + 4, at + 8));
    const size = bytes.readUInt32BE(at);
    if (size === 0) break;
    at += size === 1 ? Number(bytes.readBigUInt64BE(at + 8)) : size;
  }
  return names;
}
