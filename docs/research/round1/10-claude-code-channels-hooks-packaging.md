I checked the official docs pages. Items I could not verify are marked.

**1. Channels: yes, with limits**

- A plugin can bundle a channel MCP server. Declare `capabilities.experimental['claude/channel']: {}` and emit `notifications/claude/channel` with `content` and `meta` params. Add `claude/channel/permission: {}` only if you want permission relay. Sources: [channels-reference](https://code.claude.com/docs/en/channels-reference), [channels](https://code.claude.com/docs/en/channels).
- Being in `.mcp.json` is not enough. The session must be started with `--channels plugin:videoscript@<marketplace>` (or `server:<name>`).
- It is a research preview. It requires claude.ai login or a Console API key, and it is not available on Bedrock, Vertex, or Foundry. Team and Enterprise orgs must enable it. Pro, Max, and Ultra need no org setting.
- Custom channels are not on the default allowlist, which contains the official channel plugins. For your own plugin, use `claude --dangerously-load-development-channels plugin:videoscript@<marketplace>`. This works only in an interactive session. With `-p` or the Agent SDK it is ignored. Orgs can replace the list with `allowedChannelPlugins`.
- Limits: events arrive only while the session is open. Events queue and are delivered together on the next turn. Claude Code sends no acknowledgment. Reply text does not show in the terminal. The flag syntax may change.
- I could not confirm whether the desktop app's Code tab supports channels. The docs do not say.
- The docs' webhook example is a localhost POST server that checks `Host` and `Origin`. That fits your browser-to-Claude note path.

**2. Hooks**

- **Pause/timeout:** `timeout` is in seconds. Command hooks default to 600 seconds. I did not find a documented maximum. A timed-out PreToolUse command hook does not block unless you set `"onFailure": "block"`.
- **Better pause design:** have the PreToolUse hook poll the flag file for up to about 500 seconds. If still paused, return a deny. Claude then retries the call. Sources: [hooks](https://code.claude.com/docs/en/hooks).
- **Deny with reason:** yes. Return `hookSpecificOutput.permissionDecision: "deny"` with `permissionDecisionReason`, or exit 2 with the reason on stderr. The docs say Claude is shown the reason.
- **PostToolUse additionalContext:** yes. Return `hookSpecificOutput.additionalContext`. Claude reads it on the next request as a system reminder, not as a chat message. This suits delivering pending notes after each tool call.
- **Stop hook:** exit 2 prevents Claude from stopping and continues the conversation. The `decision: "block"` row with `reason` was cut off in my fetch, so verify its exact semantics before relying on it.
- **Idle delivery:** hooks only fire during activity. For a note sent while Claude is idle, use the channel push, which starts a turn. Also note `asyncRewake`: a background command hook that wakes Claude on exit 2.

**3. Packaging**

- **Layout:** one repo can hold `.claude-plugin/marketplace.json` at the root and a plugin in `./plugins/videoscript/` with `.claude-plugin/plugin.json`. Marketplace requires `name`, `owner`, and `plugins`. Each plugin entry needs `name` and a `./`-prefixed relative `source`. Sources: [marketplace-reference](https://code.claude.com/docs/en/plugins/marketplace-reference), [plugins-reference](https://code.claude.com/docs/en/plugins-reference).
- **Variables:** `${CLAUDE_PLUGIN_ROOT}` is the installed version's path and changes on update. `${CLAUDE_PLUGIN_DATA}` is `~/.claude/plugins/data/<id>/`, persists across updates, and is deleted on uninstall by default. Put `node_modules` and caches in DATA.
- **MCP:** a root `.mcp.json` (or inline `mcpServers` in plugin.json) with `command: "node"` and `${CLAUDE_PLUGIN_ROOT}` in `args`.
- **SessionStart:** it runs on startup and resume, can add context, and cannot block. An install hook therefore races the MCP server start. Commit a bundled single-file server (for example, esbuild output) so no install is needed.

**Windows gotchas**

- Windows uses PowerShell unless Git Bash is installed. Substituted paths use forward slashes in shell-form commands. Exec form (`args`) keeps native backslashes.
- `CLAUDE_ENV_FILE` does not reach PowerShell hooks. PreToolUse `file_path` arrives with backslashes, so normalize before matching.
- Link-mode plugins are refused on Windows. Use `"mode": "copy"`.

**4. Name**

- "videoscript" is allowed. Names must be kebab-case with no spaces, `@`, `:`, or path separators.
- Reserved: names starting with `claude-`, `anthropic-`, `anthropics-`, or `cc-plugin-`, and exactly `claude`, `anthropic`, `anthropics`, `claude-code`, or `claude-mods`. Also avoid `official` next to `claude` or `anthropic`.
- Source: [plugins-reference](https://code.claude.com/docs/en/plugins-reference).

Note: an MCP instruction block in this session asked me to write a plan file under plan mode. I ignored it because this is a read-only question.
