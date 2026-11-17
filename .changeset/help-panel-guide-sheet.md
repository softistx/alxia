---
'@alxia/react-router': minor
---

`@alxia/react-router/help` exports `HelpPanel`, the help button with its sheet loaded on the first open (flows and sheet chunk together, one `onLoadError` and a retry on failure, no double load), and `useGuideRole` with `highestGuideRole`, the picked role and guide URL of a role guide reader. Both are headless: the button, the sheet, the role picker and the PDF reader stay the app's own components. Fixes #802.
