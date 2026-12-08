# Experimental Hermes patches for FileDeck

This branch archives the experimental FileDeck plugin that used a custom Hermes Desktop build. For an unmodified official Hermes Desktop, use FileDeck's `main` branch instead. Do not apply these patches to an existing installation or use a production profile for testing.

The plugin files are from the locally tested native-dock trial archive (SHA-256 `f9722b3c20ab94f67448a8ebf880d118b0361f36d7dae5b2688c17bf20d31899`). No binaries, test profiles, or caches are included.

The two patches modify [Nous Research's Hermes Agent](https://github.com/NousResearch/hermes-agent); the upstream [MIT license and copyright notice](LICENSE) apply to the included upstream material. They apply in order to Hermes Agent commit `e04a4ab4bfee575d5913795132c4c6c849997efc` in a separate Hermes source checkout. From that checkout:

```sh
git apply --check /path/to/filedeck/hermes-patches/0001-transfer-sdk.patch
git apply /path/to/filedeck/hermes-patches/0001-transfer-sdk.patch
git apply --check /path/to/filedeck/hermes-patches/0002-native-filedeck-tab.patch
git apply /path/to/filedeck/hermes-patches/0002-native-filedeck-tab.patch
```

1. `0001-transfer-sdk.patch`: binary transfers within explicitly granted folders, including staged writes, recovery, and directory creation.
2. `0002-native-filedeck-tab.patch`: native tab visibility and docking changes for a lone FileDeck pane.

These are historical source patches, not an installer or a drop-in update. A clean rebuild from this archive is not part of this branch split.
