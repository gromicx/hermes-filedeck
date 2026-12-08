# FileDeck for Hermes Desktop — experimental

**Historical custom-Hermes variant.** For the official unmodified Hermes Desktop, use `main`. See [the two Hermes patches and exact source base](hermes-patches/README.md) before following the older notes below.

**Work in progress · `0.1.0-alpha.1` · Linux test environments only.** An independent community project, not affiliated with or endorsed by Nous Research. FileDeck adds a dockable file pane; it does not replace the built-in Explorer.

- One or two views for separately granted local folders and configured server workspaces.
- Upload/download queue with progress, cancel, retry and conflict handling without overwriting. Drop local files or folders onto a writable workspace; file paste is supported.
- Rename and recoverable trash for regular files in writable server workspaces; local trash uses the OS integration.

## Installation (isolated test profile)

Full transfer and folder functionality was accepted on a Linux development build of Hermes Desktop with experimental chunked file operations and `mkdir`. Stock Hermes is **not** an equivalent runtime. The experimental SDK changes are not shipped here; this snapshot is not a turnkey install for stock Hermes. Older builds use a limited 16 MiB fallback, with no cancellation once a buffered upload starts and no direct download into a folder grant.

With a compatible test build stopped, copy `desktop/plugin.js` to `desktop-plugins/hermes-filedeck/plugin.js` under the desktop client's Hermes home. On the test server, copy `plugin.yaml` and the `dashboard/` directory into `plugins/hermes-filedeck/` under the server profile's Hermes home. Enable the server plugin via the host's plugin controls and restart the isolated server. In the desktop app, rescan and enable FileDeck under **Capabilities → Plugins**. Grant only synthetic local test directories and configure a separate server workspace. See the [workspace configuration](#server-workspace) below. To remove it, disable both halves and take those two plugin directories out of their discovery paths; restart the isolated instances. Leave workspace data in place.

### Server workspace

Create `filedeck-workspaces.json` in the test server’s active Hermes home, not inside the plugin directory. Use an existing absolute directory outside the Hermes home, with no symlink components. Replace the example path with your own synthetic test directory. `writable` defaults to `false`.

```json
{
  "roots": [
    {"id": "example", "label": "Example workspace", "path": "/srv/filedeck/example", "writable": true}
  ]
}
```

## Limits

- Copy, not move between server folders. Directory batches are not atomic and completed copies are not undone by cancel.
- Up to eight active transfers; folder drops are limited to 500 entries and 12 levels. No transfer resume.
- The full alpha was accepted on Linux only. Windows and macOS are not validated.

[Changelog](CHANGELOG.md) · [MIT License](LICENSE)
