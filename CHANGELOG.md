# Changelog

## 0.1.0-alpha.2 — candidate

- Aligned device, path, filter and list controls across both panes. The second view can be hidden or restored from the device row.
- Multi-select shows the currently visible copy destination, including subfolders. Drag and keyboard copy use the same rules for hidden or read-only destinations.
- Uses only the public SDK on unmodified Hermes Desktop. Native **Show tabs** reveals a hidden single tab.
- Local list uploads use the granted folder’s public binary read API (16 MiB per file); external file and folder drops and server-to-server copies remain available. No direct copies into local FileDeck folders. Right-click **Download** saves one server file up to 16 MiB through Hermes Desktop's standard download handling.
- Folder copies prepare directory trees under the visible destination and keep empty folders. Existing files are never overwritten by a copy.
- Plugin-only archive for isolated installation; no Hermes binaries or SDK patch shipped.

## 0.1.0-alpha.1

- Initial Linux alpha: dockable FileDeck pane, local folder grants and authenticated server workspaces.
- File actions and transfer queue with per-file progress, cancellation, retry and conflict handling.
- File and folder drop, file paste and preservation of empty directories with the experimental SDK.
- The embedded server manifest uses version `0.1.0`.
