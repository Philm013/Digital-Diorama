# Digital Diorama: Food Fight Mode — Design & Implementation Guide

## 1. Vision & Core Experience

**Food Fight** is a turn-based ecological strategy mode built natively into **Digital Diorama** across **all 14 habitat environments** (plus custom student-built dioramas). Players compete — or test their ecological mastery against AI — on a **single shared ecosystem** where every action ripples up and down a living 3D food web.

### Core Gameplay Pillars
1. **Asymmetric Totems on One Shared Ecosystem**:
   - Each player (`2–4` players) selects a **Totem Animal** native to the chosen habitat (for example, *Eagle* vs. *Rhino* in the Savanna, or *Reef Shark* vs. *Blue Tang* on the Coral Reef).
   - **Foundational Opening**: Neither player's Totem Animal starts in the habitat! Only 2 foundational **Producers** begin on the board. Introducing a top predator on Turn 1 without prey leads to immediate starvation — players must cultivate the food web beneath their animal first, or opportunistically piggyback on prey introduced by rivals.
2. **Open Shared 14-Card Species Tray + `WILD CARD`**:
   - Along the bottom dock sits a shared, face-up bar of **14 Species Cards** plus 1 **`WILD CARD`** trigger. There are no hidden hands; strategy comes from reading the food web and anticipating cascades.
   - The 14 species are dynamically generated around the players' chosen Totem Animals so every player is guaranteed complete, viable food chains from Producers up to their Totem, alongside shared prey, competitors, and counter-predators.
   - Every card can be played repeatedly:
     - **Absent from the habitat** -> **Introduce** that species at its starter population.
     - **Already active in the habitat** -> **Boost (+population)** its existing count.
   - Players can play *any* card on their turn: grow food for their totem, introduce or boost their totem, add a competing herbivore to graze down a rival's food supply, unleash a predator that hunts a rival's totem, or trigger a **`WILD CARD`** environmental shock!
3. **Bottom-Up Ecological Simulation & Non-Fatal Extinction**:
   - After each turn, the ecosystem ticks upward through the trophic pyramid:
     1. **Producers** regrow from sunlight (and recycled nutrients) minus grazing demand from active herbivores.
     2. **Primary Consumers** divide available plant/plankton food among competing grazers and suffer predation losses from active predators above them.
     3. **Secondary & Apex Consumers** feed on active prey or starve rapidly when food drops to zero.
   - Any species reaching population `0` goes **extinct** and leaves the active web — **including a player's Totem Animal**. Extinction does *not* eliminate the player: their totem card remains in the 14-card tray so they can rebuild its prey base and re-introduce it on a later turn.
4. **Split-Ring Trophic Node Gauges & Live 3D Habitat Theatre**:
   - Active species appear both as **live roaming/swimming/soaring 3D organisms** inside the diorama and as nodes on a **translucent interactive trophic web** arranged from Producers at the bottom up to Top Predators at the top, linked by directional energy-flow lines.
   - Each active node displays its **integer population** at 12 o'clock framed by a **dual semicircular status ring**:
     - **Upper Semicircle (Threat)**: Tan `NO PREDATORS` when unthreatened, or red `PREDATION` (animals) / `GRAZING` (plants) fill showing incoming consumption pressure.
     - **Lower Semicircle (Sustenance)**: Green `FOOD` (consumers) / `HEALTH` (producers) fill showing food sufficiency and carrying-capacity health.
   - Hovering or focusing any card or node highlights its direct predators and prey and previews projected population and score changes before the player commits their turn.
5. **Trophic-Weighted Scoring**:
   - Because natural ecosystems support fewer apex predators than herbivores or plants, per-individual points scale upward by trophic tier (`Primary = 2 pts/pop`, `Secondary = 3 pts/pop`, `Apex = 4 pts/pop`), plus **Food-Chain Support Bonuses** for maintaining thriving prey beneath your totem.
6. **Flexible Modes & Classroom Multiplayer**:
   - **Solo vs. AI** (*Sprout*, *Ranger*, and 2-ply lookahead *Apex* bots)
   - **Local Pass-and-Play** (`2–4` players on one tablet, laptop, or classroom smartboard)
   - **Online Multiplayer via `peerjs`** (`2–4` players using 4-character room codes and `#fight=XXXX` invite links)
   - **Classic vs. Expanded Rulesets** and **Alternating vs. Simultaneous Secret Pick** turn modes
   - **"Fight in My Diorama" Mode**: Launch a match directly inside a student's custom-built diorama using their placed organisms as the starting ecosystem, safely restoring their build on exit.

