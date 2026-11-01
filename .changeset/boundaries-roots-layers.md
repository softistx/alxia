---
'@alxia/modules': minor
---

`assertBoundaries` takes a config object as its second argument: `roots` (each folder with its own `surface`), `layers` (an ordered list in which a lower layer may not import a higher one) and `aliases` (`{ '@/': 'src/' }`, followed like relative imports). Each violation names the rule it breaks, `layer "src/kernel" may not import layer "src/modules"` for a layer. The glob form is unchanged. `boundaryViolations` accepts the same options with absolute paths; `BoundaryConfig`, `BoundaryRoot` and `BoundaryCheck` are exported.
