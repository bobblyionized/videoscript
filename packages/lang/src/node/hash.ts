import { createHash } from "node:crypto";

/** SHA-256 of a UTF-8 string, as lowercase hex. */
export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