---

## 2. Ecological Coverage Across All 14 Digital Diorama Habitats

Digital Diorama's catalog (`src/assets/catalog.ts`, 306 living organisms), food-web resolver (`src/assets/foodweb.ts`), diet/mass tables (`src/assets/data-diet.ts`), and biome templates (`src/biomes/templates.ts`) power all 14 habitats. To ensure every biome generates rich, balanced 14-card decks without trophic dead-ends, the deck builder applies these biome rules:

| Biome ID | Catalog Pool (`d.biomes`) | Static Roles (`Prod / C1 / C2 / Apex / Decomp`) | Feeding Links | Habitat-Specific Deck Rules |
|---|---:|---|---:|---|
| `forest` | 84 | `22 / 13 / 35 / 3 / 11` | 702 | Full terrestrial & creek chains across all tiers. |
| `garden` | 81 | `26 / 17 / 33 / 0 / 5` | 773 | Dynamic top predators (`buildFoodWeb` promotes owls, hawks, and snakes to top tier). |
| `grassland` | 57 | `18 / 14 / 20 / 1 / 4` | 378 | Exclude microscopic endoparasites (`wild/tapeworm`) from Totem choices. |
| `wetland` | 54 | `15 / 9 / 25 / 3 / 2` | 235 | Include aquatic `Phytoplankton` & `Marine Algae` producer cards; exclude microscopic parasites from Totems. |
| `shore` | 48 | `5 / 14 / 20 / 3 / 6` | 120 | Include playable `Phytoplankton` & `Marine Algae` producer cards alongside coastal flora (`mangrove`, `seagrass`, `kelp`, `palm`). |
| `rainforest` | 42 | `15 / 8 / 14 / 3 / 2` | 146 | Deep multi-tier canopy and river chains; 2 native decomposers (`fungi/ghost-mycena`, `feature/log`). |
| `mountain` | 35 | `21 / 5 / 4 / 5 / 0` | 59 | Union `BIOME_BY_ID.mountain.placements` (`feature/log`, `fungi/porcini`, `bird/pigeon`, `wild/bumblebee`) so `lynx` and `falcon` have prey and decomposers exist; always include `tree/bamboo` if `mammal/panda` is chosen. |
| `reef` | 34 | `1 / 18 / 11 / 1 / 3` | 84 | **Critical Marine Rule**: Only 1 vascular plant (`plant/seagrass`) exists on the reef; promote `src:plankton` (**Phytoplankton**) and `src:algae` (**Marine Algae**) from `foodweb.ts` into playable Producer cards so corals, sponges, clams, tangs, and manta rays can feed. |
| `taiga` | 32 | `17 / 4 / 6 / 2 / 3` | 98 | Union `placements` (`bird/crow`) and include `water/fish-school` for beaver-pond piscivores (`mammal/otter`). |
| `desert` | 28 | `13 / 6 / 8 / 0 / 1` | 94 | Union `placements` (`bird/falcon` top predator); `feature/termite-mound` provides decomposer coverage. |
| `savanna` | 22 | `5 / 6 / 6 / 4 / 1` | 47 | Union `placements` (`bird/eagle`) alongside acacia, grasses, grazers, hyenas, cheetahs, and lions. |
| `tundra` | 20 | `6 / 6 / 5 / 2 / 1` | 25 | Union `placements` (`bird/seagull`) and include `Phytoplankton` & `Marine Algae` to power the `fish-school -> harp-seal -> polar-bear` sea-ice chain. |
| `kelp` | 20 | `2 / 12 / 4 / 1 / 1` | 37 | Union `placements` (`wild/harp-seal`) and promote `Phytoplankton` & `Marine Algae` to playable Producer cards alongside `plant/kelp` and `plant/seagrass`. |
| `blank` | 306 | `89 / 74 / 109 / 13 / 21` | 5561 | Full-catalog open arena; enable pond water on the starter terrain whenever an aquatic species is drafted. |

---

## 3. System Architecture & Data Flow

