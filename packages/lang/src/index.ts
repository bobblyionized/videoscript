/**
 * Videoscript language. Everything exported here is pure and runs in Node and in
 * a browser; Node-only helpers are in "@videoscript/lang/node".
 */
export const LANG_VERSION = "0.0.14";

export * from "./timeline/ir.js";
export { DEFAULT_EASE, EASINGS, evalEase } from "./timeline/easing.js";
export { evalTrack } from "./timeline/tracks.js";
export { coloursOf, evalColor, isMove, mixColor, resolveColor } from "./timeline/color.js";
export { BUNDLED_FONTS, FONT_FILES, type BundledFont } from "./timeline/fonts.js";
export {
  identity, inverse, lookAt, multiply, perspective, project, rotationX, rotationY, rotationZ, scaling, transformPoint, translation,
  type Vec3,
} from "./timeline/mat.js";
export { flattenPath, parsePath, pathBounds, polylineLength, type Box, type PathSeg, type Polyline } from "./timeline/path.js";
export { shapeOutline, trimPolylines } from "./timeline/outline.js";
export { bend, type Bends } from "./timeline/bend.js";
export { brushOutline, type Brush } from "./timeline/brush.js";
export { SHUTTER, cameraAt, sceneAt, scenesAt } from "./timeline/camera.js";
export { chance } from "./timeline/noise.js";
export { SCRAMBLE } from "./compile/transitions.js";
export { layerIndex, shapeBox, type LayerIndex } from "./timeline/placement.js";
export type { EffectDraw, MovingBox, Picture, RoundBox } from "./timeline/picture.js";
export { BLUR_REACH, MAX_BLUR, type Defocus } from "./timeline/soft.js";
export type { Apart, FinishDraw } from "./timeline/finish.js";
export { frameRecipe, type DrawLayer, type FrameRecipe } from "./timeline/recipe.js";
export type { TransitionDraw } from "./timeline/transition.js";
export { canonicalJson } from "./timeline/canonical.js";
export { changedFrames, movedScenes } from "./timeline/changes.js";
export { mayDiffer, type Run } from "./timeline/differ.js";
export { SEGMENT_SECONDS, dirtySegments, frameKeys, segmentKey, segmentRanges, videoSize, type ExportSettings, type Segment } from "./timeline/segments.js";
export { ALL_CODES, formatDiagnostic, type Diagnostic } from "./diagnostics.js";
export type * from "./syntax/ast.js";
export type { FontBook, FontFace, GlyphOutline, ShapedGlyph, ShapeOptions } from "./fonts/types.js";
export { parse } from "./syntax/parser.js";
export { collectRefs, compile, type CompileInput, type CompileResult, type Refs, type SourceMeta, type SourceProblem } from "./compile/compile.js";
export { EFFECTS, halfOf, neededBy, reachOfEffects, sidesOf, type EffectSpec, type Sides } from "./compile/effects.js";
export { nearest } from "./compile/names.js";
export { PATTERNS, PATTERN_KINDS, isPattern, type PatternSpec, type PatternValue } from "./compile/patterns.js";
export { PROPERTIES, findProperty, type PropertyPlace, type PropertySpec, type SlotKind } from "./compile/properties.js";
export { format } from "./fmt.js";
export { applyFixes } from "./fix.js";
export { explainAt, explainCode } from "./explain.js";
export { explainElement, unknownElement } from "./explain-element.js";
export { Project, type Attempt, type ProjectOptions, type ProjectState, type Shown } from "./pipeline.js";
export { boardPanels, hasMotion, type Panel } from "./board.js";
export { evenFrames, tellingFrames } from "./board/telling.js";
export { tile, type Room, type Tiling } from "./board/tiles.js";
