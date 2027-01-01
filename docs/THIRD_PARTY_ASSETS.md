# Third-party assets and licenses

## Level ! chase sprite

- **Asset**: `fly.png` from *Animated Creepy Ghost Sprite* by **ZaninDevelopers**
- **Source**: <https://opengameart.org/content/animated-creepy-ghost-sprite> (page fetched 2026-12-31)
- **Downloaded pack**: `dark_ghost_enemy.zip` → `Dark Ghost Spritesheets/fly.png`
- **License**: **CC0 1.0 Universal** (public-domain dedication). The author's page states: “This work is licensed under CC0; you do not have to credit me or ask for my permission to use it. You can freely edit and redistribute it. You can resell it freely, even for commercial purposes.”
- **How used**: only the 4-frame `fly.png` sheet is used in the WebGL Level ! chase; the embedded copy is `src/chase-sprite-data.js` (data URL), the original is preserved as `assets/thirdparty/dark_ghost_fly.png`. No other frames or portrait were shipped. It is rendered as a billboard sheet (4 × 640 px frames) on non-Smiler pursuers in Level !.
- **Local changes**: none to the pixels; runtime UV frame selection, transparency, billboard scale and tint are done in code.

Original asset SHA-256 (fly.png): `50c2c3b4229f4a91d7506686b61a76937ce4b83821da86730f9638fca7246587`.

## Level ! music (user-supplied)

- **Asset**: `Level!音乐.mp3`, supplied by the project owner from `C:\Users\ZhuanZ1\Desktop\Level!音乐.mp3` on 2027-01-01.
- **Bundled copy**: `assets/level-bang.mp3` (byte-identical, 8,022,779 bytes).
- **SHA-256**: `e2b0acd3ed85f60f2eee7ed1475b4398bb718524cf97dd94935eec9d11ebc541`.
- **Format**: MP3, stereo, 44.1 kHz, 320 kbps, 200.517 s. Vite emits it as a content-hashed standalone asset (`assets/level-bang-<hash>.mp3`) that the web build loads lazily only when Level ! starts. `scripts/build-single.mjs` embeds the same bytes as a data URL inside the offline `play.html` / `后室回声_双击即玩.html` copies so single-file offline play still needs no network.
- **Rights**: this is a user-provided track, not an asset extracted from the Bilibili reference video by the developers. The project owner is responsible for confirming that they have the rights to redistribute it; it is not covered by the project's code license. Remove `assets/level-bang.mp3`, the import in `src/audio.js` and the Level ! music wiring if redistribution is not permitted.
- **Attribution / provenance**: no artist, album or release metadata from the file is assumed. The desktop filename and content are the only source of provenance recorded here.

No other third-party art/audio/font files are bundled. Runtime code dependencies remain Three.js (MIT) and ws (MIT); see package metadata for build tooling.