```mermaid
flowchart TD
  Home["src/ui/Welcome.tsx (Food Fight Card + Room Join #fight=XXXX)"] --> Lobby["src/ui/foodfight/FoodFightLobby.tsx (1-4P Seats, Totem Pick, Ruleset)"]
  Studio["src/ui/Studio.tsx & ExplorePanels.tsx (Fight Here / Fight in My Diorama)"] --> Lobby
  Lobby --> Session["src/foodfight/session.ts (useFoodFightSession Hook)"]
  Session --> Sim["src/foodfight/engine.ts (Pure Deterministic Reducer & Preview)"]
  Session --> AI["src/foodfight/ai.ts (Sprout / Ranger / 2-Ply Apex)"]
  Session --> Net["src/foodfight/net.ts (PeerJS Host-Authoritative Star)"]
  Sim --> Stage3D["src/foodfight/stage3d.ts (3D Diorama Choreographer)"]
  Sim --> HUD["src/ui/foodfight/FoodFightOverlay.tsx & TrophicArenaBoard.tsx"]
  Stage3D --> ThreeEngine["src/engine/Engine.ts (Actors, Weather, Sky, Camera, WebAudio)"]
```

### Turn & Multiplayer Synchronization (`peerjs`)

```mermaid
sequenceDiagram
  participant C as Remote Client (PeerJS)
  participant H as Host Session (Authoritative)
  participant S as Pure Sim (resolveTurn)
  participant V as 3D Stage & Split-Ring UI

  C->>H: action_intent (turnIndex, TurnAction)
  Note over H: Alternating: resolve immediately<br/>Simultaneous: broadcast lock_status ("ready"), wait for all seats or timer
  H->>S: resolveTurn(state, actionsBySeat, rngSeed)
  S-->>H: nextState + TurnResolution (deltas, events, scores)
  H->>C: turn_commit (nextState, TurnResolution)
  H->>V: play choreography (3D actors, weather, sounds, ring gauges)
  C->>V: play identical choreography from TurnResolution
```

---

## 4. Module-by-Module Implementation Specification

### 4.1 Dependencies & Deep-Link Routing

#### `package.json`
- Add `"peerjs": "^1.5.5"` to `dependencies`.
- Add `"check:foodfight": "node tools/foodfight-check.mjs"` to `scripts`.

#### `src/ui/App.tsx`
- Extend URL hash handling (`#new=`, `#open=`) to parse `#fight=<CODE_OR_BIOME>`:
  - `#fight=K7M4` (4-character room code): opens straight into the Join Room flow and enters `<Studio>` in the host's chosen habitat upon connecting.
  - `#fight=savanna` (biome ID): opens straight into the Food Fight setup lobby pre-selected to that habitat.

---

### 4.2 Pure Deterministic Simulation Engine (`src/foodfight/`)

Keep `types.ts`, `deck.ts`, `wildcards.ts`, `engine.ts`, and `ai.ts` completely free of DOM and Three.js imports, using a seeded PRNG (`mulberry32`). This guarantees identical host/client execution, `<1ms` hover previews, fast 2-ply AI lookahead, and headless Node testing.

#### `src/foodfight/types.ts`
Defines serializable match config, seats, cards, active board nodes, tactical powers, and turn events:

