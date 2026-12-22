import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("plugin manifests", () => {
  const marketplace = read(".claude-plugin/marketplace.json");
  const plugin = read("plugin/.claude-plugin/plugin.json");

  it("marketplace lists the plugin under the same name", () => {
    const entry = marketplace.plugins.find((p: { name: string }) => p.name === plugin.name);
    expect(entry).toBeDefined();
    expect(entry.source).toBe("./plugin");
  });

  it("uses a name Claude Code accepts", () => {
    expect(plugin.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(plugin.name).not.toMatch(/^(claude-|anthropic-|anthropics-|cc-plugin-)/);
  });

  it("starts the server for Claude out of the plugin's own folder, with its data folder", () => {
    const { mcpServers } = read("plugin/.mcp.json");
    expect(Object.keys(mcpServers)).toEqual(["videoscript"]);
    const { command, args, ...rest } = mcpServers.videoscript;
    expect([command, args, rest]).toEqual(["node", ["${CLAUDE_PLUGIN_ROOT}/dist/mcp.mjs", "--data", "${CLAUDE_PLUGIN_DATA}"], {}]);
    expect(existsSync(new URL("../plugin/dist/mcp.mjs", import.meta.url))).toBe(true);
  });

  it("has a semver version", () => {
    expect(plugin.version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
  });
});
