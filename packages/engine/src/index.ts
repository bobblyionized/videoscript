/**
 * Videoscript engine: the WebGL2 compositor shared by the preview, the
 * storyboard and the exporter. It draws frame recipes from "@videoscript/lang".
 */
export {
  BLEND_FACTORS, ENGINE_VERSION, PASSES, QUALITY_BOARD, QUALITY_FINAL, QUALITY_PLAY, Renderer, finishUniforms, outputSize,
  type FinishUniforms, type LayerTexture, type Quality, type TextureLookup,
} from "./renderer.js";
export { invert3, layerHomography, onScreenScale, quadBounds } from "./math.js";
export { isSoftwareRenderer, type Canvas, type GpuInfo } from "./gl/context.js";
export { createTexture, deleteTexture, type TextureSource } from "./gl/targets.js";
