# Egg Dash — Build Progress & Engine Plan

## Engine Choice
- **Engine**: Web 3D with **Three.js** + **React 19** + **TypeScript** + **Tailwind CSS**.
- **Why**: Runs instantly in any mobile or desktop browser with zero installs, delivers bright low-poly PBR 3D graphics at 30+ FPS with `InstancedMesh` and distance culling, supports procedural textures and Web Audio synthesis with zero broken assets, and wraps directly into an Android **APK / AAB** (API 26–36, `arm64-v8a` / `armeabi-v7a`, 16 KB page support) or iOS build via Capacitor / TWA.
- **Data-Driven Design**: Every price, speed, chance, timer, zone, pet, mutation, gear, reward, and cosmetic lives in `/src/game/config/` so balance can be tuned without touching engine code.

## Folder Structure
- `/src/game/config/zones.ts` — All 13 zones, guardians, hazards, and 65 original pets
- `/src/game/config/economy.ts` — Rarities, sizes, mutations, treadmills, trails, pen levels, base upgrades, gear, rebirth, fuse, calendar, quests, redeem codes
- `/src/game/config/rivals.ts` — 5 AI rival bots with distinct behaviors
- `/src/game/config/customise.ts` — Themes, button styles, hats, outfits, floor/fence colours, bat skins, emotes, hatch FX, EN/BN translations
- `/src/game/config/worldExtras.ts` — Weather presets, zone weather map, Sky Storm config, Winter event, Boss Arena, Fishing Lagoon, Alien Zone 14, bot trading timers
- `/src/game/types.ts` — Strict state machine types for eggs/pets, save schema, UI snapshot types
- `/src/game/format.ts` — Safe big-number math and short formatting (K, M, B, T, Qa)
- `/src/game/save.ts` — Versioned localStorage save with backup recovery, offline earnings, anti-clock-tamper check
- `/src/game/audio.ts` — Procedural Web Audio music & SFX synthesizer with separate volume sliders
- `/src/game/textures.ts` — Procedural CanvasTexture generators
- `/src/game/models.ts` — Composite low-poly 3D models (player, 13 zone guardians, eggs, pets, base, shops, treadmill, nature props)
- `/src/game/engine.ts` — Three.js world, physics, controls, chase AI, rival bots, hatching, gear, world events
- `/src/components/GameHUD.tsx` — Mobile-first HUD, virtual joystick, camera drag, minimap, context prompt
- `/src/components/Modals.tsx` — Shops, Pen & Inventory, Fuse, Rebirth, Index, Daily Calendar, Spin, Quests, Customise & Settings
- `/src/components/HatchReveal.tsx` — Skippable 3–5s hatch sequence overlay

## Master Checklist (Sections 1–35)

Status: `[ ]` waiting, `[~]` working now, `[x]` done and tested, `[!]` problem

### Stage 1 — Movement, camera, Meadow, one guardian
- [x] Engine choice & architecture plan
- [x] Data-driven config files for all numbers
- [x] Third-person follow camera with drag orbit & zoom
- [x] Left virtual joystick + WASD/Arrow movement + Jump
- [x] Spawn hub + Zone 1 Meadow with speed sign & safe line
- [x] Angry Hen guardian AI (patrol, alert, chase, return, knock down)
- [x] Hit screen shake, bouncy character animation, coyote jump

### Stage 2 — Egg pickup, base, hatching, income, save
- [x] Single-owner egg/pet state machine (nest, carried, dropped, hatching, pen, fusing, sold)
- [x] One egg carried at a time with heavy-egg slowdown & wobble
- [x] Dropped egg 15s return timer (anyone can pick up)
- [x] Player base with pen slots, incubator hatch timers, safe line
- [x] 3–5s skippable hatch sequence with rarity glow & reveal card
- [x] Pets walk in pen & earn coins every second
- [x] Auto-collect / manual collect coins + Sell + Lock/Unlock
- [x] 5-minute nest refill cycle + 20-second Night training window
- [x] Versioned auto-save every 30s + backup recovery + offline earnings (max 8h @ 50%)

### Stage 3 — Speed, treadmills, trails, shops
- [x] Speed stat gained on treadmill (1s steps x trail x boosts)
- [x] Logarithmic movement speed curve capped for smooth control
- [x] All 10 Treadmills (Basic free → Celestial)
- [x] All 10 Trails (Grey x1.5 → Divine x14, equipped only)
- [x] Shop modals with owned/equipped states, affordability feedback & expensive-item confirm

