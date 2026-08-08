import React, { useMemo, useState } from "react";
import { treks } from "./treks.js";

/*
 * The Trekking Year
 * -----------------
 * A radial ribbon chart of the whole catalog. Every trek gets one concentric
 * ring, inked only across the months it is actually in season.
 *
 * The point is the shape this makes. India has no single trekking season: the
 * Himalaya open before the monsoon and again after it, leaving a gap at the top
 * of the wheel, while the Western Ghats are at their best *during* the monsoon.
 * Two mountain systems running opposite calendars, visible in one glance.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const SEASON_MONTHS = {
  Winter: [11, 0, 1],
  Spring: [2, 3],
  Summer: [4, 5],
  Monsoon: [6, 7, 8],
  Autumn: [9, 10]
};

const DIFFICULTY_COLOR = {
  Easy: "#5fb08a",
  Moderate: "#e0a262",
  Difficult: "#d9614a"
};

/* Grouped by mountain system, innermost band first. */
const BANDS = [
  { name: "Western Ghats", regions: ["Maharashtra", "Karnataka", "Kerala"] },
  { name: "Eastern Himalaya", regions: ["Sikkim", "Northeast"] },
  { name: "Western Himalaya", regions: ["Himachal", "Uttarakhand", "Kashmir", "Ladakh"] }
];

const SIZE = 760;
const C = SIZE / 2;
const RING_INNER = 116;
const RING_OUTER = 296;
const BAND_GAP = 9;
const MONTH_RING_INNER = 308;
const MONTH_RING_OUTER = 344;
const TAU = Math.PI * 2;

const pt = (angle, radius) => [C + radius * Math.sin(angle), C - radius * Math.cos(angle)];

/* A stroked arc at a fixed radius — the ribbon for one span of months. */
function arcAt(radius, a0, a1) {
  const [x0, y0] = pt(a0, radius);
  const [x1, y1] = pt(a1, radius);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0} ${y0} A${radius} ${radius} 0 ${large} 1 ${x1} ${y1}`;
}

function annulus(innerR, outerR, a0, a1) {
  const [x0o, y0o] = pt(a0, outerR);
  const [x1o, y1o] = pt(a1, outerR);
  const [x1i, y1i] = pt(a1, innerR);
  const [x0i, y0i] = pt(a0, innerR);
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${x0o} ${y0o} A${outerR} ${outerR} 0 ${large} 1 ${x1o} ${y1o} L${x1i} ${y1i} A${innerR} ${innerR} 0 ${large} 0 ${x0i} ${y0i} Z`;
}

function monthsFor(trek) {
  const months = new Set();
  trek.seasons.forEach((season) => (SEASON_MONTHS[season] ?? []).forEach((m) => months.add(m)));
  return months;
}

/*
 * Collapse a set of months into contiguous runs around the 12-month cycle, so
 * December-January-February draws as one ribbon rather than three.
 */
function seasonRuns(months) {
  if (months.size === 0) return [];
  if (months.size === 12) return [[0, 11]];

  const runs = [];
  for (let m = 0; m < 12; m += 1) {
    /* Start a run only where the previous month is out of season. */
    if (!months.has(m) || months.has((m + 11) % 12)) continue;
    let end = m;
    while (months.has((end + 1) % 12) && (end + 1) % 12 !== m) end += 1;
    runs.push([m, end]);
  }
  return runs;
}

/* Break a trek name across lines so it stays inside the centre disc. */
function wrapName(name, maxChars) {
  const lines = [];
  let current = "";
  name.split(" ").forEach((word) => {
    if (!current) current = word;
    else if (`${current} ${word}`.length <= maxChars) current += ` ${word}`;
    else { lines.push(current); current = word; }
  });
  if (current) lines.push(current);
  return lines;
}

