/**
 * Videoscript engine: the WebGL2 compositor shared by the preview, the
 * storyboard and the exporter, and the rasterizer that makes its textures. It
 * draws frame recipes from "@videoscript/lang".
 */
export {
  BLEND_FACTORS, ENGINE_VERSION, PASSES, QUALITY_BOARD, QUALITY_FINAL, QUALITY_PLAY, Renderer, finishUniforms, outputSize,
  type FinishUniforms, type LayerTexture, type Quality, type TextureLookup,
} from "./renderer.js";
export { invert3, layerHomography, onScreenScale, quadBounds } from "./math.js";
export { isSoftwareRenderer, type Canvas, type GpuInfo } from "./gl/context.js";
export { createTexture, deleteTexture, type TextureSource } from "./gl/targets.js";
export { MAX_TEXTURE_SIDE, contentBox, contentKey, rasterScale, rasterSize, rasterizeLayer, scaleStep, spill } from "./raster.js";
export { RasterCache } from "./raster-cache.js";
export { Lru } from "./lru.js";
