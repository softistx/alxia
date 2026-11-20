# Calendar days in a time zone

A server's "today" is its own. An app whose tenants each have a `timeZone` (an IANA name such as
`Europe/Paris`) needs the day as the tenant lives it. `@softistx/alxia` exports two helpers for it.

```ts
// file: src/days.ts
import { dayIn, startOfDayIn } from '@softistx/alxia';

const now = new Date('2026-03-01T12:00:00Z');

export const utcDay = now.toISOString().slice(0, 10); // '2026-03-01'
export const auckland = dayIn('Pacific/Auckland', now); // '2026-03-02', already tomorrow there
export const losAngeles = dayIn('America/Los_Angeles', now); // '2026-03-01'
export const since = startOfDayIn('America/Los_Angeles', now); // 2026-03-01T08:00:00.000Z
```

## `dayIn(timeZone, now?)`

The calendar day `now` (default: the current time) falls on in `timeZone`, as `YYYY-MM-DD`.

## `startOfDayIn(timeZone, now?)`

The instant the day `now` falls on began in `timeZone`: its local midnight, as a `Date`. Use it as the
lower bound of "today's rows" (`createdAt >= startOfDayIn(zone)`).

### Days the clocks change

The offset at `now` can differ from the one at midnight (a clock change happened in between), so
`startOfDayIn` reads the offset a second time at the first estimate of midnight. On
2026-03-08 in `America/New_York`, whatever the time of day, it answers `2026-03-08T05:00:00.000Z`
(midnight is still EST), and on 2026-11-01 `2026-11-01T04:00:00.000Z` (still EDT).

```ts
// file: src/dst.ts
import { startOfDayIn } from '@softistx/alxia';

export const springForward = startOfDayIn('America/New_York', new Date('2026-03-08T20:00:00Z'));
```

A zone where a day has no midnight (a clock change at 00:00) is not special-cased: the result is the
first instant the zone's wall clock reads that day.

## Errors

An unknown zone name makes `Intl.DateTimeFormat` throw a `RangeError` (`Invalid time zone specified`).
Validate the zone where it is stored, not where it is read.