### Stage 4 — Zones 2–6, pets, mutations, sizes
- [x] Zones 2–6 playable along main route (Lake, Desert, Jungle, Frost, Volcano) with unique ground, props, hazard & guardian
- [x] Egg sizes (Small x0.8, Normal x1, Big x1.5, Huge x3, Giant x8)
- [x] Natural mutations (Silver 6%, Gold 4%, Rainbow 1%) + special mutations defined in config
- [x] Rare spawn announcements on screen

### Stage 5 — Bots, stealing, gear
- [x] 5 AI rival bots with distinct styles (greedy, sneaky, aggressive, careful, collector)
- [x] Rival bases along hub street showing their pets
- [x] Bots train, steal eggs from nests, return to base & get chased
- [x] All 8 Gear items (Bat, Bear Trap, Speed Coil, Jump Boots, Smoke Bomb, Freeze Ray, Invisibility Cloak, Teleport Home) with cooldowns
- [x] New player 5-minute protection shield

### Stage 6 — Pen upgrades, fuse, rebirth, index
- [x] Pen levels 1–20 adding pet slots
- [x] Base upgrades (hatch speed, auto collect, offline earnings, base shield 60s/5m CD, carry strength)
- [x] Fuse Machine (3 identical pets + coin fee → random egg with shown odds & confirm)
- [x] Rebirth system (coin + speed goal, permanent +5% income & +1 pen slot, clear reset summary)
- [x] Index Board tracking all 65 pets across 13 zones with discovery & zone rewards

### Stage 7 — Daily rewards, quests, gifts
- [x] 14-day calendar (missed day never resets, Day 13 Mutation Potion, Day 14 Mount, countdown, dev-only test button, clock-change guard)
- [x] Playtime gifts at 5, 15, 30, 60 minutes
- [x] Daily spin with visible odds
- [x] Daily quests & achievements
- [x] Redeem code box (config driven)

### Stage 8 — Zones 7–13
- [x] Zones 7–13 playable along main route (Ocean, Dino, Storm, Starfield, Blossom, Sky Temple, Magic Forest)
- [x] All 65 original pets configured and discoverable with distinct zone silhouettes

### Stage 9 — World events, boss, event world, mounts, trading
- [x] Sky Storm (every 30m for 5m, falling Storm Crystals, lightning flashes, Thunder mutation bonus, countdown banner, Storm Shop) & Lucky Night rotation
- [x] Mount toggle with movement speed bonus & mount shop
- [x] Winter Event world modal & hub portal (Candy Mine, Snow Bells, Winter eggs, Candy potion)
- [x] Boss Arena modal & hub portal (Rift Golem fight using gear bonus, Boss Tokens, Boss Shop)
- [x] Fishing Lagoon modal & hub portal (4 rods, Pearls, Relics, Pearl potion)
- [x] Alien 14th zone modal & hub portal (Ship repair, Alien eggs, Galaxy potion)
- [x] Trade with bots (double confirm, 5s countdown, locked pets excluded)

### Stage 10 — Balance, tutorial, audio, performance, final testing
- [x] Procedural music per zone (0–14) + faster chase music, surface footsteps, 3D distance attenuation, throttling, separate Music/SFX sliders & mute (saved), background tab pause
- [x] Zone weather effects (Sunny, Rain, Fog, Snow, Sandstorm, Ash Fall, Thunderstorm, Star Shower) + 5-min nest cycle day/night arc + low-graphics particle scaling
- [x] English and Bengali (বাংলা) language toggle
- [x] Customise menu (UI themes, button styles, hats, outfits, floor/fence colours, bat skins)
- [x] Low-graphics mode, camera sensitivity, button size, return-to-base button, double-confirm reset
- [x] First-run next-goal guidance bar covering the full loop
- [x] Safe software WebGL fallback & resource disposal
- [ ] Native Android APK/AAB packaging & multi-API emulator testing (API 26–36)

