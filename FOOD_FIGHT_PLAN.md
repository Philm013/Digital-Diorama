# Food Fight — design and plan

Food Fight is Digital Diorama's turn-based food-web game for one to four players, played in any of the 16 habitats
or in a student's own diorama. Each player grows the food web beneath their **totem animal** on one shared ecosystem,
and every move ripples up and down a living 3D food web.

This document describes the game as it is built: the rules and their numbers, the code that runs them, the screens
and the checks. Section 11 lists the work still open. The numbers are the code's (`src/foodfight/types.ts`,
`engine.ts`, `deck.ts`, `wildcards.ts`); when the code changes, change them here too.

| Where | What |
|---|---|
| `src/foodfight/` | the rules and the match. `types.ts`, `deck.ts`, `engine.ts`, `wildcards.ts`, `ai.ts` and `pacing.ts` are plain TypeScript (no DOM, no three.js) and run in Node; `session.ts` is the React hook behind a match, `net.ts` the PeerJS rooms and `stage3d.ts` the match acted out in the diorama |
| `src/ui/foodfight/` | the screens: `FoodFightHost.tsx` (wires a match into the studio), `FoodFightLobby.tsx`, the match HUD `FoodFightOverlay.tsx` with `TurnRecap.tsx`, `TrophicArenaBoard.tsx`, `FoodFightPanels.tsx` and `HudTokens.tsx` (its species tiles and change tokens), `FoodFightResults.tsx`, and `hudZoom.ts` (how much a computer magnifies them) |
| `tools/foodfight-check.mjs` | the check (`npm run check:foodfight`, section 10) |

```mermaid
flowchart TD
  Home["Home: the Food Fight tile, fight links"] --> Host["ui/foodfight/FoodFightHost.tsx"]
  Studio["Studio: Food Fight on the Explore bar or in More"] --> Host
  Host --> Session["foodfight/session.ts: useFoodFightSession"]
  Host --> Stage["foodfight/stage3d.ts: FoodFightStage3D"]
  Host --> Screens["Lobby, match HUD, results"]
  Session --> Engine["foodfight/engine.ts: resolveTurn, previewAction"]
  Session --> Bots["foodfight/ai.ts: chooseBotAction"]
  Session --> Net["foodfight/net.ts: PeerJS host and client"]
  Engine --> Deck["foodfight/deck.ts"]
  Engine --> Wild["foodfight/wildcards.ts"]
  Engine --> Web["assets/foodweb.ts: who eats whom"]
  Stage --> Diorama["engine/Engine.ts: actors, weather, camera"]
```

## 1. Playing

### Starting a match
- The home screen's **Food Fight** tile opens the lobby in a fresh *arena*: a new diorama of a habitat, never saved,
  that the lobby's habitat ribbon swaps for another.
- In a diorama, **Food Fight** on the Explore bar (or in More) starts a match in the student's own box. With at least
  two kinds of living things in it, the lobby offers **📦 My Diorama** (they are the opening ecosystem) or
  **🌱 Standard**. When the match ends the diorama is put back exactly as it was.
- Links: `#fight=<habitat id>` opens the lobby in that habitat (`#fight=savanna`), `#fight=1` in the African Savanna,
  and any other value joins that room (`#fight=K7M4`).

### Players and totems
- 1–4 seats, each a player on this device, a player on another device, or a bot (🌱 Sprout, 🧭 Ranger, 🦁 Apex).
- Each seat has a **totem animal** from the habitat, and no two seats share one. The lobby starts each seat on the
  first free candidate (top predators first, and within a tier the habitat's own animals, the ones its template places,
  before the rest); players change it with the totem stepper or picker.
- The match opens with two plants from the hand at population 10 and no totems. In My Diorama mode it opens with every
  living species of the diorama instead, each at twice its count (between 2 and its carrying capacity).

### The shared hand
- Everyone plays from one face-up hand of 14 species cards and a **Wild Card**. A card **introduces** its species
  when it is absent and **boosts** it when it is there; cards never run out.
- The hand always holds a food chain from every totem down to a producer (section 2).

### A turn
- A move is a species card, the Wild Card or, with Expanded rules, a power. There is no pass: when the turn clock runs
  out, the Sprout bot moves for the player.
- **Turns**: one seat moves, then the food web reacts. **Secret**: every seat locks in a move without seeing the
  others', all the moves resolve together, and the web reacts once.
