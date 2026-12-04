---
'@softistx/alxia-react-router': patch
---

Fix `twaManifest` leaving the Android navigation bar light in dark mode. It now emits `navigationColorDark` and `navigationDividerColorDark` from `themeColorDark`, or from the web manifest's `user_preferences.color_scheme_dark.theme_color`, and always emits `navigationDividerColor` equal to `navigationColor`.