function buildRings() {
  const grouped = BANDS.map((band) => {
    const members = treks
      .filter((trek) => band.regions.includes(trek.region))
      .map((trek) => {
        const months = monthsFor(trek);
        const runs = seasonRuns(months);
        const longest = runs.reduce((best, run) => {
          const len = run[1] - run[0];
          return len > (best[1] - best[0]) ? run : best;
        }, runs[0] ?? [0, 0]);
        return { trek, months, runs, sortKey: longest[0] };
      })
      /* Ordering by where each season window opens makes the bands cascade. */
      .sort((a, b) => a.sortKey - b.sortKey || a.trek.name.localeCompare(b.trek.name));
    return { ...band, members };
  }).filter((band) => band.members.length > 0);

  const total = grouped.reduce((sum, band) => sum + band.members.length, 0);
  const usable = RING_OUTER - RING_INNER - BAND_GAP * (grouped.length - 1);
  const step = usable / total;

  let radius = RING_INNER;
  const rings = [];
  const bandExtents = [];

  grouped.forEach((band, bandIndex) => {
    const start = radius;
    band.members.forEach((member) => {
      rings.push({
        ...member,
        band: band.name,
        radius: radius + step / 2,
        color: DIFFICULTY_COLOR[member.trek.difficulty] ?? "#e0a262"
      });
      radius += step;
    });
    bandExtents.push({ name: band.name, inner: start, outer: radius, count: band.members.length });
    if (bandIndex < grouped.length - 1) radius += BAND_GAP;
  });

  return { rings, bandExtents, thickness: Math.max(step - 1.15, 1.6) };
}