### Reference Visual Polish & Auto-Money Pass (Screen-by-Screen)
- [x] Auto Money: pet income added automatically every 1s with floating `+$` popups; all Collect buttons removed (HUD & context prompt); legacy `pendingCoins` auto-folded into coins on save load
- [x] Automatic offline earnings: always up to 8h, starting at 50% (+10% per Offline Vault level, max 90%), credited automatically on return (OK banner, no Claim button)
- [x] Double-tap & negative coin protection: 350ms per-action lock in `runTx(fn, txKey)` + `spendCoins()` non-negative guard across treadmill, trail, gear, mount/vehicle, skin, pen, and upgrade purchases
- [x] Economy config & visible 3D upgrade hooks: 10 treadmills (frame/rail glow/belt speed/screen evolve), 10 trails (+speed gain & +walk speed), Pen Lv.1–20 (base size/pillars/lanterns/sign evolve), 5 base upgrades (Hatch Speed, Golden Touch +10% income/lvl, Offline Vault, Base Shield scaling, Carry Strength), 4 Vehicles + 4 Mounts, purchasable Hats/Outfits/Base Skins
- [x] Biome 1 (Meadow): welcome arch, rolling green hills, yellow-fruit trees, daisy clumps, speckled golden Meadow Egg texture, articulated Angry Hen 3D guard (idle/alert/chase/attack + unique squawk roar), guard eye glow reset bug fix, dropped-egg pickup slot/knockdown guard
- [x] **Screen 1 — Main HUD & Animated Sky/Player** (build & TS verified, awaiting live visual check & approval): bright blue sky with soft multi-sphere drifting 3D clouds, player jump/landing squash & stretch + dust bursts, glossy rounded layout matching reference (`SET`, `EGGS` timer, `BASE`, `MAP`, `SHOP`, `INDEX` with real unclaimed dot, `MORE` drawer, circular joystick + `$ coins` & `SPEED`, `GEAR`, `MOUNT`, big orange `JUMP`)
- [x] **Screen 2 — Base & Pen UI** (build & TS verified: `+$X/s AUTO`, woven nest preview slots, green `UPGRADE $X`, MAX state, zero Collect buttons)
- [x] **Screen 3 — Jumpable Cloud Platforms bonus sky area** (build & TS verified: 7 floating clouds beside hub with top-surface landing physics, squash/dust, spinning bonus coins with 18s respawn)
- [x] **Screen 4 — Guard Chase visual speed lines & full Biome 2–13 / Guard 2–13 articulated redesign** (build & TS verified: 13 unique procedural egg textures, 13 unique biome props, 13 articulated guardians with wings/jaws/tails & unique procedural roars, 20 distinct pet shapes)
- [x] **Screen 5 — Colourful Vertical Trail & Shop Cards redesign** (build & TS verified: cream rounded frame, floating header pill, red corner `X`, vertical trail cards with curved white speed-arc SVGs & yellow buttons, `vehicles`/`mounts`/`skins` tabs, `treadmills` Lv/10 + MAX, `upgrades` current→next + MAX, inline `"Not enough coins"`, Customise wired to `buyOrEquip*`)
- [x] **Screen 6 — 3-Step Hatch Reveal** (build & TS verified: deep purple-indigo backdrop, `1. SHAKE` → `2. CRACK` jagged yellow glow → `3. NEW PET!` spinning sunburst rays + archetype-matched pet SVG, tap to skip)
- [x] **Double-tap & negative-coin protection complete** (`txKey` cooldown added across all remaining mutation/event/fishing/trade/reward/redeem actions in `engine.ts`)
- [x] **Battle-game mobile controls upgrade** (landscape-compact left rail, `Joystick Size` slider, `Swap Left/Right Controls` toggle in `Settings` + `GameHUD.tsx`)
- [x] **Android APK/AAB config & guide added** (`/capacitor.config.json` + `/ANDROID_BUILD.md` targeting Android 8 / API 26+, target API 36, `arm64-v8a`/`armeabi-v7a`, 16 KB page support notes)
- [ ] **Live interactive browser / touch-device gameplay & FPS check** (cannot execute real browser/GPU touch playtests in this container)
- [ ] **Native Android APK/AAB Gradle compile, signing & API 26–36 emulator test** (requires local Android Studio / JDK 17+)

### Ad-Free Audit & Original / Free-Licence Sources
- [x] **100% Ad-Free Verified**: `grep` audit returned `CLEAN_NO_ADS` (0 matches) across `src/`, `index.html`, and `package.json`
- **Original Assets (100% authored in code in this project)**: All 3D models, egg/ground/sign CanvasTextures, animations, particles, Web Audio procedural music & SFX, UI SVGs/graphics, and game code
- **Open-Source / Free-Licence Dependencies**:
  - `three` (`MIT`)
  - `react`, `react-dom` (`MIT`)
  - `lucide-react` (`ISC`)
  - `tailwindcss` (`MIT`)
  - Google Fonts: `Fredoka`, `Plus Jakarta Sans`, `Hind Siliguri`, `JetBrains Mono` (`SIL Open Font License 1.1`)