```ts
import type { Role } from '../assets/foodweb';
import type { Season, Weather } from '../engine/types';

export type Ruleset = 'classic' | 'expanded';
export type TurnMode = 'alternating' | 'simultaneous';
export type BotSkill = 'sprout' | 'ranger' | 'apex';
export type ViewMode = 'hybrid' | 'cinema3d' | 'board2d';
export type PowerKind = 'adapt' | 'surge' | 'keystone';

export interface FoodFightConfig {
  biomeId: string;
  ruleset: Ruleset;
  turnMode: TurnMode;
  maxRounds: number;            // 7, 10, or 14 rounds
  turnTimerSec: number | null;  // null (untimed), 25, 40, or 60
  fromCustomDiorama: boolean;
  seed: number;
}

export interface PlayerSeat {
  id: string;                   // 'p1' | 'p2' | 'p3' | 'p4'
  name: string;
  color: string;                // high-contrast player accent
  badge: 'crown' | 'paw' | 'leaf' | 'wave'; // shape icon so identity never relies on color alone
  control: 'local' | 'remote' | 'ai';
  peerId?: string;
  clientSecret?: string;        // allows seamless seat recovery on refresh/reconnect
  botSkill?: BotSkill;
  totemId: string;              // chosen animal AssetDef.id
  score: number;
  population: number;
  peakPopulation: number;
  wasIntroduced: boolean;
  wentExtinctOnce: boolean;     // tracks comeback achievement
  powersLeft: Record<PowerKind, number>;
  lockedAction?: TurnAction | null;
  connected: boolean;
}

export interface CardSlot {
  speciesId: string;            // AssetDef.id or 'src:plankton' | 'src:algae'
  name: string;
  emoji: string;
  role: Role;
  tierPoints: number;
  introducePop: number;
  boostPop: number;
  carryingCap: number;
}

export interface BoardSpecies {
  id: string;
  role: Role;
  level: number;                // dynamic trophic row from buildFoodWeb
  pop: number;
  prevPop: number;
  foodRatio: number;            // 0..1 -> bottom green FOOD / HEALTH semicircle
  threatRatio: number;          // 0..1 -> top red PREDATION / GRAZING semicircle
  hasPredators: boolean;        // false -> tan "NO PREDATORS" top semicircle
  shieldTurns: number;          // 'adapt' power (-50% predation & wildcard shock)
  keystoneOwner?: string;       // seatId for 'keystone' power
  keystoneTurns: number;
  mutualistActive: boolean;     // true when mutualistic partner from PARTNERS is active
}

export type TurnAction =
  | { kind: 'card'; speciesId: string; surge?: boolean }
  | { kind: 'wildcard' }
  | { kind: 'power'; power: 'adapt' | 'keystone'; targetSpeciesId: string }
  | { kind: 'pass' };

export interface TurnEvent {
  kind: 'introduce' | 'boost' | 'wildcard' | 'power' | 'eat' | 'starve' | 'extinct' | 'boom' | 'symbiosis' | 'recycle';
  seatId?: string;
  speciesId?: string;
  preyId?: string;
  wildcardId?: string;
  delta?: number;
  message: string;
  envPatch?: Partial<{ weather: Weather; season: Season; time: number; wind: number; fog: number }>;
}

export interface RoundSnapshot {
  round: number;
  scores: Record<string, number>;
  totemPops: Record<string, number>;
  totalBiomass: number;
}

export interface FoodFightState {
  config: FoodFightConfig;
  phase: 'lobby' | 'playing' | 'finished';
  round: number;
  activeSeatIndex: number;
  turnIndex: number;
  rngState: number;
  nutrientPool: number;         // 0..100 (Expanded mode decomposer nutrient cycling)
  seats: PlayerSeat[];
  tray: CardSlot[];             // 14 shared species cards
  board: Record<string, BoardSpecies>;
  lastWildcardId: string | null;
  lastEvents: TurnEvent[];
  history: RoundSnapshot[];
}
```

#### `src/foodfight/deck.ts`
Builds biome pools, valid Totem candidates, and the 14-card shared tray:
1. **`getBiomeSpeciesPool(biomeId, opts?: { customAssets?: string[]; hasWater?: boolean })`**:
   - Unions `CATALOG.filter(d => d.biomes.includes(biomeId))` with `BIOME_BY_ID[biomeId]?.placements.map(p => p.asset)` (plus `water/fish-school` in `taiga`).
   - Filters to living organisms (`d.living !== false && d.category !== 'habitats'`) and excludes multi-tree `grove/*` clusters in favor of individual trees and plants.
   - Adds playable Producer card definitions for `src:plankton` (**Phytoplankton**, `🦠`) and `src:algae` (**Marine Algae**, `🟢`) in `reef`, `kelp`, `shore`, `tundra`, `wetland`, or custom dioramas containing water.
2. **`getTotemCandidates(pool)`**:
   - Returns macroscopic animal consumers (`category === 'animals'`, `role` in `'primary' | 'secondary' | 'tertiary'`, `diet !== 'parasite'`, `(realLength ?? 0.05) >= 0.01`) that have at least one complete feeding path down to Producers within `pool`.
