import { expect, test } from "vitest";
import { isSoftwareRenderer } from "./context.js";

test("software renderers are recognised by name", () => {
  for (const name of [
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "Google SwiftShader",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "Mesa/X.org, llvmpipe (LLVM 17.0.6, 256 bits)",
    "Software Rasterizer",
    "ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)",
  ]) {
    expect(isSoftwareRenderer(name), name).toBe(true);
  }
});

test("real GPUs are not", () => {
  for (const name of [
    "ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002503) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "Apple M2",
    "",
  ]) {
    expect(isSoftwareRenderer(name), name).toBe(false);
  }
});
