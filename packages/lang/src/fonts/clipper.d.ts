/** The part of clipper-lib that is used here. It comes without types of its own. */
declare module "clipper-lib" {
  export interface IntPoint {
    X: number;
    Y: number;
  }
  export type Path = IntPoint[];
  export class Clipper {
    AddPaths(paths: Path[], type: number, closed: boolean): boolean;
    Execute(clipType: number, solution: Path[], subjectFill: number, clipFill: number): boolean;
  }
  const ClipperLib: {
    Clipper: typeof Clipper;
    ClipType: { ctUnion: number };
    PolyType: { ptSubject: number };
    PolyFillType: { pftNonZero: number };
  };
  export default ClipperLib;
}
