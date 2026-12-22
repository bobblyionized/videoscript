/**
 * The IDs of elements: how one that has none is called, and one that is in a
 * copy. The expansion names copies after them, and the compiler layers, so both
 * have to count alike; the counting is here.
 */

/** The first part of the ID of an element outside every scene, as a scene's name is for the elements inside it. */
export const TOP = "top";

/** An ID in the whole piece: `plate` in the copy `new` is `new.plate`. */
export const fullId = (copy: string | undefined, id: string): string => (copy === undefined ? id : `${copy}.${id}`);

/**
 * What elements without an ID are called: `a/3` is the third element of scene
 * `a`, and `a/dot.2/1` the first one in the copy `dot.2` there. The slash says
 * that nobody has given the name, and nobody can write it.
 *
 * Every element is counted, named or not, so that naming one does not renumber
 * the rest.
 */
export class Numbers {
  private readonly counts = new Map<string, number>();

  next(scene: string | null, copy: string | undefined): string {
    const block = copy === undefined ? (scene ?? TOP) : copy.includes("/") ? copy : `${scene ?? TOP}/${copy}`;
    const number = (this.counts.get(block) ?? 0) + 1;
    this.counts.set(block, number);
    return `${block}/${number}`;
  }
}
