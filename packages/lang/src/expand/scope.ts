/**
 * Names and their values, one scope inside the other: the file's lets, inside
 * them the parameters of a part, inside those what a loop gives. A name that
 * stands for nothing here is not an error yet: it may be a colour, a mark or a
 * word, which are the compiler's.
 *
 * A scope is plain data. It can be handed on with statements that are worked
 * out later, and a hash of it says whether what they come to can have changed.
 */
import type { Value } from "../syntax/ast.js";

export class Scope {
  /**
   * `values` has the variables of a loop under their name with its `$`. `path`
   * is the place in the piece that random numbers drawn here belong to.
   * `known` says of the names that have no value what they are ("a mark"); only
   * the scope of the file has any.
   */
  constructor(
    readonly parent: Scope | null,
    readonly values: Readonly<Record<string, Value>>,
    readonly path: string = parent?.path ?? "",
    readonly known: Readonly<Record<string, string>> = {},
  ) {}

  get(name: string): Value | undefined {
    return Object.hasOwn(this.values, name) ? this.values[name] : this.parent?.get(name);
  }

  /** The value of a name that a statement around this place gives: not that of a let, which is a name of the whole file and stays one. */
  given(name: string): Value | undefined {
    if (this.parent === null) return undefined;
    return Object.hasOwn(this.values, name) ? this.values[name] : this.parent.given(name);
  }

  /** What is known about a name that has no value. */
  what(name: string): string | undefined {
    return Object.hasOwn(this.known, name) ? this.known[name] : this.parent?.what(name);
  }

  /** What the loops around this place give, by its name with the `$`: that of the innermost where two give the same. */
  loops(): Record<string, Value> {
    if (this.parent === null) return {};
    const out = this.parent.loops();
    for (const name of Object.keys(this.values)) if (name.startsWith("$")) out[name] = this.values[name]!;
    return out;
  }

  /** Every name that has a value here, the nearest first. */
  names(): string[] {
    return [...Object.keys(this.values), ...(this.parent?.names() ?? [])];
  }
}
