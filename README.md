# PALE SPIRE

A 2.5D matte graphic-novel tactical roguelike browser game. Climb a 6-floor branching spire with three distinct heroes (**Bram**, **Lyra**, **Sola**), exploit **Physical**, **Magic**, and **True Damage** against **Armor** and **MR**, harvest **Saltglass (`◆`)** from defeated monsters to gear up at **The Salt-Ledger Exchange**, and click any status or stat badge on the battlefield to inspect exact damage formulas.

## Play Online (GitHub Pages — Free & Auto-Updated)
**[https://ahhossain.github.io/pale-spire/](https://ahhossain.github.io/pale-spire/)**

Every push to `main` updates the live browser version automatically—just refresh your tab.

## Play Locally with 1-Click Auto-Pull
Clone once:
```bash
git clone https://github.com/ahhossain/pale-spire.git
cd pale-spire
```

Then whenever you want to pull the latest `main` build and launch full-screen in your browser:
- **macOS / Linux**: `./play.sh` (or `./play.sh --serve` to run a local dev server for modular `index.html`)
- **Windows**: Double-click `play.bat`

## Project Structure
- `index.html`, `styles.css`, `icons.js`, `data.js`, `game.js` — Modular game source (served directly by GitHub Pages)
- `assets/sprites/` — Transparent matte WebP character sprites, portraits, and plateau backdrop
- `pale_spire_standalone.html` — Single-file self-contained offline build (regenerated via `python3 scripts/bundle.py`)
- `play.sh` / `play.bat` — Auto-pull & launch scripts
