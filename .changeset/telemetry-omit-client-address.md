---
'@alxia/telemetry': minor
---

`telemetry({ clientAddress: false })` leaves `client.address`, the caller's IP, off the server span, so an application that must not store IPs in traces no longer scrubs it in its own exporter. On by default: nothing changes without the option.
