/**
 * Videoscript engine: the WebGL2 compositor shared by the preview, the
 * storyboard and the exporter, the rasterizer that makes its textures, the
 * player that puts them on a page, and the sheets a storyboard is laid out on.
 * It draws frame recipes from "@videoscript/lang".
 *
 * The Worker the player talks to is a module of its own,
 * "@videoscript/engine/worker": a host gives its address to `Player`, and
 * nothing here loads it. The exporter is part of the Worker; a page asks for an
 * export with the messages of protocol.ts. The engine's version alone, for Node code, is
 * "@videoscript/engine/version".
 */
export {
  BLEND_FACTORS, ENGINE_VERSION, PASSES, QUALITY_BOARD, QUALITY_FINAL, QUALITY_PLAY, Renderer, anchored, finishUniforms, outputSize, textureBox,
  type FinishUniforms, type Quality,
} from "./renderer.js";
export type { LayerTexture, SeenIn, TextureLookup } from "./layer-texture.js";
export {
  MAX_BLUR_TAPS, aimHomography, cameraOf, filterReads, invert3, layerHomography, onScreenScale, quadBounds, shiftHomography, shownPart, stretchAt, tapBounds, tapHomographies,
} from "./math.js";
export { isSoftwareRenderer, type Canvas, type GpuInfo } from "./gl/context.js";
export { createTexture, deleteTexture, type TextureSource } from "./gl/targets.js";
export { NV12_COLOUR, Nv12Reader, packedNv12 } from "./gl/nv12.js";
export { avcLevel, encoderConfig, encoderProblem, sizeProblem, type Piece } from "./encoder.js";
export { MAX_TEXTURE_SIDE, contentBox, contentKey, rasterScale, rasterSize, rasterizeLayer, scaleStep, spill } from "./raster.js";
export { RasterCache } from "./raster-cache.js";
export { Lru } from "./lru.js";
export { FONT_WEIGHTS, fontsGeneration, loadFonts } from "./fonts.js";
export {
  LINE_HEIGHT, drawText, fontOf, layoutText, textBox, textInks, textLayout, textSpill,
  type LineMeasure, type TextLayout, type TextLine, type TextMeasurer,
} from "./text.js";
export { AssetPool, MISSING_PREFIX, imagesIn } from "./assets.js";
export { clampFrame, sourceUrl, type ExportJob, type FromWorker, type ToWorker } from "./protocol.js";
export { PANELS_PER_SHEET, composeSheet, composeSheets, panelsOf, planSheets, type PieceFacts, type Sheet, type SheetPlan } from "./board-sheet.js";
export { Player, type PlayerEvent, type PlayerInfo } from "./player.js";