3. **`generateTray14(pool, chosenTotemIds, ruleset, rng, customSeedCounts?)`**:
   - Includes all `chosenTotemIds`.
   - Walks backwards via `feedsOn(a, b)` (`src/assets/foodweb.ts`) from every chosen Totem down to Level-1 Producers so every player has at least **2 viable food chains** in the tray (handling specialist diets such as `mammal/panda` -> `tree/bamboo` and `mammal/koala` -> `tree/eucalyptus`).
   - Ensures **3–4 Producers**, at least **1 counter-predator** (able to hunt non-apex totems), **1 resource competitor**, and in `expanded` mode **1–2 Decomposers** plus any **Mutualistic Partner** (`PARTNERS` in `src/assets/data-diet.ts`).
   - Fills or trims cleanly to **14 cards**.
   - **Initial Board Seeding**:
     - *Standard Arena*: Seeds 2 foundational Producers at `pop = 10`, with **0 Totem Animals** on the board.
     - *"Fight in My Diorama"*: Converts living species placed in the student's diorama into initial `BoardSpecies` populations (`clamp(count * 2, 2, carryingCap)`).

#### `src/foodfight/wildcards.ts`
Defines environmental and human-impact shock events coupled to live 3D `Engine.setEnv()` atmosphere changes:
- **Core Wild Cards (`classic` & `expanded`)**:
  - *Heavy Rains / Nutrient Upwelling*: Producers `+35%` pop; sets `weather: 'rain'`.
  - *Severe Drought / Marine Heatwave*: Producers `-30%` pop, moisture-sensitive consumers `-1`; sets bright sun (`weather: 'clear', time: 14.5`).
  - *Brushfire / Harmful Algal Tide*: Soft flora `-40%`, adds `+35` to `nutrientPool` for next-turn regrowth rebound; sets `fog: 0.35`.
  - *Grazer Swarm* (*Locusts* on land / *Urchin Surge* in sea): Active Producers `-4` pop.
  - *Pathogen Outbreak*: Single most populous consumer loses `-40%` pop (density-dependent regulation).
  - *Human Pressure* (*Poachers* / *Overfishing*): Unshielded apex and large consumers (`mass >= 25` or `role === 'tertiary'`) lose `-2` pop.
- **Expanded Habitat-Signature Wild Cards (`expanded` mode)**:
  - *Mycorrhizal Fungal Boom* (`forest`, `rainforest`, `garden`, `taiga`): Decomposers `+3`, `nutrientPool +40`, Producers `+20%`.
  - *Canopy Squall* (`forest`, `rainforest`, `wetland`, `grassland`): `weather: 'storm'` + thunder, Producers `+25%`, aerial hunters `-1` hunt efficiency for 1 tick.
  - *Sudden Blizzard* (`taiga`, `tundra`, `mountain`): `weather: 'snow'` + snow groundcover, unshielded plants/ectotherms `-25%`, cold-adapted mammals/birds `+1`.
  - *Nightfall Hunt* (terrestrial habitats): `time: 22.0`, nocturnal predators gain `+20%` hunting efficiency.
  - *Desert Superbloom* (`desert`): `weather: 'rain'`, all desert Producers `+6` pop.
  - *Coral Bleaching Alert* & *Marine Sanctuary* (`reef`, `kelp`, `shore`): Bleaching stresses corals/anemones (`-30%`); Sanctuary shields all animals for 2 rounds and boosts reef/apex fauna `+1`.

#### `src/foodfight/engine.ts`
Pure turn reducer (`resolveTurn`) and hover previewer (`previewAction`):

| Trophic Role (`Role`) | Introduce Pop | Card Boost | Base Cap ($K_0$) | Score Multiplier (`pts/pop`) |
|---|---:|---:|---:|---:|
| `producer` | `8` | `+5` | `20` | `1` *(support)* |
| `decomposer` *(Expanded)* | `5` | `+3` | `12` | `2` *(support)* |
| `primary` | `4` | `+3` | `12` | **`2 pts / pop`** |
| `secondary` | `3` | `+2` | `9` | **`3 pts / pop`** |
| `tertiary` *(apex)* | `2` | `+2` | `6` | **`4 pts / pop`** |

- **Tactical Powers (`expanded` mode — 1 charge of each per player per match)**:
  - 🛡️ **Adapt / Camouflage (`adapt`)**: Target active species takes `-50%` predation/grazing loss and resists negative Wild Cards for 2 rounds.
  - ⚡ **Migrate / Surge (`surge`)**: Boosts a card's introduction or population increase by `1.5×` (rounded up).
  - 🌟 **Keystone Focus (`keystone`)**: Marks a supporting web species for 3 rounds; each active feeding link connected to it grants `+2` score to the owner and `+20%` regrowth to linked prey.
