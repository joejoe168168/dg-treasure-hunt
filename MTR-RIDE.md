# MTR ride

Choose a station at any existing MTR entrance. The ride shows boarding, door closing, the next stop and arrival; the hunt clock and movement pause until the ride ends. **Skip animation** keeps the destination. **Stay here** and Escape cancel without moving the player or granting a stamp. There is no separate Admiralty destination: it is shown only as an intermediate stop between Tsim Sha Tsui and Central.

The scene is drawn in CSS, with no downloaded photographs, logos or textures. Its safety line, tiled station motifs and in-car route strip are illustrative. The stop order follows MTR’s [Tsuen Wan Line list](https://www.mtr.com.hk/en/corporate/operations/route_twl.html) and [system map](https://www.mtr.com.hk/en/customer/services/system_map.html).

The door chime, rail rumble and arrival cue are original Web Audio synthesis in `js/systems/mtr-audio.js`. No SoundCloud stream, copied announcement, audio sample or third-party player is included. The ride uses the game’s effects volume, and the in-ride sound toggle is retained for the rest of the page session. The game and system reduced-motion settings both disable the scene’s moving art; captions and route progress remain available.

Run `node mtr-ride-browser.mjs` to verify the entry point using local Chrome or Edge. It listens only on loopback (default `8714`, override with `DG_MTR_QA_PORT`), blocks outside browser requests, and saves desktop and touch screenshots in `test-artifacts/`.
