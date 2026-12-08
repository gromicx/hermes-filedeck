# FileDeck for Hermes Desktop

**Work in progress · `0.1.0-alpha.2` candidate · Linux x86-64.** An independent community project, not affiliated with or endorsed by Nous Research. FileDeck adds a dockable file pane; it does not replace the built-in Explorer.

- One or two views for separately granted local folders and configured server workspaces.
- Copy queue with per-file progress, cancel, retry, and conflict handling without overwriting. FileDeck never moves a source as part of a copy.

| Source → destination | Alpha support |
| --- | --- |
| Granted local folder → writable server workspace | Files and folders from the FileDeck list, up to 16 MiB per file |
| OS file manager → writable server workspace | Drop files or folders; does not use a local folder grant |
| Server workspace → writable server workspace | Files and folders on the connected server |
| Server workspace → a local file | Right-click **Download** on a single file up to 16 MiB. Hermes handles saving; the other FileDeck pane is not the destination. |
| Copy directly into a local FileDeck pane | Not available for either server or local sources |
- Rename and recoverable trash for regular files in writable server workspaces; local trash uses the OS integration.

## Installation (isolated test profile)

No Hermes patch, SDK build, or extra permissions are required. Quit the test Desktop before installing. Extract `filedeck-0.1.0-alpha.2.tar` into the isolated Hermes home (the archive contains only `desktop-plugins/hermes-filedeck/` and `plugins/hermes-filedeck/` files). Use an empty target or back up an older FileDeck installation instead of overwriting it. On a remote setup, the UI directory belongs on the Desktop client and the Python plugin directory on the connected server.

1. Point `HERMES_HOME` at the isolated server home for both the CLI and the server process. Run `hermes plugins enable hermes-filedeck`, then configure a test workspace (below).
2. Start the isolated Desktop, open **Capabilities → Plugins**, search for `filedeck`, and enable FileDeck. Open a chat in the **Classic** layout for the dockable FileDeck pane; the new default layout is not covered by this alpha.
3. Choose a local folder using the native picker, or choose a configured server workspace. Use **Show second view** to open a second folder.

To remove FileDeck, disable it in Desktop and run `hermes plugins disable hermes-filedeck` on the server profile. Close the app, remove only the two FileDeck plugin directories, and restart. Leave the workspace directories and their data in place.

### Server workspace

Create `filedeck-workspaces.json` in the test server’s active Hermes home, not inside the plugin directory. Use an existing absolute directory outside the Hermes home, with no symlink components. Replace the example path with your own synthetic test directory. `writable` defaults to `false`.

```json
{
  "roots": [
    {"id": "example", "label": "Example workspace", "path": "/srv/filedeck/example", "writable": true}
  ]
}
```

## Narrow panes

- With the second view enabled, FileDeck shows one folder at a time below 180 CSS px. Use the folder switch below the arrow to change sides. Widen the pane to see both folders and copy between them. The folder locations stay put while switching or resizing.
- Hermes can hide a single tab in automatic tab-strip mode. Use its native **Show tabs** menu entry to reveal it. Hermes controls docking and column sizes.

## One header per folder

- The header names the device (`This device` for a local folder, the workspace name for a server root) and shows the folder path as a trail. Each part of the trail is a button; the current folder is plain text and keeps `aria-current="page"`. Clicking a part only navigates inside the same folder grant or server root.
- A read-only server workspace shows a lock next to its name; the up arrow is disabled at the root of a grant.
- In narrow columns the trail keeps the current folder readable and shrinks the ancestor buttons first; their full names stay in the tooltip.

## Selecting and copying

- Ctrl/Cmd-click adds or removes single rows; Shift-click selects the contiguous range from the last clicked row (add Ctrl/Cmd to merge it into the current selection). A plain click clears the selection and keeps the single-row actions.
- While rows are selected, the line below the list shows the count and the visible destination, for example `3 selected · Copy to Team workspace / Tickets`. When the destination is hidden, read-only or lacks a transfer path, the same line names that reason instead.
- Ctrl/Cmd+Enter copies the selection into the visible other folder; drag and the context menu use exactly the same destination check. No extra copy button and no checkboxes.

## Limits

- Copy, not move between server folders. Directory batches are not atomic and completed copies are not undone by cancel.
- Up to eight active transfers; folder drops are limited to 500 entries and 12 levels. No transfer resume.
- The stock candidate targets unmodified Hermes Desktop 1.0.0 on Linux x86-64. Other operating systems and display setups are not covered by this acceptance run.

[Changelog](CHANGELOG.md) · [MIT License](LICENSE)