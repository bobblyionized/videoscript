/**
 * Stable JSON: object keys sorted, numbers rounded to six decimals, negative zero
 * written as zero, undefined values skipped. Two values that mean the same thing
 * always produce the same text, so the text can be hashed.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "number": {
      if (!Number.isFinite(value)) throw new Error(`canonicalJson: number is not finite (${value})`);
      const r = Math.round(value * 1e6) / 1e6;
      return String(r === 0 ? 0 : r);
    }
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "object": {
      if (Array.isArray(value)) return "[" + value.map((v) => (v === undefined ? "null" : canonicalJson(v))).join(",") + "]";
      const obj = value as Record<string, unknown>;
      const parts: string[] = [];
      for (const key of Object.keys(obj).sort()) {
        const v = obj[key];
        if (v === undefined) continue;
        parts.push(JSON.stringify(key) + ":" + canonicalJson(v));
      }
      return "{" + parts.join(",") + "}";
    }
    default:
      throw new Error(`canonicalJson: cannot serialize a ${typeof value}`);
  }
}
