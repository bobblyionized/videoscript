/** The properties of a kind of object as they are written: in order, each with what stands before its value. */
type Form = readonly (readonly [name: string, head: string])[];

/** Forms by the names that an object has, in the order it has them. Sorting and quoting them takes longer than all the rest. */
const forms = new Map<string, Form>();
/** Data that is a table, and not a kind of object, has names of its own every time: those are not kept. */
const MAX_NAMES = 40;
const MAX_FORMS = 1000;

function formOf(names: string[]): Form {
  const written = (): Form => names.sort().map((name) => [name, `${JSON.stringify(name)}:`]);
  if (names.length > MAX_NAMES) return written();
  const by = JSON.stringify(names);
  let form = forms.get(by);
  if (form === undefined) {
    if (forms.size >= MAX_FORMS) forms.clear();
    forms.set(by, (form = written()));
  }
  return form;
}

/**
 * Stable JSON: object keys sorted, numbers rounded to six decimals, negative zero
 * written as zero, undefined values skipped. Two values that mean the same thing
 * always produce the same text, so the text can be hashed.
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  switch (typeof value) {
    case "number": {
      if (Number.isInteger(value)) return value === 0 ? "0" : String(value);
      if (!Number.isFinite(value)) throw new Error(`canonicalJson: number is not finite (${value})`);
      const r = Math.round(value * 1e6) / 1e6;
      return r === 0 ? "0" : String(r);
    }
    case "string":
      return JSON.stringify(value);
    case "boolean":
      return value ? "true" : "false";
    case "object": {
      let out = "";
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          const v: unknown = value[i];
          if (i > 0) out += ",";
          out += v === undefined ? "null" : canonicalJson(v);
        }
        return `[${out}]`;
      }
      const obj = value as Record<string, unknown>;
      for (const [name, head] of formOf(Object.keys(obj))) {
        const v = obj[name];
        if (v === undefined) continue;
        if (out !== "") out += ",";
        out += head + canonicalJson(v);
      }
      return `{${out}}`;
    }
    default:
      throw new Error(`canonicalJson: cannot serialize a ${typeof value}`);
  }
}