- **Bottom-Up Turn Tick (`resolveTurn`)**:
  1. **Apply Actions**: Apply the active seat's action (`alternating`) or resolve all locked-in actions (`simultaneous`: shields/keystones -> summed card boosts -> Wild Cards in rotating seat order).
  2. **Rebuild Web**: Call `buildFoodWeb` (`src/assets/foodweb.ts`) on active `board` species, including `PARTNERS` mutualism detection (`mutualistActive` grants `-30%` predation loss and `+15%` food efficiency in `expanded` mode).
  3. **Update Producers**: Apply sunlight regrowth (`× (1 + 0.4 * nutrientPool / 100)` in `expanded` mode) minus herbivore grazing demand; compute `threatRatio` (`GRAZING` top arc) and `foodRatio` (`HEALTH` bottom arc).
  4. **Update Consumers Bottom-Up (`level = 2 .. maxLevel`)**:
     - Divide available prey/plant food proportionally among competing consumers sharing the same food source.
     - Compute `foodRatio` (`FOOD` bottom arc), `hasPredators`, and `threatRatio` (`NO PREDATORS` tan arc vs. `PREDATION` red arc).
     - If `foodRatio === 0`: apply **Starvation** (`-max(2, Math.ceil(pop * 0.5))`).
     - Otherwise: apply reproduction (`foodRatio >= 0.65` grows, `< 0.38` declines by `1`) minus `predationLoss` (adjusted for `shieldTurns` and `mutualistActive`), clamped to `[0, carryingCap]`.
  5. **Update Decomposers & Nutrient Pool (`expanded` mode)**: Feed decomposers from dead/eaten biomass and convert decomposer activity into `nutrientPool`.
  6. **Extinction & Scoring**: Remove `pop <= 0` species with `extinct` `TurnEvent`s, and compute each seat's score:
     $$\text{Score}(P) = (\text{Pop}_{\text{totem}} \times \text{TierPts}_{\text{totem}}) + \min\bigl(6,\; |\text{ThrivingDirectPrey}(\text{totem})|\bigr) + \text{KeystoneBonus}(P)$$
- **`previewAction(state, seatId, action)`**: Clones `state` and simulates 1 deterministic step so hovering or focusing any card displays projected population changes, score deltas, and starvation warnings before playing.

#### `src/foodfight/ai.ts`
- **🌱 Sprout (Easy)**: Builds basic food links for its totem with occasional early totem plays; minimal opponent disruption.
- **🧭 Ranger (Medium)**: Scores all 1-ply actions via `previewAction`, establishing `>= 2` food sources before introducing its totem, boosting when `foodRatio >= 0.6`, and countering a leading rival with predators or competitors.
- **🦁 Apex (Hard)**: Runs 2-ply lookahead (its move + strongest rival reply), optimizing `(myScore - 0.75 * maxRivalScore) + 2.5 * foodChainStability` across cards, powers, and Wild Cards.

---

### 4.3 PeerJS Multiplayer & Session Controller (`src/foodfight/net.ts` & `session.ts`)

#### `src/foodfight/net.ts`
Host-authoritative star topology over `peerjs`:
- **Room Codes**: 4-character unambiguous classroom codes (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, e.g., `K7M4` -> Peer ID `DD-FF-K7M4`), auto-retrying on `unavailable-id`.
- **Seat Mixing**: Supports `2–4` seats combining Host (`p1`), Remote `DataConnection` peers, Local Pass-and-Play seats, and AI Bots.
- **Wire Protocol**:
  - Client -> Host: `hello` (`clientId`, `secret`, `name`, `avatar`), `lobby_pick` (`totemId`, `ready`), `action_intent` (`turnIndex`, `action`), `resync_req`.
  - Host -> Clients: `welcome`, `lobby_sync`, `lock_status` (shows who has locked in during **Simultaneous Secret Pick** without revealing secret choices until resolution), `turn_commit` (authoritative `FoodFightState` + `TurnEvent[]`), `rematch_reset`.
- **Reconnection & Classroom Continuity**: `5s` heartbeat ping/pong; reconnecting with matching `clientId + secret` restores a student's seat and pushes current state immediately, with a Host option to let a bot take over an offline seat.

#### `src/foodfight/session.ts`
Unified `useFoodFightSession` React hook exposing one state/action API across Solo, Local Pass-and-Play, and PeerJS Host/Client sessions, managing turn timers and readable `750ms` AI turn pacing.

