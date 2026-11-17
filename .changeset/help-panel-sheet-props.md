---
'@alxia/react-router': minor
---

`HelpPanel` takes `sheetProps`, forwarded to the lazily loaded sheet next to `help`, `roles`, `open` and `onOpenChange` (which it cannot override). `HelpPanel` is generic over the sheet's props: `sheetProps` is required when the sheet declares props beyond `HelpPanelSheetProps`, typed by them, and absent otherwise. `HelpPanelProps` is now generic over the sheet's props (`HelpPanelProps<Sheet>`, defaulting to `HelpPanelSheetProps`, so existing code compiles unchanged), and `HelpPanelSheetExtra` and `HelpPanelSheetPropsProp` are exported. No React context of the app is needed to give the sheet data. Fixes [#805](https://github.com/softistx/alxia/issues/805).
