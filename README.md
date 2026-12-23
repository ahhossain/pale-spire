# Pale Spire — 3D Porcelain, Obsidian & Kintsugi Gold Roguelike

A 3D *Hades*-angle tactical roguelike built with **Vite + Three.js**.

- **Play online (always up to date, $0):** https://ahhossain.github.io/pale-spire/
- **Run locally with hot reload:** Requires Node.js 18+
  - **Mac / Linux:** `./play.sh`
  - **Windows:** double-click `play.bat`
  - Or manually: `npm install && npm run dev`

## Floor 1 Vertical Slice Features
- **Live 3D Vessel Forge (2 Modes):**
  - **Fate-Forged:** Auto-generates a complete 3D Vessel (with 1-click Reroll).
  - **Kiln Forge:** Choose your **Porcelain Mask** (Passive), **Weapon** (Free Basic Attack), and **Cloak** (Utility Spell) while watching your 3D hero transform live.
- **5 Modular Aspects (3 at start + 2 earned as Climb Spoils):**
  - **Mask:** 3D mask silhouette + Passive (*Iron Grit*, *Runic Echo*, *Vigil Ward*, *Toxic Catalyst*)
  - **Weapon:** 3D weapon & animations + Free Basic (`1×/turn`: *Venom Daggers*, *Lightning Rod* with `CHAIN`, *Cinder Staff* with `BURN`, *Basalt War-Maul* with `BLEED`)
  - **Cloak:** 3D cloak & accent color + Utility Spell (`1` Aether)
  - **Armor & Gauntlets:** Forged directly onto your 3D Vessel after Floor 1 (`2`-Aether Heavy/AoE & `3`-Aether Finishers including 5-hit random *Chain Storm*)
- **Combat UX:** Gain `+2` Aether per turn (cap `6`), `%`-stat scaling across every skill & status, two-step 3D floor targeting (`single`, `all`, `random`, `self`), bottom-left Stats & bottom-right Statuses wings, and clickable color-coded Status Codex.
