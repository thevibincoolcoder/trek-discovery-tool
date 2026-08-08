# Find Your Perfect Trek in India

A small, dependency-light React app for choosing a Himalayan or Western Ghats trek.
53 treks, all data local, no external APIs.

Two views:

## Finder

Ten dropdown preferences — difficulty, region, duration, season, budget, altitude, theme,
starting city, fitness level, safety — scored against the catalog with weighted matching, and
the top five treks returned with a plain-language reason for each match.

## The trekking year

A radial chart of the whole catalog. Every trek is one concentric ring, inked only across the
months it is in season and coloured by difficulty. Rings are grouped by mountain system —
Western Ghats innermost, then Eastern Himalaya, then Western Himalaya — and ordered within each
band by when their season opens, so the bands cascade.

The shape it makes is the point. India has no single trekking season:

| Months | Treks in season |
| --- | --- |
| Oct, Nov | 32 |
| May, Jun | 28 |
| Mar, Apr | 26 |
| Dec, Jan, Feb | 24 |
| **Jul, Aug, Sep** | **12** |

The Himalaya open before the monsoon and again after it, leaving a visible gap across the top of
the wheel. The Western Ghats run the opposite calendar — Andharban and Devkund Waterfall are at
their best *in* the rain — so the innermost band stays lit exactly where the outer one goes dark.

Click a month on the rim to dim everything that is shut; click a ring or a row in the list to pin
a trek and read its season window back onto the calendar. Hover previews, clicking pins.

### Notes on the chart

- A trek's in-season months are collapsed into contiguous runs around the 12-month cycle, so a
  Dec–Jan–Feb window draws as one ribbon rather than three.
- An earlier version placed each trek as a single dot at the circular mean of its season. That
  turned out to be the wrong statistic for this data: the most common pattern in the catalog is
  `Summer + Autumn` (15 treks), whose two windows sit on opposite sides of the monsoon and average
  out to nothing. Ribbons show both windows instead of hiding them.
- The chart is presentational for assistive technology. Every trek is reachable as a real button
  in the list beside it, so the ribbons carry no duplicate tab stops.

## Development

```sh
npm install
npm run dev      # vite dev server
npm run build    # production build
npm run preview  # serve the build
```
