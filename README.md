# DG Treasure Hunt · 女拔香江尋寶記

A 3D educational Hong Kong treasure-hunt web game built with [three.js](https://threejs.org/), centred around **Diocesan Girls' Junior School (拔萃女小學, 1 Jordan Road)** and spanning **four connected real-world Hong Kong districts**:
- **Jordan (佐敦)** — DGJS Campus (1 Jordan Road), Australia Dairy Cafe strip, Temple Street Night Market, Tin Hau Temple, Jordan MTR
- **Yau Ma Tei (油麻地)** — Former Yau Ma Tei Police Station (1922), Wholesale Fruit Market (1913), Red Brick Building, Banyan Square, Yau Ma Tei MTR
- **Tsim Sha Tsui (尖沙咀)** — Clock Tower, Star Ferry Pier, Cultural Centre, Space Museum, HK Museum of Art, The Peninsula, 1881 Heritage, iSQUARE, Chungking Mansions, K11 MUSEA & Victoria Dockside, Harbour City, Kowloon Park & Mosque, St Andrew's Church, Avenue of Stars, TST MTR
- **Central (中環 · Hong Kong Island)** — Board the **Star Ferry** or **MTR Tsuen Wan Line** across Victoria Harbour to explore Central Pier 7, the walkable Hong Kong Observation Wheel, Two IFC, Jardine House, Statue Square & Court of Final Appeal, HSBC Main Building, I.M. Pei's Bank of China Tower, HKCEC, and the green "Ding-Ding" Tramway backed by **Victoria Peak (太平山)**!

## Highlights

1. **5 Playable DGJS Schoolgirl Characters** (drafted with Nano Banana & rendered in 3D):
   - All wear the authentic DGJS summer dress: flat angular pentagonal dark-navy neckline binding, left-chest white patch pocket with chevron navy welt & circular navy `DGS` monogram, tailored short sleeves with navy cuffs, navy waist belt, wide navy skirt hem band, white ankle socks, and black Mary Jane strap shoes.
   - Choose between **Hailey** (Classic Pigtails), **Chloe** (Tall & Sporty), **Sophie** (Petite P1 Junior), **Charlotte** (Cheerful & Round with Braids & Glasses), and **Athena** (Slender P6 Prefect) on the Start Screen or live in Settings!
2. **600 Validated HK Primary Curriculum Questions + Endless Procedural Math**:
   - 🟢 **Easy (P1–P2)** · 🟡 **Medium (P3–P4)** · 🔴 **Hard (P5–P6)** across Maths, English, Chinese, and General Knowledge, with adaptive topic-mastery selection and `1`–`4` keyboard shortcuts.
3. **7 Hong Kong & DGJS Mini-Games (`🎮 小遊戲`)**:
   - 🎵 **DGJS Handbell Choir (`女拔手鈴音樂挑戰`)** — Match the seven colour-coded lanes to Do–Ti with `1`–`7` or the aligned touch keys. Try untimed practice first.
   - 🧋 **HK Street Snack Rush (`街頭小食接接樂`)** — Catch falling egg waffles, egg tarts, curry fishballs, and milk tea in your bamboo basket while dodging chili sauce!
   - 🕵️‍♀️ **HK Landmark Detective (`香江地標神探`)** — Photograph five landmarks in the viewfinder.
   - ⛴️ **Harbour Dash**, 📮 **Postcard Trail**, 🚋 **Ding Ding Tracks** and 🥢 **Dim Sum Pairs**.
   - Five original street tunes shuffle without immediate repeats. The soundtrack pauses during games and rides, leaving their own sounds audible; music mute and volume are preserved.
4. **Live Multiplayer Room Co-op & Race (`👯 多人連線`)**:
   - Enter a shared Room Code (e.g. `DG88`) to see classmates running through Hong Kong in 3D with their chosen character shape, live scores, minimap markers, and wave emotes (`👋`, `🎉`, `💡`) — works zero-latency across browser tabs via `BroadcastChannel` and across Wi-Fi/LAN or Vercel via `/api/room`, plus optional **AI Classmate Bots**!
5. **Morning, Golden Sunset & Neon Night (`🌅 / 🌇 / 🌃`)** + **Interactive 4-District HK Map (`M`)**.

## Keyboard controls

- Walk with **WASD** or the **arrow keys**. Near an object, **Enter** activates the visible action. **Q** cycles overlapping prompts, e.g. the chest and ferry at Tsim Sha Tsui.
- Use **T** to talk to a nearby classmate (including the Handbell Choir classmate). **E** works for other objects, never for classmates.
- **M** opens the map. At DGJS walk up to the blue ring, then **Enter** opens the School Tour. Use the **arrow keys** to choose shuttles, MTR stops or quiz answers, then **Enter**. Quiz answers also accept **1–4**. **Tab** moves between controls.
- **Esc** closes the map or cancels the MTR chooser/ride. On the Star Ferry, **Esc** skips the animation and completes the crossing. On the street, **Esc** pauses and **R** resets the camera.

## DGJS School Tour · 女拔校園遊記

Choose **Map → 拔萃女小學 (DGJS)**, walk up to the blue ring at the school gate, then tap **School Tour** or press **Enter**. Only then does the game fetch the tour. It builds one 3D room at a time on the existing canvas, pauses the street clock and music, and keeps your hunt score and street position unchanged.

- Visit the **Entrance Courtyard** for a sprint, hula hoop or home-time game. The **Middle Garden** has hopscotch and a climbing slide; the **Tree of Life** offers a quiet flower-chime activity.
- Try ball bounces and hula hoop in the **Roof Garden**, race in the **Swimming Pool**, or try basketball, beanbags and sprinting on the **Outdoor Basketball Court**. The **Assembly Hall** has fictional notices and an original music programme.
- Tap the ground, drag or use **WASD / arrows** to walk. Collect each room’s star by walking to it, tapping it or pressing **G**. **V** toggles the camera. **M** / **Places** opens the itinerary. **Page Up / Down** or the side arrows change rooms.
- **1–3** start an activity; **Enter** starts the first when the room has focus. In an activity, **P** pauses and **M** toggles its sound. **Esc** backs out one step. **Exit** returns to the same street spot. Stars and activity checks last for the current hunt only.

These are original game scenes inspired by [public facility photos](js/school/art-sources.md), not a floor plan, real school timetable or live service. The itinerary and activity buttons remain usable if the room’s 3D view becomes unavailable.

## Session Modes

- **Classic Hunt (`經典尋寶`)** — Complete the 16 classic TST & Jordan landmark chests.
- **Grand HK Hunt (`全港大尋寶`)** — Find 30 chests: 25 in Kowloon and 5 on Hong Kong Island. Take the MTR or ferry, then follow the waterfront west from Central Pier 7 to Sun Yat Sen Memorial Park in Sai Ying Pun.
- **Quick Hunt (`十分鐘快線`)** — 3 chests against a 10-minute session countdown.
- **Balanced Practice (`三科練習`)** — 5 chests with one Maths, one English, and one Chinese question each.
- **Free Exploration (`自由探索`)** — Roam all four districts, ride the Star Ferry & MTR, take Polaroids, and play mini-games with no timers or traffic penalties.
- **Teacher Mode (`教師模式`)** — Full hunt without question timers or traffic penalties.

## Run Locally

Node.js 20+ is supported:

```bash
npm install
npm run dev
```

Open `http://localhost:8000/`.

## Verification Commands

```bash
npm run check              # Syntax check, 600-question validation, core/question/leaderboard unit tests
npm run build              # Full check + Vite production bundle
npm test                   # Headless gameplay smoke test
npm run test:keyboard      # Keyboard-only start, conversations, chest/quiz, campus gate, map and transit
npm run test:school        # Real gate, seven rooms, all activity links, local passport, exit and re-entry
npm run test:school -- --production --shots # Last build, with local review screenshots
npm run test:school:games  # Game playthroughs, pauses and layout checks
npm run test:accessibility # Semantic dialogs, focus trap, keyboard & symbolic feedback audit
npm run test:functional    # Full desktop/mobile, mouse/touch/keyboard, modes, pickups, MTR & victory audit
npm run test:performance   # Desktop & mobile FPS, frame-gap, draw-call, geometry & texture budget audit
npm run test:arcade:audio  # Real browser WebAudio: seven games, replay, visibility, music preferences and rides
npm run test:arcade:viewports # Bell lane alignment, controls and game layouts across desktop, phone and tablet
npm run test:startup       # After build: cold desktop/touch, delayed models, retry, soft replay, storage and WebGL
npm run test:startup -- --all-places  # Launch the 18 direct inspection URLs, alternating desktop and touch
npm run test:walk          # After build: 8 s of walking on desktop + touch portrait/landscape (2x CPU throttle)
npm run test:walk -- --photos  # Also walk through the Space Museum ring, verify the live album
npm run test:walk -- --regions # Collision grid + 11 district approaches, 52 prompt positions, 7 photos
npm run test:chests        # Minimap orientation & collider reachability audit
npm run test:visual        # Dress close-up, day/night & mobile touch joystick verification
```