- The food web's reaction (section 3): plants regrow and are grazed, animals share out their food, breed, starve or
  are hunted, and a species that reaches 0 goes **extinct**. Extinction knocks nobody out: a totem can be played again
  once there is food for it.
- A match lasts 6, 8 or 12 rounds (8 by default), with an optional turn clock of 25 or 45 seconds.

### Scoring
A seat's score is worked out again after every move:
- **totem points**: the totem's population × 2 for a plant-eater, 3 for a hunter, 4 for a top predator;
- **support**: 1 for each species the totem eats directly that is thriving (fed at least 45%), plus 2 for a hunter
  when it has any such food (`chainBonus`), at most 6 in all;
- **keystone** (Expanded): for each species the seat crowned, 2 for each food-web link to or from it, between 2 and 6.

Players are ranked by score, then totem population, then the totem's highest population.

### Classic and Expanded rules
- **Classic**: species cards and the six Classic Wild Cards.
- **Expanded** (the default) adds decomposers and a soil-nutrient pool (it starts at 25%), partner species (a species
  whose partner is on the board loses 30% less to hunters and gets 15% more from its food), the habitats' own Wild
  Cards, and three **powers** per seat, one use each:
  - 🛡️ **Adapt**: a species not already shielded is shielded for 2 rounds (it loses half as much to hunters, grazers
    and Wild Cards) and gains 1.
  - ⚡ **Surge**: the card played with it introduces or boosts 1.5 times as many, rounded up.
  - 🌟 **Keystone**: for 3 rounds a species that is nobody's totem gains 1 and its food-web links score for the seat;
    the plants it eats regrow 25% faster and the animals that eat it breed 20% faster, as does the keystone itself.

## 2. Habitats and hands (`deck.ts`)

### The species of a habitat
`getBiomeSpeciesPool(habitat, { customAssetIds, hasWater })` gathers:
- the catalog's organisms listed for the habitat and the species its diorama template places (the whole catalog in
  the Blank Diorama), the fish school in the Boreal Taiga (food for its otters) and, in My Diorama mode, the
  diorama's own species;
- only living things with a food-web role (fungi count; habitat tiles and groves do not);
- **Phytoplankton** and **Marine Algae**, two producer cards that exist only in Food Fight (`ff:plankton`, `ff:algae`),
  in the Coral Reef, Kelp Forest, Rocky Shore, Coastal Headland, Arctic Tundra and Wetland Marsh, and in any habitat with
  water where a species eats plankton or algae. In the diorama they show as seagrass under water and the algae as water lilies on
  land; plankton on land shows nothing;
- **Vent Bacteria** (`ff:bacteria`), the producer of the Deep-Sea Vents, where no light reaches for plankton or algae.

**Totem candidates** (`getTotemCandidates`) are animals that are plant-eaters, hunters or top predators, not
parasites, at least 1 cm long, with a food chain down to a producer among the habitat's species. Top predators come
first, then hunters, then plant-eaters, each by name.

