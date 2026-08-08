import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { treks } from "./treks.js";
import Atlas from "./atlas.jsx";


const defaultFilters = {
  difficulty: "Any",
  region: "Any",
  duration: "Any",
  season: "Any",
  budget: "Any",
  altitude: "Any",
  theme: "Any",
  startingCity: "Any",
  fitnessLevel: "Any",
  safety: "Any"
};

const filterConfig = [
  { key: "difficulty", label: "Difficulty", options: ["Any", "Easy", "Moderate", "Difficult"] },
  { key: "region", label: "Region", options: ["Any", "Himachal", "Uttarakhand", "Kashmir", "Sikkim", "Maharashtra", "Ladakh", "Karnataka", "Kerala", "Northeast"] },
  { key: "duration", label: "Duration", options: ["Any", "1 day", "2-3 days", "4-6 days", "7+ days"] },
  { key: "season", label: "Best season", options: ["Any", "Summer", "Monsoon", "Winter", "Spring", "Autumn"] },
  { key: "budget", label: "Budget", options: ["Any", "Under ₹5k", "₹5k-₹10k", "₹10k-₹20k", "₹20k+"] },
  { key: "altitude", label: "Altitude", options: ["Any", "Low", "Medium", "High"] },
  { key: "theme", label: "Theme", options: ["Any", "Snow", "Lakes", "Forest", "Meadows", "Beginner-friendly", "Weekend", "Adventure", "Monsoon", "Views", "Spiritual"] },
  { key: "startingCity", label: "Starting city", options: ["Any", "Delhi", "Mumbai", "Pune", "Bangalore", "Chandigarh", "Srinagar", "Leh", "Siliguri", "Guwahati", "Kochi"] },
  { key: "fitnessLevel", label: "Fitness level", options: ["Any", "Beginner", "Regular", "Advanced"] },
  { key: "safety", label: "Safety preference", options: ["Any", "Solo-friendly", "Guide recommended", "Group-only"] }
];

const weights = {
  difficulty: 4,
  season: 4,
  fitnessLevel: 4,
  duration: 4,
  region: 2,
  budget: 2,
  altitude: 2,
  theme: 2,
  startingCity: 2,
  safety: 2
};

const popularDefaults = ["Triund", "Nag Tibba", "Kedarkantha", "Dayara Bugyal", "Chopta Tungnath Chandrashila"];

function isMatch(trek, key, value) {
  if (value === "Any") return true;
  if (key === "season") return trek.seasons.includes(value);
  if (key === "theme") return trek.themes.includes(value);
  return trek[key] === value;
}

function scoreTrek(trek, filters) {
  return Object.entries(filters).reduce((total, [key, value]) => {
    if (value === "Any") return total;
    return total + (isMatch(trek, key, value) ? weights[key] : 0);
  }, 0);
}

function selectedFilterLabels(filters) {
  return Object.entries(filters)
    .filter(([, value]) => value !== "Any")
    .map(([key, value]) => ({ key, value, label: filterConfig.find((item) => item.key === key)?.label ?? key }));
}

function matchReason(trek, filters) {
  const selected = selectedFilterLabels(filters);
  if (selected.length === 0) {
    return "A broadly loved India trek with approachable planning, strong scenery, and beginner-to-regular appeal.";
  }

  const matched = selected.filter(({ key, value }) => isMatch(trek, key, value));
  if (matched.length === 0) {
    return "This is the strongest nearby recommendation from the full catalog, though it does not directly match the selected filters.";
  }

  const topMatches = matched.slice(0, 4).map(({ label, value }) => `${label.toLowerCase()} ${value}`);
  return `Matches ${topMatches.join(", ")}${matched.length > 4 ? ", and more" : ""}.`;
}