---

### 4.4 Live 3D Diorama Choreographer (`src/foodfight/stage3d.ts`)

Bridges `FoodFightState` and `TurnEvent[]` to Digital Diorama's `Engine` (`src/engine/Engine.ts`) and `Actor` (`src/engine/Actor.ts`):
1. **Non-Destructive Sandbox (`attach` / `detach`)**:
   - Snapshots `savedDoc = engine.serialize()` and `savedEnv = { ...engine.env }`, stops `ScriptRuntime` if running, and sets `engine.setMode('explore')` so animals walk, swim, and soar naturally.
   - Restores `savedDoc`, `savedEnv`, and `engine.setViewInset(0, 0)` cleanly when exiting Food Fight.
2. **Visual Cohort Sync**:
   - Maps each active `BoardSpecies.pop` to `clamp(Math.ceil(pop / 3), 1, 6)` prototype-cached temporary 3D actors (`engine.spawnTemp`, capped by quality setting for smooth 60 FPS), grounded in valid wet/dry spots via `engine.findSpot(def)`.
   - Represents `Phytoplankton` and `Marine Algae` visually with subtle underwater flora accents (`plant/seagrass` / `water/water-lilies` where appropriate).
3. **Turn Drama**:
   - Plays procedural animal calls (`playSound(animalCallFor(id))` in `src/code/sound.ts`) and pop-in animations on introductions/boosts with floating `actor.say('+3', 2.0)` badges.
   - Triggers `'roar'` / `'graze'` animations + `'munch'` sound on predation, `'⚠️ Starving!'` speech bubbles on hungry consumers, glow highlights on Shielded/Keystone species, and `engine.setEnv()` weather/time transitions on Wild Cards.
   - Calls `engine.setViewInset(bottomTrayPx, 0)` so the 3D habitat stays centered above the bottom card tray.

---

### 4.5 User Interface, Accessibility & Ranger Progression (`src/ui/foodfight/` & App Hooks)

All UI components use Digital Diorama's design tokens (`.dd-glass`, `.dd-panel`, `.dd-3d`, `<Modal>`, `<AssetThumb>`, `Fredoka` + `Nunito`, `100dvh` responsive layout) and enforce **WCAG 2.2 AA** accessibility:
- Native `<button type="button">` controls, `<Modal>` focus trapping and restoration, logical heading hierarchy, and `Escape` dismissal.
- **Dual-Channel Status Encoding**: Split semicircular gauges combine color fills with explicit uppercase text (`NO PREDATORS`, `PREDATION`, `GRAZING`, `FOOD`, `HEALTH`), numeric counts, distinct player badge icons (`crown`, `paw`, `leaf`, `wave`), and descriptive `aria-label` summaries.
- **Keyboard & Screen-Reader Support**: Roving `tabIndex` + arrow keys across the 14-card tray and web nodes, `W` for Wild Card, `V` to switch views, `Enter`/`Space` to preview and confirm, `aria-live="polite"` turn summaries, and `prefers-reduced-motion` support.

#### New & Updated UI Files
- **`src/ui/foodfight/FoodFightLobby.tsx`**: Mode tabs (**Solo vs. AI** | **Pass & Play** | **Host Online** | **Join Room**), 14-biome + *"Fight in My Current Diorama"* picker, `Classic`/`Expanded` and `Alternating`/`Simultaneous` toggles, round/timer controls, 3D `<AssetThumb />` Totem carousel, and 1-click **Copy Room Code / Invite Link**.
- **`src/ui/foodfight/TrophicArenaBoard.tsx`**: Interactive SVG + HTML trophic web layout (Producers -> Primary -> Secondary -> Apex, plus Decomposer Nutrient Bar in `expanded` mode) with directional energy-flow lines, Totem crown badges, predator/prey hover highlighting, and `<SpeciesRingNode />` split semicircular SVG status gauges.
- **`src/ui/foodfight/FoodFightOverlay.tsx`**: Active match HUD featuring the top 1–4P score/totem bar, turn/timer indicator, **3-Way View Toggle** (`Hybrid Overlay` | `3D Cinema` | `2D Web`), bottom 14-card `.dd-3d` dock + `WILD CARD` + Tactical Power chips, **What-If Preview Pill**, and Pass-and-Play privacy handoff prompt.
- **`src/ui/foodfight/FoodFightResults.tsx`**: Victory podium with `confetti()`, score breakdown table, round-by-round SVG population sparkline, and synchronized **Rematch** button.
- **`src/game/progress.ts`**: Adds 4 badges (`food-fighter`, `apex-strategist`, `comeback-kid`, `biome-brawler`), awards Ranger XP (`+35 XP` match completion, `+25 XP` win bonus), and credits `discover()` for species played.
- **`src/ui/Welcome.tsx`, `src/ui/Studio.tsx`, & `src/ui/ExplorePanels.tsx`**: Adds a featured **⚔️ Food Fight** launch card on the Home screen and a **Food Fight** button in Studio's Explore hotbar and `More` menu (pausing Studio autosave/quest evaluation while a match is active).