export default function Atlas() {
  const { rings, bandExtents, thickness } = useMemo(buildRings, []);
  const [month, setMonth] = useState(null);
  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null);

  const monthCounts = useMemo(() => {
    const counts = new Array(12).fill(0);
    rings.forEach((ring) => ring.months.forEach((m) => { counts[m] += 1; }));
    return counts;
  }, [rings]);

  const peakCount = Math.max(...monthCounts);
  const quietCount = Math.min(...monthCounts);
  /*
   * A click pins; hovering only previews while nothing is pinned. Without this
   * the panel is unreadable — scrolling the list slides rows under a stationary
   * cursor and the resulting mouseenter silently replaces what you just chose.
   * The chart still follows the pointer so the ring/row link stays obvious.
   */
  const activeName = selected ?? hovered;
  const activeRing = rings.find((ring) => ring.trek.name === activeName) ?? null;
  const highlightName = hovered ?? selected;

  const inSeason = useMemo(() => {
    const list = month === null ? rings : rings.filter((ring) => ring.months.has(month));
    return [...list].sort((a, b) => a.trek.name.localeCompare(b.trek.name));
  }, [rings, month]);

  const toggleMonth = (m) => setMonth((cur) => (cur === m ? null : m));
  const toggleTrek = (name) => setSelected((cur) => (cur === name ? null : name));

  return (
    <section className="atlas" aria-label="The trekking year: a radial chart of every trek's season">
      <div className="atlasIntro">
        <p className="eyebrow">The trekking year</p>
        <h2>India does not have one trekking season</h2>
        <p className="atlasLede">
          Every trek in the catalog is one ring, inked across the months it is in season and
          coloured by difficulty. The Himalaya open before the monsoon and again after it, leaving
          the gap you can see across the top. The Western Ghats do the exact opposite &mdash; they
          are at their best <em>in</em> the rain. Pick a month, or any ring, to read it closely.
        </p>
      </div>

      <div className="atlasBody">
        <div className="atlasStage">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="wheel" role="img"
               aria-label={`Radial chart of ${rings.length} treks. Peak month has ${peakCount} treks in season, quietest has ${quietCount}.`}>
            <defs>
              <radialGradient id="sky" cx="50%" cy="42%" r="62%">
                <stop offset="0%" stopColor="#1b4a45" />
                <stop offset="62%" stopColor="#11332f" />
                <stop offset="100%" stopColor="#0a2422" />
              </radialGradient>
            </defs>

            <circle cx={C} cy={C} r={MONTH_RING_OUTER} fill="url(#sky)" />

            {/* Month spokes, so a ribbon's start and end can be read off the rim */}
            {MONTHS.map((label, m) => {
              const [x, y] = pt((m / 12) * TAU, MONTH_RING_INNER);
              const [ix, iy] = pt((m / 12) * TAU, RING_INNER - 8);
              return <line key={`spoke-${label}`} x1={ix} y1={iy} x2={x} y2={y}
                           stroke="rgba(226,240,231,0.09)" strokeWidth="1" />;
            })}

            {/* Ribbons */}
            {rings.map((ring) => {
              const lit = month === null || ring.months.has(month);
              const isActive = highlightName === ring.trek.name;
              const width = isActive ? thickness + 2.6 : thickness;
              return (
                /*
                 * Presentational on purpose: every trek is already reachable as a
                 * real button in the list beside the chart, so giving each ribbon
                 * its own tab stop would add 53 duplicates with identical names.
                 */
                <g key={ring.trek.name}
                   className="ribbon"
                   aria-hidden="true"
                   opacity={lit ? 1 : 0.14}
                   onMouseEnter={() => setHovered(ring.trek.name)}
                   onMouseLeave={() => setHovered(null)}
                   onClick={() => toggleTrek(ring.trek.name)}>
                  {ring.runs.map(([start, end]) => {
                    const a0 = (start / 12) * TAU + 0.008;
                    const a1 = ((end + 1) / 12) * TAU - 0.008;
                    const span = a1 > a0 ? a1 : a1 + TAU;
                    return (
                      <g key={`${ring.trek.name}-${start}`}>
                        {/* Invisible fat stroke so thin ribbons stay easy to hit */}
                        <path d={arcAt(ring.radius, a0, span)} stroke="transparent"
                              strokeWidth={Math.max(thickness + 5, 9)} fill="none" />
                        <path d={arcAt(ring.radius, a0, span)} stroke={ring.color}
                              strokeWidth={width} strokeLinecap="round" fill="none" />
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Band dividers */}
            {bandExtents.slice(0, -1).map((band) => (
              <circle key={`div-${band.name}`} cx={C} cy={C} r={band.outer + BAND_GAP / 2}
                      fill="none" stroke="rgba(226,240,231,0.16)" strokeWidth="1" strokeDasharray="2 6" />
            ))}

            {/* Month ring — weight shows how many treks are in season */}
            {MONTHS.map((label, m) => {
              const a0 = (m / 12) * TAU + 0.005;
              const a1 = ((m + 1) / 12) * TAU - 0.005;
              const heat = (monthCounts[m] - quietCount) / Math.max(peakCount - quietCount, 1);
              const active = month === m;
              const [lx, ly] = pt(((m + 0.5) / 12) * TAU, (MONTH_RING_INNER + MONTH_RING_OUTER) / 2);
              return (
                <g key={label} className="monthSector" role="button" tabIndex={0}
                   aria-pressed={active}
                   aria-label={`${MONTH_FULL[m]}: ${monthCounts[m]} treks in season`}
                   onClick={() => toggleMonth(m)}
                   onKeyDown={(event) => {
                     if (event.key === "Enter" || event.key === " ") {
                       event.preventDefault();
                       toggleMonth(m);
                     }
                   }}>
                  <path d={annulus(MONTH_RING_INNER, MONTH_RING_OUTER, a0, a1)}
                        fill={active ? "#e0a262" : `rgba(95,176,138,${0.12 + heat * 0.58})`}
                        stroke={active ? "#f3d3ae" : "rgba(226,240,231,0.14)"}
                        strokeWidth={active ? 1.5 : 1} />
                  <text x={lx} y={ly - 1} className={`monthLabel${active ? " isActive" : ""}`}>
                    {label.toUpperCase()}
                  </text>
                  <text x={lx} y={ly + 13} className={`monthCount${active ? " isActive" : ""}`}>
                    {monthCounts[m]}
                  </text>
                </g>
              );
            })}

            {/* Centre readout, on its own ground so it never fights the inner rings */}
            <g pointerEvents="none">
            <circle cx={C} cy={C} r={RING_INNER - 7} fill="#0e2f2c" opacity="0.94" />
            {activeRing ? (
              <>
                {(() => {
                  const lines = wrapName(activeRing.trek.name, 16);
                  const top = C - (lines.length * 21 + 42) / 2;
                  return (
                    <>
                      {lines.map((line, i) => (
                        <text key={line} x={C} y={top + 16 + i * 21} className="centreName">{line}</text>
                      ))}
                      <text x={C} y={top + lines.length * 21 + 20} className="centreLabel">
                        {activeRing.trek.state}
                      </text>
                      <text x={C} y={top + lines.length * 21 + 40} className="centreSeasons">
                        {activeRing.trek.seasons.join(" · ")}
                      </text>
                    </>
                  );
                })()}
              </>
            ) : (
              <>
                <text x={C} y={C + 2} className="centreValue">
                  {month === null ? rings.length : monthCounts[month]}
                </text>
                <text x={C} y={C + 26} className="centreLabel">
                  {month === null ? "treks mapped" : `in season in ${MONTH_FULL[month]}`}
                </text>
              </>
            )}
            </g>
          </svg>

          <div className="atlasLegend">
            <div className="legendGroup">
              <span className="legendTitle">Difficulty</span>
              {Object.entries(DIFFICULTY_COLOR).map(([label, color]) => (
                <span className="legendItem" key={label}>
                  <i style={{ background: color }} />{label}
                </span>
              ))}
            </div>
            <div className="legendGroup">
              <span className="legendTitle">Bands, inner to outer</span>
              {bandExtents.map((band) => (
                <span className="legendItem" key={band.name}>
                  {band.name} <b>{band.count}</b>
                </span>
              ))}
            </div>
            {(month !== null || selected) && (
              <button className="resetButton" onClick={() => { setMonth(null); setSelected(null); }}>
                Clear selection
              </button>
            )}
          </div>
        </div>

        <aside className="atlasPanel">
          {activeRing ? (
            <article className="atlasDetail" style={{ borderTopColor: activeRing.color }}>
              <div className="detailHead">
                <h3>{activeRing.trek.name}</h3>
                {selected === activeRing.trek.name && (
                  <button className="pinBadge" onClick={() => setSelected(null)}
                          title="Unpin this trek">pinned &times;</button>
                )}
              </div>
              <p className="location">{activeRing.trek.state} &middot; {activeRing.band}</p>
              <p className="description">{activeRing.trek.description}</p>
              <dl className="metaGrid">
                <div><dt>Difficulty</dt><dd>{activeRing.trek.difficulty}</dd></div>
                <div><dt>Duration</dt><dd>{activeRing.trek.duration}</dd></div>
                <div><dt>Altitude</dt><dd>{activeRing.trek.altitude}</dd></div>
                <div><dt>Budget</dt><dd>{activeRing.trek.budget}</dd></div>
                <div><dt>Fitness</dt><dd>{activeRing.trek.fitnessLevel}</dd></div>
                <div><dt>Start</dt><dd>{activeRing.trek.startingCity}</dd></div>
              </dl>
              <div className="monthStrip" aria-label="Months this trek is in season">
                {MONTHS.map((label, m) => (
                  <span key={label}
                        className={`pip${activeRing.months.has(m) ? " isOn" : ""}`}
                        style={activeRing.months.has(m) ? { background: activeRing.color } : undefined}
                        title={MONTH_FULL[m]}>
                    {label[0]}
                  </span>
                ))}
              </div>
              <div className="tags">
                {activeRing.trek.themes.map((theme) => <span key={theme}>{theme}</span>)}
              </div>
            </article>
          ) : (
            <div className="atlasHint">
              <strong>Read the wheel</strong>
              <p>
                The rim runs January to December clockwise, and each month arc carries the number of
                treks in season &mdash; deepest in <b>{MONTH_FULL[monthCounts.indexOf(peakCount)]}</b>,
                thinnest in <b>{MONTH_FULL[monthCounts.indexOf(quietCount)]}</b>.
              </p>
              <p>
                Rings are grouped by mountain system and ordered by when their season opens, so each
                band cascades. Hover a ring for its details; pick a month to dim everything shut.
              </p>
            </div>
          )}

          <div className="atlasList">
            <div className="atlasListHead">
              <h4>{month === null ? "All treks" : `In season in ${MONTH_FULL[month]}`}</h4>
              <span>{inSeason.length}</span>
            </div>
            <ul>
              {inSeason.map((ring) => (
                <li key={ring.trek.name}>
                  <button
                    className={`atlasListItem${selected === ring.trek.name ? " isSelected" : ""}`}
                    onMouseEnter={() => setHovered(ring.trek.name)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => toggleTrek(ring.trek.name)}
                  >
                    <i style={{ background: ring.color }} />
                    <span className="itemName">{ring.trek.name}</span>
                    <span className="itemMeta">{ring.trek.state}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}
