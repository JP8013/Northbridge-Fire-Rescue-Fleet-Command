# Northbridge Fire-Rescue — Fleet Command

A municipal fire & EMS fleet management simulation built in modular React with custom inline CAD side-profile SVG apparatus diagrams.

## Key Features

- **Stations & Fleet Management (`Station View` & `Fleet Timeline`)** — Manage 3 active fire stations plus the Municipal Reserve Lot, bay upgrades & expansions, NFPA lifecycle tracking (`0–20y` Fire / `0–10y` EMS), lease payoff countdowns, `Plan Replacement` shortcuts, and a permanent **Retired & Decommissioned Fleet** archive.
- **Custom CAD Livery Studio** — Independent **Fire Apparatus** and **EMS / Ambulances** livery schemes with two-tone splits, 8 stripe patterns + outlines, customizable rear safety chevrons, cab front-corner hash marks, auto unit-number badges with selectable placement & style, custom color pickers, and per-truck overrides.
- **Procurement, OEM Standardization & Multi-Unit Checkout** — 3-step Custom OEM Spec Builder (`1–4` unit fire checkout with auto-callsigns & per-unit station assignment), Fire OEM Brand Loyalty Tiers (PM savings, OEM discounts, `+3 ISO`, faster shop repairs), 5% Multi-Unit & Same-Month Brand Bundle stacking, and a 10-Town Regional Used & Stock Demo Market.
- **Monthly Call Volumes, Per-Truck Runs & 5-Truck Major Incidents** — Seasonal station call profiles, station-weighted wear/mileage, realistic multi-company co-response run counters, and cooldown-paced 5-truck department alarms with Specialty Rig Bonuses and Mutual Aid fees.
- **Chief's Desk & 15 Interactive Decisions** — Cooldown-paced regional, OEM, union, weather, and Town Hall dilemmas with active temporary modifiers (`On Loan`, Supply Crunch, Price Lock Retainer, Regional Equipment Co-Op, Deferred Recalls) and a chronological Decision History Ledger.
- **Town Hall, Budget & Portable Save/Load** — Capital directives, zoning expansion permits, FEMA AFG grants, capital bond referendums, municipal leases, browser auto-save, portable Save Codes, and `.json` backup import/export.

## Project Structure

```text
northbridge-fire-rescue/
├── index.html                   # Entry page (Tailwind + React importmap + zero-build loader)
├── dev-loader.js                # Zero-build browser ES-module JSX loader (works on GitHub Pages)
├── serve.rb                     # Built-in macOS Ruby static server (no Node.js required)
├── package.json & vite.config.js
└── src/
    ├── main.jsx & App.jsx
    ├── data/
    │   ├── apparatus.js         # OEM models, spec options & breakdown catalog
    │   ├── constants.js         # Months, storage key & initial log
    │   ├── initialFleet.js      # Starting 8-rig roster with seeded lifetime runs
    │   ├── liveries.js          # Livery presets & 10-Town Regional Department pool
    │   └── stations.js          # Stations, call/wear profiles, projects & Town Directives
    ├── utils/
    │   ├── decisions.js         # 15 context-filtered Chief Decisions engine
    │   ├── fleet.js             # Capacity/batch validation, quotes, leases & ISO analytics
    │   ├── format.js            # Currency & category helpers
    │   ├── incidents.js         # Monthly calls, co-response runs & 5-truck Major Incidents
    │   ├── market.js            # Used Municipal & Stock Demo listing generator
    │   ├── saveSystem.js        # Base64 / JSON save-code helpers
    │   ├── simulation.js        # Monthly simulation engine
    │   └── standardization.js   # Fire OEM Brand Loyalty & callsign incrementing
    └── components/
        ├── ApparatusSVG.jsx     # Side-profile CAD apparatus renderer
        ├── ChiefsDeskTab.jsx    # Pending decisions, active effects & decision ledger
        ├── DecisionModal.jsx    # Interactive Chief's Desk modal
        ├── FinanceTab.jsx       # Directives, permits, budget, PM, bonds, grants & ISO
        ├── FleetTimelineView.jsx# Master NFPA lifecycle timeline & Retired Fleet Archive
        ├── Header.jsx           # Sticky command bar & navigation tabs
        ├── Icons.jsx            # Self-contained inline SVG icon set
        ├── LiveryModal.jsx      # Tabbed Fire/EMS Department Livery Studio
        ├── ProcurementTab.jsx   # OEM Standardization, 3-step Spec Builder & Used Market
        ├── SaveModal.jsx        # Save, load, backup & career reset modal
        ├── StationModal.jsx     # Bay upgrades, expansions & quick relocation modal
        ├── StationsTab.jsx      # Station View / Fleet Timeline toggle & Major Incident banner
        ├── Toast.jsx            # Toast notifications
        └── UnitModal.jsx        # Individual truck inspection, runs, shop & livery editor
```

## Running Locally & Deploying

### Option 1: GitHub Pages (Zero Build Step)
Push this repository to GitHub and enable **Settings → Pages → Deploy from a branch (`main` / `/ (root)`)**. Because `index.html` uses relative paths and `dev-loader.js` transpiles JSX modules in the browser, it runs live on GitHub Pages out of the box.

### Option 2: Run Locally on macOS (No Node.js Needed)
```bash
ruby serve.rb
```
Then open `http://127.0.0.1:4173` in your browser.

### Option 3: Run Locally with Python
```bash
python3 -m http.server 4173
```
Then open `http://127.0.0.1:4173` in your browser.