---

## 5. Phased Implementation Sequence

1. **Phase 1 — Pure Ecological Core & Verification Script**: Implement `src/foodfight/types.ts`, `deck.ts`, `wildcards.ts`, `engine.ts`, `ai.ts`, and `tools/foodfight-check.mjs`; tune carrying capacities and trophic point multipliers across all 14 habitats.
2. **Phase 2 — PeerJS Networking & Session Hook**: Add `peerjs` to `package.json` and build `src/foodfight/net.ts` and `src/foodfight/session.ts` (2–4P star host/client, alternating & simultaneous lock-in, reconnection).
3. **Phase 3 — Live 3D Stage Choreographer**: Implement `src/foodfight/stage3d.ts` (snapshot/restore, cohort spawning, animations, animal calls, weather Wild Cards, `setViewInset`).
4. **Phase 4 — Accessible UI & Ecosystem Integration**: Build `FoodFightLobby.tsx`, `TrophicArenaBoard.tsx`, `FoodFightOverlay.tsx`, and `FoodFightResults.tsx`; wire `#fight=` deep links in `App.tsx`, entry points in `Welcome.tsx` / `Studio.tsx` / `ExplorePanels.tsx`, and badges/XP in `progress.ts`.
5. **Phase 5 — Full QA & Accessibility Review**: Run automated checks, multi-window PeerJS tests, custom diorama round-trip tests, and keyboard/screen-reader verification.

---

## 6. Verification Plan

### Automated Checks (`tools/foodfight-check.mjs`)
Create `tools/foodfight-check.mjs` to validate:
1. **14-Habitat Deck Completeness**: Asserts all 14 biomes yield `>= 6` Totem Animals and that 100 sampled totem combinations per biome produce 14-card trays where 100% of chosen Totems have a valid feeding path down to Producers.
2. **Deterministic Simulation & Balance**: Runs 140 headless bot matches (`10 seeds × 14 biomes`, spanning `classic` & `expanded`, `2P` & `4P`, `alternating` & `simultaneous`), verifying zero `NaN`/negative populations, bit-identical state replay from seed + action log, non-fatal totem extinction + re-introduction, and balanced win rates across `primary`, `secondary`, and `tertiary` totems.
3. **AI Skill Progression**: Confirms `apex` outperforms `ranger` (`> 55%` win rate) and `ranger` outperforms `sprout` (`> 60%` win rate).

```bash
npm install
npm run typecheck
node tools/foodweb-check.mjs
npm run check:foodfight
npm run build
```

### Manual & Browser Checks
1. **Core Loop & Gauges**: Play matches in `savanna`, `reef`, `kelp`, and `mountain`; verify hover What-If previews, predator/prey link highlighting, split semicircular `NO PREDATORS`/`PREDATION`/`GRAZING` and `FOOD`/`HEALTH` gauges, and 3-way view switching (`Hybrid` / `3D Cinema` / `2D Web`).
2. **"Fight in My Diorama" Safety**: Build a custom diorama, run a multi-round Food Fight with weather Wild Cards using *"Fight in My Current Diorama"*, exit, and verify all original actors and environment settings are restored untouched.
3. **PeerJS Multiplayer**: Test a 3-player room (`Host + Remote Browser + Apex Bot`) via `#fight=<CODE>` in both **Alternating** and **Simultaneous Secret Pick** modes, including mid-match tab reload reconnection and **Rematch**.
4. **Accessibility**: Verify full keyboard navigation (`Tab`, Arrow keys, `W`, `V`, `Enter`, `Escape`), `aria-live` turn announcements, and WCAG AA contrast ratios.