function App() {
  const [view, setView] = useState("finder");
  const [filters, setFilters] = useState(defaultFilters);
  const activeFilters = selectedFilterLabels(filters);
  const hasFilters = activeFilters.length > 0;

  const recommendations = useMemo(() => {
    if (!hasFilters) {
      return popularDefaults.map((name) => treks.find((trek) => trek.name === name));
    }

    return [...treks]
      .map((trek) => ({ ...trek, score: scoreTrek(trek, filters) }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [filters, hasFilters]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  return (
    <main>
      <section className="hero">
        <div className="heroContent">
          <p className="eyebrow">India trek discovery</p>
          <h1>Find Your Perfect Trek in India</h1>
          <p className="subtitle">
            Filter by difficulty, season, budget, duration, region, altitude, fitness level, theme, and starting city to find the five treks that fit your trip best.
          </p>
          <div className="heroStats" aria-label="Trek catalog highlights">
            <span><strong>{treks.length}</strong> local treks</span>
            <span><strong>10</strong> filters</span>
            <span><strong>0</strong> external APIs</span>
          </div>
          <nav className="viewSwitch" aria-label="Choose a view">
            <button className={view === "finder" ? "isActive" : ""}
                    aria-pressed={view === "finder"}
                    onClick={() => setView("finder")}>
              Finder
            </button>
            <button className={view === "atlas" ? "isActive" : ""}
                    aria-pressed={view === "atlas"}
                    onClick={() => setView("atlas")}>
              The trekking year
            </button>
          </nav>
        </div>
      </section>

      {view === "atlas" && <Atlas />}

      {view === "finder" && (
      <section className="toolShell" aria-label="Trek recommendation filters and results">
        <div className="filtersPanel">
          <div className="sectionHeader">
            <div>
              <p className="eyebrow">Tune your trip</p>
              <h2>Preferences</h2>
            </div>
            <button className="resetButton" onClick={() => setFilters(defaultFilters)}>Reset filters</button>
          </div>

          <div className="filterGrid">
            {filterConfig.map((filter) => (
              <label className="field" key={filter.key}>
                <span>{filter.label}</span>
                <select value={filters[filter.key]} onChange={(event) => updateFilter(filter.key, event.target.value)}>
                  {filter.options.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="activeFilters" aria-live="polite">
            {hasFilters ? activeFilters.map(({ key, label, value }) => (
              <span className="pill" key={key}>{label}: {value}</span>
            )) : <span className="hint">Choose any preference to personalize your top 5.</span>}
          </div>
        </div>

        <div className="resultsHeader">
          <div>
            <p className="eyebrow">Top matches</p>
            <h2>{hasFilters ? "Recommended treks" : "Popular starter picks"}</h2>
          </div>
          <p>{hasFilters ? "Ranked by weighted match score." : "A balanced set of beginner and moderate favorites."}</p>
        </div>

        <div className="cardsGrid">
          {recommendations.map((trek, index) => (
            <article className="trekCard" key={trek.name}>
              <div className="cardTop">
                <span className="rank">#{index + 1}</span>
                <span className="score">{hasFilters ? `${trek.score} match pts` : "popular"}</span>
              </div>
              <h3>{trek.name}</h3>
              <p className="location">{trek.state} · {trek.region}</p>
              <p className="description">{trek.description}</p>

              <dl className="metaGrid">
                <div><dt>Difficulty</dt><dd>{trek.difficulty}</dd></div>
                <div><dt>Duration</dt><dd>{trek.duration}</dd></div>
                <div><dt>Season</dt><dd>{trek.seasons.join(", ")}</dd></div>
                <div><dt>Budget</dt><dd>{trek.budget}</dd></div>
                <div><dt>Altitude</dt><dd>{trek.altitude}</dd></div>
                <div><dt>Start</dt><dd>{trek.startingCity}</dd></div>
              </dl>

              <div className="tags">
                {trek.themes.map((theme) => <span key={theme}>{theme}</span>)}
              </div>

              <div className="why">
                <strong>Why it matches</strong>
                <p>{matchReason(trek, filters)}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