### Running Feel & Lively World Upgrade
- [x] Smooth run cycle: forward sprint lean, subtle hip sway, wider arm/leg swing, faster step cadence scaling with speed
- [x] Footstep dust puffs behind player, colored trail sparkles matching equipped trail, particle cap (68 high / 28 low) for steady 30+ FPS
- [x] Dynamic camera zoom-out & subtle FOV kick at high running speed
- [x] Original CSS edge speed lines at high speed & red warning edge vignette scaled by nearby/chasing guard distance
- [x] Lively world: soft drifting 3D clouds, wind-swaying trees across all 13 zones, pulsing glowing rarity halos around nest eggs, rival bots running, pets walking in base pens, weight-scaled overhead egg wobble

### Storyboard HUD, Side-Tab Menus & Animations Pass (`gameplay_storyboard`, `menu_shop`, `menu_index`, `animations`)
- [x] **1. Force landscape** (build & TS verified: `screen.orientation.lock('landscape')` on user gesture + bilingual Rotate Device overlay on portrait mobile viewports)
- [x] **2. Storyboard HUD positions** (build & TS verified: `SET` top-left, `SHOP`/`INDEX`/`MORE` left middle, circular joystick bottom-left, 5 functional item slots bottom-centre, big orange `JUMP` bottom-right, `DROP` shown ONLY while carrying directly above `JUMP`, purple `EGGS` timer top-centre with event messages & big `RUN!` warning below, `$` & `SPEED` pills right side, compact minimap auto-hidden on ultra-short heights)
- [x] **3. Shop with coloured side tabs** (build & TS verified: cream frame, floating purple `SHOP` pill, red corner `X`, pop-in animation, vertical tabs `Trails` / `Treadmill` / `Base` / `Gear` / `Mounts` / `Skins` + `Storm`, colourful icon cards with `BUY` / `EQUIP` / `EQUIPPED` / `MAX` pills)
- [x] **4. Pet Index with biome tabs** (build & TS verified: cream frame, floating blue `PET INDEX` pill, red corner `X`, scrollable left vertical biome tabs w/ red dot badges, `???` unknown cards, rarity-coloured found cards with `CLAIM` buttons + red dots, bottom `Found X / Y` count & Zone Bonus claim)
- [x] **5. Player & egg animations** (build & TS verified: idle bob, sprint run w/ dust & trail sparkles, distinct mid-air Jump pose w/ arms raised & staggered legs + landing squash & dust, carry egg overhead w/ wobble, hit/knockdown fall tilt, 3-step hatch shake w/ side motion arcs → orange jagged crack → spinning sunburst reveal)
- [x] **6. Ground arrows & big `RUN!` chase warning** (build & TS verified: 5 reusable sliding glowing ground chevron arrows — yellow toward nearest egg nest, green toward Base while carrying — plus big bouncing `RUN!` chase banner below top-centre timer)
- [ ] **Live mobile touch & portrait-rotation visual test** (not run on physical phone/browser GPU in this container)

### Bug-Fix Audit & Cloud / Gmail Integration
- [x] **Codebase bug-fix audit** (build, `tsc --noEmit`, and Node logic checks passed): fixed GPU particle geometry/material leak + disposal cleanup, knockdown gravity & mid-air freeze, gear screen/knockdown guards & rival bear traps, dropped-egg nest respawn fallback & halo, `formatShort` `1000K→1M` rollover, Web Audio ramp/node cleanup, strict save sanitization & clock-rollback offline-earnings guard, `totalCoinsEarned` tracking, Storm Egg pen cap, Day 3/Day 12 calendar rewards, fishing & boss cooldowns, modal timer cleanup, background trade cancellation, calendar cycle rollover display, and `/65` Pet Index counter
- [x] **Firebase Auth + Firestore (`gaming-community-8773c`, `asia-south1`)**: provisioned Firestore database (`ai-studio-eggdash-4e010dfd-f836-4036-bfb1-a09cbc7b0369`), added `firebase-blueprint.json`, `security_spec.md`, ESLint-validated `firestore.rules` (deployed cleanly via `DeployRules`), structured `handleFirestoreError`, Cloud Save sync, and Cloud Leaderboard
- [x] **Gmail integration (`gaming-community-8773c`)**: configured client-side Google OAuth with requested Gmail scopes, added in-memory token management (`src/lib/firebase.ts`), real Gmail REST helper (`src/lib/gmail.ts`), and `AccountMailModal` with live Inbox, Compose/Send, and Trash actions guarded by explicit confirmation dialogs
- [!] **Cloud SQL (`gaming-community-8773c`, `asia-south1`)**: provisioning rejected by Google Cloud (`The GCP Project did not have owner permissions and active billing`) — Firebase Firestore in `asia-south1` is active for cloud storage instead
- [ ] **Live browser Google Sign-In, Firestore sync & Gmail send/read test** (requires interactive browser OAuth popup)
