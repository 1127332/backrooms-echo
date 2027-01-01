# Third-party assets and licenses

## Level ! horde picture (v1.18)

- **Asset**: one 512×320 pixel-art picture containing all eleven entity families
  (hound, Smiler, Faceling, Partygoer, Skin-stealer, Bacteria, Clump, Watcher,
  Scratcher, Deathmoth, Wretch) in three ranks.
- **Origin**: composed at runtime by `buildHordeSprite()` in `src/textures.js`
  from the game's own procedural entity sprites. No downloaded image, sprite
  sheet, font or audio is used for it.
- **License**: original project art (same license as the rest of the game's
  generated pixels).
- **How used**: the WebGL renderer turns the packed pixels into one
  `CanvasTexture` on a single `level-bang-horde` billboard (4.0 m × 2.5 m) that
  tracks the Level ! pack; the Canvas 2D fallback draws the same packed texture
  as one billboard. Horde monsters do not get individual models. The red-X room
  Smilers still use their own 3D face model.

**Removed in v1.18**: the earlier CC0 ghost sprite `fly.png` from
*Animated Creepy Ghost Sprite* by **ZaninDevelopers** (OpenGameArt) is no longer
used. `src/chase-sprite-data.js` and `assets/thirdparty/dark_ghost_fly.png`
were deleted so the build no longer ships or references that asset.

## Level ! music (user-supplied)

- **Asset**: `Level!音乐.mp3`, supplied by the project owner from `C:\Users\ZhuanZ1\Desktop\Level!音乐.mp3` on 2027-01-01.
- **Bundled copy**: `assets/level-bang.mp3` (byte-identical, 8,022,779 bytes).
- **SHA-256**: `e2b0acd3ed85f60f2eee7ed1475b4398bb718524cf97dd94935eec9d11ebc541`.
- **Format**: MP3, stereo, 44.1 kHz, 320 kbps, 200.517 s. Vite emits it as a content-hashed standalone asset (`assets/level-bang-<hash>.mp3`) that the web build loads lazily only when Level ! starts. `scripts/build-single.mjs` embeds the same bytes as a data URL inside the offline `play.html` / `后室回声_双击即玩.html` copies so single-file offline play still needs no network.
- **Rights**: this is a user-provided track, not an asset extracted from the Bilibili reference video by the developers. The project owner is responsible for confirming that they have the rights to redistribute it; it is not covered by the project's code license. Remove `assets/level-bang.mp3`, the import in `src/audio.js` and the Level ! music wiring if redistribution is not permitted.
- **Attribution / provenance**: no artist, album or release metadata from the file is assumed. The desktop filename and content are the only source of provenance recorded here.

No other third-party art/audio/font files are bundled. Runtime code dependencies remain Three.js (MIT) and ws (MIT); see package metadata for build tooling.
