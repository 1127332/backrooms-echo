# Third-party assets and licenses

## Level ! chase sprite

- **Asset**: `fly.png` from *Animated Creepy Ghost Sprite* by **ZaninDevelopers**
- **Source**: <https://opengameart.org/content/animated-creepy-ghost-sprite> (page fetched 2026-12-31)
- **Downloaded pack**: `dark_ghost_enemy.zip` → `Dark Ghost Spritesheets/fly.png`
- **License**: **CC0 1.0 Universal** (public-domain dedication). The author's page states: “This work is licensed under CC0; you do not have to credit me or ask for my permission to use it. You can freely edit and redistribute it. You can resell it freely, even for commercial purposes.”
- **How used**: only the 4-frame `fly.png` sheet is used in the WebGL Level ! chase; the embedded copy is `src/chase-sprite-data.js` (data URL), the original is preserved as `assets/thirdparty/dark_ghost_fly.png`. No other frames or portrait were shipped. It is rendered as a billboard sheet (4 × 640 px frames) on non-Smiler pursuers in Level !.
- **Local changes**: none to the pixels; runtime UV frame selection, transparency, billboard scale and tint are done in code.

Original asset SHA-256 (fly.png): `50c2c3b4229f4a91d7506686b61a76937ce4b83821da86730f9638fca7246587`.

No other third-party art/audio/font files are bundled. Runtime code dependencies remain Three.js (MIT) and ws (MIT); see package metadata for build tooling.