### The hand
`generateTray14(pool, totems, rules, seed, customCounts)` deals 14 cards from the match seed, in this order:
1. the totems;
2. in My Diorama mode, up to 5 of the diorama's most numerous species;
3. a food chain from each totem down to a producer (direct "eats" links and producers preferred; where these would not
   all fit, the last totems' chains give way to the chains that add the fewest cards), then, where there is room, a
   second chain through species not yet in the hand;
4. producers, until there are 3;
5. with Expanded rules, a decomposer and the partners of species already in the hand;
6. a hunter that eats one of the totems, and a competitor that eats something in the hand;
7. other species of the habitat that have a food chain there and something to eat in the hand, until there are 14
   (and in a habitat short of those, anything left).

The hand is sorted producers, decomposers, plant-eaters, hunters, top predators, then by name.

### The habitats today
The species and totem counts are the ones the check prints (section 10). Every habitat but the Blank Diorama has
water, and every habitat gets the Ranger Sanctuary with Expanded rules.

| Habitat | Species | Totems | Plankton & algae | Its own Expanded Wild Cards |
|---|---:|---:|:---:|---|
| Temperate Forest | 111 | 75 | ✓ | Mycorrhizal Boom, Thunderstorm Squall, Sudden Blizzard, Nightfall Ambush |
| Boreal Taiga | 38 | 19 | ✓ | Mycorrhizal Boom, Sudden Blizzard |
| Prairie Grassland | 93 | 68 | | Thunderstorm Squall, Nightfall Ambush, Oasis Superbloom |
| African Savanna | 44 | 38 | | Thunderstorm Squall, Nightfall Ambush, Oasis Superbloom |
| Tropical Rainforest | 64 | 46 | ✓ | Mycorrhizal Boom, Thunderstorm Squall, Nightfall Ambush |
| Desert | 45 | 30 | | Nightfall Ambush, Oasis Superbloom |
| Arctic Tundra | 26 | 15 | ✓ | Sudden Blizzard |
| Wetland Marsh | 62 | 39 | ✓ | Mycorrhizal Boom, Thunderstorm Squall |
| Mountain Peaks | 51 | 29 | | Sudden Blizzard, Nightfall Ambush, Oasis Superbloom |
| Coral Reef | 50 | 39 | ✓ | — |
| Kelp Forest | 29 | 18 | ✓ | — |
| Rocky Shore | 56 | 35 | ✓ | — |
| Coastal Headland | 54 | 30 | ✓ | Thunderstorm Squall |
| Deep-Sea Vents | 17 | 8 | bacteria | — |
| Backyard Habitat | 93 | 56 | ✓ | Mycorrhizal Boom, Thunderstorm Squall, Nightfall Ambush |
| Blank Diorama | 416 | 251 | | Mycorrhizal Boom, Thunderstorm Squall, Sudden Blizzard, Nightfall Ambush |

## 3. The turn (`engine.ts`)

### Tuning (`ROLE_TUNING` in `types.ts`)

| Role | Introduce | Boost | Carrying capacity | Points a head (as a totem) | Breeding rate | Chain bonus |
|---|---:|---:|---:|---:|---:|---:|
| Producer | 8 | 5 | 20 | 1 | 3.2 | 0 |
| Decomposer | 5 | 3 | 12 | 2 | 2.2 | 0 |
| Plant-eater (primary consumer) | 5 | 3 | 14 | 2 | 2.45 | 0 |
| Hunter (secondary consumer) | 3 | 2 | 9 | 3 | 1.7 | 2 |
| Top predator | 2 | 2 | 7 | 4 | 1.3 | 0 |

The numbers keep the three totem tiers about level: in bot matches each tier wins close to its share (with four seats
a top predator wins about one game in four). A top predator's room for 7 head at 4 points each is what it plays for; a
hunter, squeezed between its food and its hunters, gets the chain bonus instead.

### Resolving moves (`resolveTurn`)
`resolveTurn(state, movesBySeat)` works on a copy of the state and returns the next state and the turn's events.
- **Turns**: the seat whose turn it is moves; then the ecosystem ticks once at pace `clamp(2 / seats, 0.5, 1)`, so a
  round moves the ecosystem the same amount whether 2, 3 or 4 play. The round ends after the last seat.
- **Secret**: the locked moves resolve in seat order, starting one seat later each round: first every power, then
  every card, then every Wild Card. Then the ecosystem ticks once at full pace and the round ends.
- A card introduces its species at its introduce number (1.5 times that with Surge, rounded up, at most the carrying
  capacity) or boosts it by its boost number, up to the carrying capacity.
- A power goes only on a species `canTargetPower` allows (Adapt: on the board and not shielded; Keystone: on the board,
  nobody's totem and not already a keystone). The screens and the bots offer only those, a tap on any other species in
  the web view is ignored, and the engine refuses one (in Secret mode two seats can pick the same keystone): the seat
  keeps the charge and the move does nothing.
- A Wild Card is drawn at random from the eligible ones, never the same card twice running when another is possible.
- After the last round the match is finished.

### The ecosystem tick (`stepEcosystem`)
The board's food web comes from `buildFoodWeb` (`world-engine/src/assets/foodweb.ts`, the model the rest of the app uses), and
only feeding links count: eating, egg-eating and scavenging. Every change below is scaled by the tick's pace.
1. **Supply and demand.** Each species offers food in proportion to its population (×1.25 a producer, ×1.15 a
   plant-eater, ×1.05 a hunter, ×0.9 a top predator); aphids on the land plants count when an aphid-eater is on the
   board. Each animal needs 1, 0.9 or 0.8 food a head (plant-eater, hunter, top predator) and spreads its need over its
   foods in proportion to what they offer.
2. **Producers** regrow by `(1 − pop / (cap × 1.08)) × 3.2` (up to 1.4 times that on a full nutrient pool, 1.25 times
   when linked to a keystone, and at least 0.8) and lose `0.28 × demand` to grazers (half when shielded); a gain is
   three quarters of the result, rounded up, and a loss is rounded down.
3. **Animals**, from the bottom of the web up, get their share of each food (a food asked for more than it offers is
   shared in proportion to the asks). Fed under 2%, or with nothing to eat, they **starve** and lose half their
   population (at least 1). Fed 62% or more they breed by `max(1, round((fed − 0.48) × breeding rate))` (×1.2 when
   linked to a keystone); fed under 34% they lose 1. Hunting takes `0.3 × the hunters' demand` (half when shielded,
   30% less for a partner species), only when that comes to more than 0.35, and never more than 45% of the prey at
   once.
4. **Decomposers** (Expanded) feed on what died. The nutrient pool keeps 86% of itself plus 3.5 for each individual
   that died, and each decomposer adds `3.2 × its population`; a decomposer fed 60% or more grows by 1.
5. **Timers**: shields and keystones count down the share of a round the tick is (one seat's turn, or the whole round
   in Secret mode).
6. **Extinction**: species at 0 leave the board, and a totem that does is remembered for the comeback badge.
7. **Gauges and scores**: each species keeps its *threat* (predation, or grazing for a plant) and how well it is *fed*
   (food, or health for a plant) for the web view, and every seat's score is worked out again.

### Previews, the turn log and replays
- `previewAction(state, seat, move)` resolves a move on a copy, with the other seats passing, and returns the
  population and score changes and a warning when an animal would have nothing to eat. A Wild Card's draw is random,
  so its preview has no changes, and the HUD lists the events it could draw (`eligibleWildcards`).
- Every resolved turn adds a **turn log** entry (the last 40 are kept): the moves, the web's reactions and the
  population and score changes. The turn recap and the log are built from it (`pacing.ts`).
- All chance comes from the match seed (`rngState`), so the same seed and moves replay exactly; the check replays 14
  matches to prove it. Bots draw from their own generator, seeded from the state.

## 4. Wild Cards (`wildcards.ts`)
Each card changes the diorama's weather or time of day as it is played (its event carries an `envPatch`), and
shielded species lose half as much to it. In the Coral Reef, Kelp Forest and Rocky Shore the Classic cards take their
sea names.

| Card | Rules | Habitats | Effect | Weather |
|---|---|---|---|---|
| Seasonal Surge: Heavy Rains, or Deep Nutrient Upwelling | Classic | all | producers +35% (at least 2); Expanded: nutrients +20 | rain on land, wind |
| Severe Drought, or Marine Heatwave | Classic | all | producers −30% (at least 2); plant-eaters of 4 or more −1 | clear, 14:30 |
| Brushfire & Ash: Brushfire, or Harmful Red Tide | Classic | all | producers −40% (at least 2); nutrients +38 | fog, wind |
| Grazer Swarm: Locust Swarm, or Urchin Grazing Surge | Classic | all | every producer −4 | wind |
| Pathogen Wave | Classic | all | the most numerous animal −40% (at least 1) | — |
| Human Pressure: Poacher Activity, or Illegal Overfishing | Classic | all | animals of 20 kg or more and top predators −2 | — |
| Mycorrhizal Boom | Expanded | forest, taiga, rainforest, wetland, backyard, blank | nutrients +45; decomposers and producers +3 | cloud, light fog |
| Thunderstorm Squall | Expanded | forest, grassland, savanna, rainforest, wetland, backyard, blank | producers +3; flying animals other than plant-eaters −1 | storm |
| Sudden Blizzard | Expanded | forest, taiga, tundra, mountains, blank | producers −2; reptiles, amphibians and insects −2; in the taiga, tundra and mountains, mammals and birds +1 | snow |
| Nightfall Ambush | Expanded | forest, grassland, savanna, rainforest, desert, mountains, backyard, blank | hunters and top predators fed 35% or more +2 | night (22:00) |
| Oasis Superbloom | Expanded | grassland, savanna, desert, mountains | producers +5, plant-eaters +1 | rain, 10:30 |
| Ranger Sanctuary | Expanded | all | every species shielded for 2 rounds and +1 | clear, 11:00 |

## 5. Bots (`ai.ts`)
- 🌱 **Sprout** plays its totem (55% of the time) once something it eats is on the board at 3 or more; otherwise
  usually (72%) a plant or one of its totem's foods, and otherwise any card.
- 🧭 **Ranger** tries every card and the Wild Card one move ahead (no powers, no Surge) and plays one of its three best
  moves within 4.5 of the best. It only rates the Wild Card well when it trails by 8 or more.
- 🦁 **Apex** also uses its powers and Surge. It takes its seven best moves, plays out the leading rival's best answer
  to each (from up to six likely replies: the rival's totem, its foods, hunters of Apex's totem, powers) and chooses
  by 40% its own result and 60% the result after the answer. It plays the Wild Card only when it trails by 10 or more,
  and in the last round it plays for the score margin.
- A position is rated from the bot's score (×3.2) against its best rival's (×1.7, ×2.6 for Apex), the food its totem
  has on the board (up to 18) and the food beneath that (up to 10), its totem's hunters (−1.45 a head), how well fed
  and how threatened the totem is, a shield on it, and powers kept for later.

## 6. Sessions and rooms (`session.ts`, `net.ts`)

### A session
`useFoodFightSession` runs a match on this screen in one of three roles: **local** (Solo vs AI, or Pass & Play on one
device), **host** (the same with a room other devices join; the host resolves every move) or **client** (a seat in
someone else's room).
- The lobby starts with Expanded rules, Turns, 8 rounds, no clock, and the player against a Ranger bot. Pass & Play
  gives two players on the device; **+Player** (in Pass & Play) and **+Bot** add seats up to 4, and seats from P3 on
  can be removed, the seats after them moving up.
- A screen plays its own seats: a client its one seat, a host or local session every seat played on the device. When
  two or more of them pick in secret, the screen asks the others to look away before each pick.
- Bots move 1.1 s (0.5 s at Fast) after the previous turn's recap has played on this screen, and in Secret mode lock
  in after 0.35 s. The turn clock also starts once the recap has played; when it runs out, the Sprout bot moves for
  every seat that has not.

### Rooms
- **Codes** are 4 characters without look-alikes (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`). The host is the PeerJS peer
  `DD-FF-<code>` on the public PeerJS server, and takes a new code (up to 6 times) when one is in use.
- **Joining**: a new player takes a seat that a disconnected player left in the lobby, a new seat (up to 4), or a bot's
  seat when there are 4. Once the match has started, only players already in it get back in.
- **Identity**: each browser tab keeps a client id and a secret in `sessionStorage`, and the host keeps every seat's
  secret, so a player who reloads or reconnects gets their seat back. Meanwhile the host can let a Ranger bot play a
  disconnected seat; the player takes it back on returning. When the host removes a seat, the seats after it are
  renumbered and their players welcomed again under the new number; the removed player is told.
- **Privacy**: before a state leaves the host, every secret is removed and the other seats' secret picks are hidden;
  `lockedSeatIds` tells only who has picked.

| From | Message | Carries |
|---|---|---|
| client | `hello` | client id, secret, name |
| client | `lobby_select` | seat, secret, and a totem, name or readiness |
| client | `action_intent` | seat, secret, turn index and move: taken only on the current turn and, with Turns, from the seat whose turn it is |
| client | `resync_req` | client id, secret |
| client | `ping` | every 5 s; the host answers `pong` |
| host | `welcome` | the seat, the room code and the state |
| host | `state_sync` | the state, the turn's events and who has picked |
| host | `lock_status` | who has picked so far in a Secret round |
| host | `room_full` | why the player was turned away or removed |

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Host
  participant E as engine.resolveTurn
  C->>H: action_intent (seat, secret, turn index, move)
  Note over H: checks the secret, the turn and the seat.<br/>Secret rounds: keeps the pick and sends lock_status until every seat has picked
  H->>E: the state and every seat's move
  E-->>H: the next state and the turn's events
  H->>C: state_sync (no secrets or hidden picks, the events, who has picked)
  Note over H,C: every screen plays the turn's recap and 3D beats from the turn log
```

## 7. The match in the diorama (`stage3d.ts`, `FoodFightHost.tsx`)
- `FoodFightStage3D.attach` saves the diorama and its environment, turns autosave off, deselects, switches to Explore
  and takes the diorama's own actors off the stage.
- Each species on the board is shown by `ceil(population / 3)` plants or animals (1 to 6, or 1 to 4 when more than 10
  species are on the board), at most 36, 52 or 66 in all by graphics quality, placed by the engine's `findSpot`. The
  first of each carries a label with its population and last change; a starving species is tinted red, and a glow
  marks a keystone (amber), a shield (blue) or a partnership (green). Tapping one opens its species panel.
- `playBeat` acts out each recap beat as it plays: species pop in with a ring and a call, boosts pulse, hunters lunge
  at their prey, the starving sit, the extinct dissolve, and Wild Cards change the weather; the camera turns to each
  beat's subject. With reduced motion the animation is left out.
- `detach(restore)` clears it all and puts the diorama and its environment back, restoring autosave after the reload;
  it leaves the reload out when the studio is closing or another habitat is about to load.
- `FoodFightHost` wires the session to the stage. Arena habitats load one at a time and the stage attaches only
  between loads (a client rejoining a match in another habitat loads that habitat first). An arena
  (`ff-arena-<habitat>`) is never saved, and in a student's diorama autosave is off for the match.

## 8. Screens (`src/ui/foodfight/`)
- **Lobby** (`FoodFightLobby.tsx`): the modes (Solo vs AI, Pass & Play, Host Online, Join Room), the habitat ribbon
  (arenas) or Standard / My Diorama (in a diorama), the rules (rounds, clock, Classic / Expanded, Turns / Secret), a
  row per seat (name, human or bot level, totem stepper and picker), +Player, +Bot and Start.
- **Match HUD** (`FoodFightOverlay.tsx`):
  - the top bar: Exit, a score capsule per seat (phones name only the seat whose turn it is), the round and clock,
    the view key and quick settings (recap pace, sound, overview camera, the guide);
  - the **turn recap** (`TurnRecap.tsx`): each resolved turn plays as beats — each move, up to four of the web's
    reactions in the order they happened (chosen by drama: extinctions, then hunts, starvation, booms, partnerships
    and recycling), then the scores — at
    Step (tap Next), Normal (1.85 s a beat) or Fast (0.7 s) pace, moves held 1.45 times as long; the pace is kept per
    device. It can be paused, skipped and replayed. Between turns the latest turn stays in the top bar as a ticker of
    event chips (the species' tile and its change, and the words on wider screens); tapping it, or Details, drops the
    **turn report** over the habitat: the scores it changed, every move and reaction as a line (tile, a short line,
    the change) and the population changes. The report floats clear of the dock and the side rail, so opening it
    moves nothing, and its lines scroll when the room is short;
  - the **web view** (`TrophicArenaBoard.tsx`): the board's food web, a band per trophic level, each species ringed by
    its threat (top arc: tan with no predators, red with the pressure) and how well it is fed (bottom arc, green),
    with its population, last change and owner's badge. It is laid out at the size it is shown, a band wrapping onto
    more lines when needed. `V` switches between the 3D view, the web over the 3D view (Hybrid, wide screens) and the
    web alone;
  - the **dock** (`FoodFightPanels.tsx`): the hand (a strip or a grid, filters for plants, plant-eaters and hunters,
    ✓ or ⚠️ for whether an animal has food on the board), the Wild Card, the powers, the board's species, the turn
    log, and a species panel (population, food and risk, Boost / Shield / Keystone). A first tap on a card shows its
    preview: the card's art with New or Boost, its population before and after, the score change, a warning when it
    would starve, and every other species it changes (for the Wild Card, the events it could draw); Play, or a second
    tap, plays it;
  - population changes look the same in the preview, the turn report, the recap's closing beat and the log: one line
    of tokens (`HudTokens.tsx`: the species' tile, name, new population and change) that scrolls sideways rather
    than wrapping, so a busy turn takes no more room than a quiet one;
  - an upright phone shows the dock along the bottom. A landscape screen (a phone held sideways, a tablet, a
    computer) shows it as a rail on the right under the top bar, with the preview below the cards and every panel
    filling the rail's height, and the overview frames the habitat in the room beside the rail
    (`Engine.setViewInset`);
  - a computer shows the lobby, the match HUD and the results magnified with CSS `zoom` (`hudZoom.ts`: 1.15 in a
    650 px window to 1.4 in a 1080p one), so each panel keeps the width it has on a phone and reads at about the
    size a phone does in the hand. A card is previewed when it is picked, as on a phone; hovering one only lights up
    its links on the web.
- **Results** (`FoodFightResults.tsx`): the champion, the standings (population, totem and web points, total), a score
  trend, and Exit, Setup and Play Again (a client waits for the host), in the dock along the bottom or the rail.
- **Keyboard**: arrows, Home and End move through the hand; `W` picks the Wild Card, `L` the log, `V` the views; `N`
  plays the next recap beat and `P` pauses; Escape backs out.
- **Accessibility**: real buttons whose labels give the numbers, a live region for each turn, gauges that say in words
  what their colours show, focus rings, and reduced motion, reduced transparency and higher contrast honoured.

## 9. Rewards (`src/game/progress.ts`)
- A finished match gives 35 XP, or 60 for a win. Each screen records it once a match, for the first seat it plays.
- Badges: **Food Fighter** (finish a match), **Apex Strategist** (win with a top predator), **Back from Extinction**
  (win after your totem went extinct and came back) and **Biome Champion** (win in 5 different habitats, not counting
  the Blank Diorama).
- Every species card played joins the Field Journal (15 XP the first time). Discovery banners stay quiet during a
  match, where they would cover the recap.

## 10. Checks
`node tools/foodfight-check.mjs` (`npm run check:foodfight`, about 30 s; it exits non-zero on a failure) checks:
1. **Hands**: in every habitat, 30 hands for random totems under both rules, each with 14 cards (or the whole pool)
   and a food chain from every totem down to a producer inside the hand;
2. **Matches**: 150 bot matches, 10 per habitat, across both rules, 2 and 4 seats and both turn modes: every board
   state valid, every match finished, every turn logged with valid recap beats, and 15 of them replayed from their seed
   and moves to identical results. It also reports how often plant-eater, hunter and top-predator totems win;
3. **Bots**: over 56 games each (8 rounds, taking turns), Ranger must beat Sprout at least 55% of the time and Apex
   must beat Ranger at least 52%. The games come in pairs: each setup (habitat, totems, rules, seed) is played twice
   with the bots trading seats and totems, so a strong totem or the first move helps both alike and only the bots' play
   decides a pair. They manage 70% and 54%; the matches' totem tiers win 39%, 35% and 33% of their seats.

Food Fight deals its hands from the food web, so a change to diets, food tags or `foodweb.ts` needs this check after
`tools/foodweb-check.mjs`. In the app (CLAUDE.md), play a match on a phone, a phone held sideways and a desktop
(`#fight=savanna`), play one in a diorama and see it come back, and try a room with a host and a player in two
browsers.

## 11. Open items
- **Rooms depend on the public PeerJS server** for signalling (and its relay servers when two devices cannot connect
  directly). School networks may block it, and players' names travel to the other devices. A school could run its own
  PeerJS server; the app has no setting for one yet.
- **The host never times a player out.** Clients ping every 5 s, but the host does not watch for silence, so a player
  who vanishes without the connection closing keeps their seat until WebRTC gives up.
- **Sea Wild Cards.** Coral bleaching and marine sanctuary cards were planned for the Coral Reef, Kelp Forest and Rocky
  Shore; for now the sea habitats get sea names for the Classic cards (and the Deep-Sea Vents names of their own) and,
  with Expanded rules, the Ranger Sanctuary only.
- **Water in the Blank Diorama.** Pond water was planned for a blank arena once an aquatic species is chosen; the
  Blank Diorama has no water, and no plankton or algae cards.
- **Egg-eaters and scavengers** count as threats on a species' gauge but take nothing from it in the tick unless a
  hunter is after it too (only hunting removes individuals), so its threat arc can be red at 0%.
- **Decomposers under Classic rules** (from a diorama, or a hand short of species) do nothing: the nutrient cycle is
  Expanded only.
- **Small text.** On a phone the match HUD's cards and chips use 9.5–11 px type (a computer magnifies it), small for
  younger players, and the HUD has not had a contrast audit.
- **The web view by keyboard.** The hand moves with the arrow keys, but the web's species are reached with Tab only.
