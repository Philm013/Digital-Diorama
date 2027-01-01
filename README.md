# Digital Diorama

**The classroom shoebox diorama, reimagined as a living 3D habitat you can build, explore, code and present.**

Students pick a biome, shape the land with landforms, sculpting and painting, fill it from a library of over a thousand models — some 450 real animals, plants and fungi, and the rocks, buildings, vehicles and furniture to set the scene —, label what they learned on toothpick flags, then bring it to life with Scratch-style block code — and finally present it with a narrated guided tour. Along the way they earn XP and badges, fill a field journal with the species they discover, and complete habitat quests for up to three stars. Runs in any modern desktop or mobile browser, and feels like an app on phones (top bar, bottom tab bar, pull-out trays; it can be added to the home screen to run full screen). Projects and progress save on the device, with no accounts.

Every 3D model is a module of code, with no model files to fetch: animals on six skinned rigs (mammals; birds; reptiles and amphibians; fishes; insects, spiders and crustaceans; and the other sea life — octopuses, jellies, anemones and corals, sea stars, sponges and worms), Wildform body plans for the remaining invertebrates and microscopic life, trees, garden and wild plants, fungi, rocks, buildings put together from parts, vehicles, the machines of a quarry and a forest, robots, furniture, minerals and rock samples, weather instruments, habitat tiles and beach finds. (The vehicles that were modelled in Model Maker Studio carry their shapes packed in their modules.) In the realistic look they wear photographs of real surfaces. The generators live in [`world-engine/src/assets/models`](world-engine/src/assets/models) and are code-split, so each one only loads when it is used.

---

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Open the printed address. The dev server listens on your network too, so a phone or tablet on the same Wi-Fi can open the *Network* address. For a production build:

```bash
npm run build
```

```bash
npm run preview
```

The build in `dist/` is a static site (relative paths), so it can be hosted on GitHub Pages, Netlify, a school server, or opened from any static file host.

Deep links: `#new=savanna` opens a new (starter) diorama of a biome (`forest`, `taiga`, `grassland`, `savanna`, `rainforest`, `desert`, `tundra`, `wetland`, `mountain`, `reef`, `kelp`, `shore`, `headland`, `deep`, `garden`, `blank`); add `&size=small|medium|large|huge` to pick its size, or `&model=1` for the finished example instead; `#open=<project id>` reopens a saved one; `#world=alps` opens the world builder there (`&seed=7&size=384`). A diorama opened from the home screen shows its `#open=` address, so reloading the page reopens it.

### Publishing on GitHub Pages

Every push to `main` builds the app and publishes it with GitHub Pages ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)). Pull requests run the same build as a check, without publishing.

- **Turn it on once:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. The site then lives at `https://<owner>.github.io/<repo>/`, and Actions → *Deploy to GitHub Pages* → **Run workflow** republishes it at any time.
- **Private repositories:** Pages for a private repository needs a paid GitHub plan (Pro, Team or Enterprise), and the published site is public on the internet either way.
- **Saved projects stay with the address:** dioramas are stored in each browser for the site they were made on, so ones saved on `localhost` won't appear on the Pages site. Move them with *Download project file* and *Open a file*.

---

## What students can do

### 🏠 Home
- **One screen, like a phone app:** a top bar (with your level and Settings), the home itself in the middle and, on phones, a bottom tab bar: **Home · Expeditions · My dioramas · Journal**. The home picks up where you left off with a big *Continue* card, and shows your ranger profile and your **Ranger training** progress (the next lesson, or the one to carry on with). First-timers get a short introduction, *How it works* in three steps (pick a habitat → bring it to life → earn ⭐⭐ to unlock more) and a *Start your first expedition* button instead.
- **Trays instead of long lists:** Expeditions, My dioramas and the Journal pull out from behind the tab bar over the home, to browse and load from. **Expeditions** is the *ranger path*: habitats grouped by the step that opens them, as small postcards (with *New*, *Done*, stars and how many of its species you've found); locked ones say how many more expeditions they need. Tap an open one for its briefing, name the diorama, choose the **size of the box** (Small, Medium, Large, Huge — or any size once unlocked) and **Start expedition!** **My dioramas** shows your saved dioramas newest first: tap to open, or use ⋯ to download or delete one; *Open file* loads a `.diorama.json`, and a search box appears once there are more than six. Tap the open tab again, tap the dimmed home, press Escape or drag the tray down to put it away.
- On wide screens (and phones held sideways) the tabs sit in the top bar and the trays are wider, with bigger postcards.

### 🎓 Ranger training: learning by doing
New users learn the studio inside their own first diorama, one small step at a time, by doing each thing themselves rather than reading about it.
- **A welcome, not a wall of text.** The first time a diorama opens, a welcome offers **Show me around** (about 8 minutes) or *I'll explore on my own*. Either way every lesson stays under **🎓 Learn** in the top bar (or `H`).
- **22 short lessons in 6 units**, ordered like the ranger path:
  1. 🌱 *Your first habitat*: Meet your studio · Look around · Bring it to life · Move, turn & resize · Discover species
  2. 💚 *Keep it healthy*: Ecosystem health · Who eats whom? · Quests & stars
  3. 🏔️ *Shape the land*: Landforms · Paint & water · Plant with a brush
  4. 📝 *Tell its story*: Labels & notes · Day & night · Walk inside
  5. 🧩 *Bring it to life*: Your first script · Weather · Sculpt by hand
  6. 🔭 *Present and go further*: Give a guided tour · Seasons · The Area tool · Build under water · Roam the wild

  Lessons about tools further along the path unlock with those tools (Code and Weather at *Trail Scout*, tours at *Explorer*…).
- **Each step points at the real control and waits for you to use it.** A lesson card says what to do; a glowing ring (dimming the rest of the screen) marks the button, panel or tab; a hand over the 3D view acts out gestures such as drag, pinch, two-finger slide, tap or press-and-hold, hovering over a real plant or animal when you need to tap one. The step moves on when the diorama shows it was done: the camera turned or zoomed, a producer or a plant-eater was added, something was moved, turned or resized, a hill was stamped, the ground painted, a label written, it became night, you walked in, a script ran… Read-only steps have *Next*.
- **No dead ends.** If the control isn't on screen, the card shows the way there instead ("👉 First, switch to 🔨 Build" with a *Go* button, "Tap 🛠️ Edit to see its tools", "Pick 🌿 Plants", "Open Land tools"), and controls scrolled out of their panel are scrolled into view. A step that was already done when it began shows ✓ with *Next*. A lesson that needs something first (living things, land rather than a habitat tile) says so and offers the lesson that helps.
- **Rewards and choice.** A finished lesson recaps what was learned, gives XP (once) and offers the next one. ✕ puts a lesson aside: the Learn button, the hub and the home screen offer to *carry on* from the same step, and a lesson in progress survives a reload.
- **Help at the moment it's needed:** quests have a **Show me how** button that starts their lesson, a completed expedition's *unlocked* card offers **Learn how** for every new tool, and the first visit to an empty box, to Build and to Code each shows a one-time tip pointing at the right place.
- **Learn & help** (the 🎓 Learn button, *More → Learn & help*, or the training card on the home screen) has the lessons by unit with progress, a searchable **How do I…?** (each answer can start its lesson), **Shortcuts** for the keyboard and touch gestures, and **Teachers**: a suggested first session, the ranger path, quests as a rubric, saving and sharing work, coding challenges, and the teacher-mode and tips switches.
- *Settings → Tips and the guided start* turns the welcome and the one-time tips off (or back on) for the device; lessons are always available.

### 🧭 The ranger path
- **Students build, not browse.** Every new diorama starts as the habitat's bare land, sky and climate — its creek, ponds and hills fitted to the chosen box size — and the student brings it to life with producers, plant-eaters, predators and decomposers.
- **An expedition is complete** when one of the student's own dioramas earns ⭐⭐ (10 quests). The quest tracker shows how many quests are left and what finishing will unlock.
- **Each completed expedition unlocks the next step:** start with the Backyard, Temperate Forest and Prairie, plus labels, landforms, painting, water, walking in, the food web and the guide; then
  1. 🥾 *Trail Scout*: Wetland & Savanna, **Code**, sculpt brushes, weather, mountain & island landforms, Large boxes;
  2. 🧭 *Explorer*: Desert, Taiga & the Blank box, guided tours, seasons, dune/mesa/canyon landforms;
  3. 🔭 *Field Naturalist*: Rainforest & Mountain Peaks, the Area tool, **Roam**, volcanoes, Huge and custom sizes;
  4. 🏅 *Habitat Expert*: Tundra, Rocky Shore & Coastal Headland, species from every habitat, sea floors to build on, ready-made lands;
  5. 🐋 *Ocean Explorer*: Coral Reef, Kelp Forest & Deep-Sea Vents, AR/VR.
- A celebration lists everything a step unlocks. Locked tools and habitats show a padlock; tapping one explains what opens it. Quests for locked tools (code, tour) appear once they unlock.
- **Example dioramas** — the finished, fully stocked habitats — unlock per habitat once the student has completed an expedition there, to compare with their own. They don't count towards the path.
- **Teachers:** *Settings → Unlock everything (teacher mode)* on the home screen opens every habitat, tool and example on that device. Profiles from before the path count dioramas that already had ⭐⭐ as completed.

### 🌍 The world builder
Whole countries, from a farm and its surroundings (128 m) to half a kilometre, planned on a live map and then opened as a diorama like any other. It is on the home screen, under *Expeditions*.
- **Five steps.** *Place*: 19 countries, from a river valley and the Alps to the Arctic coast, the Sahara, the Amazon and a tropical island, each with its own climate, plants, animals, houses and customs. *Land*: its size, its form (valley, hills, mountains, plains, canyon, dunes, coast, island, wetland), how high, how rugged, its river and lakes. *Nature*: woods, flowers, rocks, wildlife. *People*: from nobody to a small town, with farms and 16 places of work such as a quarry, a harbour, a camp site or a research station. *Check*: the land is looked over.
- **The map is the finished land**, not a sketch of it: every change draws it again in two to four seconds, with the roads, houses, fields and animals as they will stand.
- **Put it on the map yourself:** mountains, hills, hollows, lakes, woods and clearings by a tap; rivers and roads by drawing them; the village, farms, castles, places of work where you want them. What the land has laid out by itself can be dragged by its pin. Everything can be undone.
- **A review with fixes.** The land is checked for realism, accuracy, cohesion, balance and variety, the way someone who knows the country would look at it. What could be better comes with *Show me* and a button that puts it right.
- **In the studio** a large environment has a **World map** (*Explore → Map*, or `M`): where you are, where you could go (a tap goes there), what grows where, and the review of the land as it stands now. *Change the plan* goes back to the world builder and lays the land out again; what you placed yourself stays, and a copy of what was is kept.

### 🏆 Play
- **Ranger profile:** pick an avatar and name; XP raises your level through ranks from *Seedling* to *Planet Keeper*. XP comes from discovering species, placing things and finishing quests.
- **Field Journal** (`J`): every species you tap in Explore is recorded with its card. Your ranger card sits at the top; under it the *Species* and *Badges* tabs and the Animals / Plants / Fungi filters (with a search of your discoveries) stay in reach while the collection scrolls. Each group shows how much of it you have found; found species show their 3D portrait edged in their food-web colour, and ones you haven't found yet show as silhouettes with a habitat to look in, so there is always something left to find. Tap a discovered one for its full card: a real photo beside its 3D model, what it eats and what hunts it across its habitats, which habitats it lives in, how it is doing in the wild, a description, a range map and links to find out more. On phones the Journal is a tab of the studio: it pulls out over the diorama like the home screen's trays, keeping the top bar and tab bar, so another tab (or ✕, Back, or dragging it down) leaves it; a species card opens on top of it as a panel of its own with its own ✕ (the Journal's edge peeks out behind it), Back closes just the card and a tab leaves both.
- **Quests & stars** (`Q`, or tap the quest count under the diorama's name): each diorama has 16 quests (discover 5 species, plant 3 producers, build a 3-link food chain, add a decomposer, provide water, write labels and research notes, see it at night, walk inside, code something, give a tour…). 5, 10 and all 16 quests earn one, two and three stars. A tracker in the corner (on phones, a bar under the top bar) shows the next steps; the full list is a set of game cards in the HUD's dark glass, filtered by All, To do or Done, each with *Show me how* where a lesson teaches it.
- **Ecosystem health** (0–100; tap the heart in the top bar: a popover on wide screens, a dark HUD panel above the tab bar on phones and tablets) scores variety, producer/consumer/decomposer balance, whether every animal has food here (food it can really catch), the energy pyramid, food-chain length and water. It explains each part and suggests what to add next.
- **20 badges**, such as Food Chain Champ, Recycler, Night Owl, Storm Chaser, Four Seasons, Code Wrangler, Tour Guide, Ant's-Eye View and World Traveller, each celebrated with a banner, confetti and sound. Ecosystem badges come from the student's own changes: a goal that a ready-made habitat already meets counts only after it has been lost and reached again. Sounds and effects follow the Settings switches and *reduced motion*.

### 🧭 Explore
- Orbit, pinch-zoom and pan around a diorama that sits in a cardboard **shoebox** (or a **museum case** with a brass name plate, or a **floating island**). Walls fade away from any angle so nothing blocks the view.
- The **painted backdrop** on the box walls is alive. Its landscapes are painted in perspective: mountain ranges with foothills, valleys and snow lying in the gullies, a volcano with a snow cap, mesas banded with strata, dunes, icebergs, sea cliffs and reefs, woods of individual crowns, spruces, palms, acacias and saguaros, fields that shrink into the distance. The painting knows which way every slope, crown and roof faces, so it is lit by the painted sun as it crosses the sky: faces turned toward it brighten and the others fall into shadow, gold at dawn and dusk, moonlit at night. Clouds are heaped and lit from the sun's side, white at noon and pink at sunset; the sea mirrors the sky with a glitter path under the sun or moon; windows light up after dark; morning mist lies in the valleys; and at night the Milky Way crosses the sky. It is painted in three depths (far away, middle, close up) that slide apart as you turn the camera, like a view through a window. Clouds drift with the wind, treetops sway, and each habitat has its own wildlife and effects: songbirds, a V of geese, vultures circling on thermals, gulls and parrots by day, fireflies over the meadow at night, the northern lights over the taiga and the ice, heat haze over the desert, glinting water, and fish schools and bubbles under the sea. Distant hills take the colour of the hour (gold at sunset, blue at night) and vanish into mist or fog; rain, snow and lightning cross the painting too. The scenery follows the seasons (autumn leaves, bare winter trees, spring blossom, snow on the hills and peaks), and the painted ground at the foot of the wall takes the colour of the diorama's own ground.
- **Backdrop** (World & land panel) changes it: pick a scene from painted postcards; **mix & match** paints the far, middle and close-up parts from different scenes (alpine peaks behind a savanna, say) or leaves one empty; recolour any part; make the hills and mountains taller or lower; set the cloud cover; turn the moving animals and the depth effect on or off; **New brushstrokes** repaints the same scene with new shapes. The 🌍 World code blocks include *paint backdrop* and *backdrop animals on/off*.
- **Tap any organism** for an info card (the first tap adds it to the Field Journal): a **real photo** of the species with its 3D model in the corner, common & scientific name, Kingdom › Phylum › Class › Order › Family, producer/consumer/decomposer role, diet, IUCN status, a fact, real size and how much it is magnified, what it eats here and what eats it — plus the student's own research notes, where it stands on the IUCN Red List (a scale from Least Concern to Critically Endangered), a short description, a range map of where in the world it lives, and links to Wikipedia and iNaturalist (with how many times people have recorded it there). *Read* speaks it aloud.
- **Labels** puts paper flags on toothpicks next to every species (on by default, one flag per species; students can rewrite the text). When flags would overlap, the nearer ones, the selected object's and the students' own labels stay; the rest fade out until you zoom in.
- **Food web** shows who eats whom among the organisms actually in the diorama, each as its 3D portrait in a ring of its food-web colour, laid out by trophic level, with sunlight under the producers and a recycling band where decomposers break down dead matter and return nutrients to the plants. The web is laid out for the width it is shown at, so a row that doesn't fit wraps onto another line and a phone never has to scroll sideways. Tap any organism to light up what it eats and what eats it, with its trophic level: its details sit beside the web on wide screens and phones held sideways, and on phones in a card docked under it (a short card first; ⌃ for everything), so the lit-up links and what they mean are on screen together; **What if…?** shows who would go hungry if it disappeared (and which prey would lose a predator). Animals with nothing to eat are flagged, with species of the habitat that would feed them and an **Add** button. **Food chains** traces the longest chains to each top predator (picking one, from a chain or a list, scrolls the web to it), the key explains the colours and lines, and *Scavenging & eggs* adds those links on request.
- **How the web is worked out:** diets name foods (“small mammals”, “fish”, “nectar”) or exact species (pandas eat bamboo, monarch caterpillars milkweed). Every animal counts as the foods its class and body size make it, and hunters only take prey they can really catch — about their own size, far bigger for pack and ambush hunters (wolves take moose, lions zebra, crocodiles wildebeest), never top predators, and not prey too tiny to bother with (eagles don't hunt hummingbirds). Scavengers eat the remains of large animals, nest raiders eat birds' and reptiles' eggs, and parasites live on hosts of any size. Some food is always there without being placed: dead matter for decomposers, aphids on land plants, and plankton and algae wherever there is water. Partners (clownfish & anemone, cleaner shrimp & fish) never eat each other. The diagram, info cards, ecosystem health, quests, the tour order and the code blocks (*nearest food*, *predator within…*) all use this one model.
- **Guide** is a field-guide page for the habitat under a painted postcard of it, in three tabs: *The habitat* (summary, climate, where in the world, adaptations, threats, words to know and questions to think about), *Who lives here* (the habitat's species by food-web role, marking the ones in your diorama and showing the ones you haven't discovered as silhouettes; tap a found one for its card) and the live quest *Checklist* — a ready-made rubric.
- **Walk in** drops you inside the diorama at the eye level of a person, fox, frog or ant (WASD, Shift to run), or lets you fly over it as a 🦅 bird (Space climbs, C dives). On touch, a joystick appears wherever your thumb lands; push it to the rim to run. ⬆ jumps; underwater, hold ⬆/⬇ to swim up and down.
- **Roam** walks you out of the box into an endless landscape of the same habitat. Around the box, the land is the diorama's own habitat carried on — the same hills and ground, its creek winding away across the country — joined seamlessly to its real edges, then it opens into a wider world of foothills, a few lakes and, further off, big mountain ranges. Only lakes and rivers hold water; other hollows are dry ground; its own plants grow across the world, its animals wander it, and grass and flowers carpet the ground near you. The top bar and labels step aside, a compass shows the way back (🏠 takes you there), and on browsers that allow it the view can go full screen. On a sea floor the walk goes on under water: the reef, the kelp forest or the sand carries on as far as you can see, with its own corals and weeds, and its fish. Nothing out there is saved: the land is the same each visit.
- **AR table** (phones/tablets with WebXR AR) places the diorama on a real table through the camera; **VR** (WebXR headsets) shows it at table height in front of you. These buttons only appear on devices that support them.
- **Time of day**, a day–night cycle, **weather** (clear, cloudy, rain, storm with lightning, snow, fog), a whole **day of weather** (a cold front with its line of storms, fog that the sun burns off, rain turning to snow, the polar night with its northern lights) that runs over the diorama with a chart of the day to drag through and a weather station's readings — in Build, students change the readings hour by hour and watch what the sky does —, **seasons** (trees and grass change colour; winter brings snow cover) and **wind**.
- Animals live on their own: they wander, graze, peck, circle overhead or swim in loops; fireflies and glowing fungi light up at night. Mammals walk, trot and gallop with their feet planted on the ground, changing gait with speed as real animals do; hoofed animals lie down to rest while dogs, cats and bears sit.
- **The world lives, too.** Rivers flow, surf breaks on the beach, ripples run out from whatever touches the water, and light plays on the bed; one can look and swim into the sea, a lake or a stream. Clouds, rain, snow, puddles and rainbows follow the weather, windmills and weather vanes the wind. Smoke rises from chimneys on cool days and in the evening, lamps and windows light up after dark, and mist lies on a lake at dawn.

### 🔨 Build
- **Library** of 1,278 things with pictures on eleven shelves — animals, plants, fungi, rocks, water, sky, shells and stones, structures, vehicles, furniture and habitat tiles —, filtered to fit the current habitat (or *All*), searchable by name, scientific name, class or phylum and by everyday words (*couch* finds the sofas), and colour-coded by food-web role, with marks for what is already in the diorama and what you have discovered. Tap to add one in a free place near the centre of the view, or drag it onto the diorama.
- **Things go where they belong.** A mug stands on the table it is dropped on, a picture or a mirror hangs on the wall, a lamp under the ceiling; an animal perches on a plant, a rock, a roof or a car; boats float, bridges and jetties rest on their banks. What stands on something goes along when that is moved, turned, resized or driven. A building gets level ground, with soft slopes round it, as part of the same step to undo (**Level the ground here**, under *Place*, does it again where it was moved to), and the plants in its way make room and come back when it is gone.
- Drag objects to move them. A **context bar** above the selection (on phones, at the top of the Edit panel) turns, resizes, duplicates, focuses, deletes or opens it in Code; on touch, **long-press** picks an object up and a second finger **twists** and **pinches** it. Keys: `R` / `Shift+R` turn, `+` / `−` resize, `1` `2` `3` switch Explore / Build / Code.
- The inspector (Place · Label · Look · Info) sets direction, size, flying/swimming height, label text, research notes, animation, and the settings of its shape and colours that do something for this very piece, in plain words and with the colours it really wears (generated from the `params` schema of its module).
- **Land tools** (World & land panel), in five tabs. A switch turns all of them between **⛰️ Land** and **🌊 Sea floor**, and a sea floor is built exactly like dry land:
  - **Landforms** — stamp a hill, mountain (snow-capped when tall), volcano, mesa, plateau, ridge, cliff, canyon, valley, crater, lake, island or sand dune. Tap the land to place one, or press and drag to size it (stretched ones point the way you drag). A see-through preview shows the new shape first; size, height and direction sliders and *Paint the ground to match* (rocky cliffs, snowy peaks, sandy shores, layered canyon walls) are in the panel. `[` `]` resize, `R` turns. Below the landforms, *Rocks & outcrops* (boulders, flat rocks, spires, basalt columns) and *Water features* (a geyser, hot-spring terraces, an iceberg) are placed like any object. On the sea floor: bommies, patch reefs, spurs and grooves, drop-offs, atolls, sandbanks, sand channels, blue holes, boulder reefs, pinnacles, seamounts, trenches, vent fields and tide pools.
  - **Area** — select some land with a **box** or **oval** (drag across it), the **lasso** (draw a loop around it) or the selection **brush** (paint over it; *Take away*, or Alt, paints land back out, and painting on any selection adds to it; `[` `]` size the brush). Pick what grows there — mountains, hills, plains, dunes, a canyon, mesas, volcanoes, a lake, a river, marsh, islands or a coast — and its ground style (suits the landform, this habitat, or any of 20 styles), height, ruggedness and how soft its edge is, then **Generate**. Mountains, hills, volcanoes, mesas, islands and dunes are made of the same landforms as the stamps, laid out to fill the shape (a range with one main summit, a chain of buttes, crescent dunes facing one wind), so an area looks just like stamped landforms; with *Suits the landform*, mountains, hills, volcanoes, mesas and canyons paint only themselves and leave the ground around them as it was. A canyon or a river follows the middle of the shape, so a winding band painted with the brush becomes a winding gorge or river. **Try another** swaps the result for a new variation; *Plants: some / lots* also plants it with what grows on that ground; *Repaint the ground only* keeps the shape. A selection that reaches past the diorama's edge carries on through it, so a lake or river can meet the cut-away.
  - **Sculpt** — raise, dig, smooth, flatten and roughen brushes. They work like an airbrush: press and hold to keep building a hill or digging a hole in one spot, or drag to shape; only the area under the brush is rebuilt, so sculpting stays smooth on phones, and the grass rides along with the ground.
  - **Paint** — 25 ground types (grass, meadow, forest floor, dry grass, jungle, soil, mud, sand, desert sand, rock, gravel, tundra moss, snow, ice, scree, cliff rock, volcanic ash, red clay, salt flat, heather, marsh reeds, pebble beach, dirt road, ripe crops, tall prairie grass) and 11 for the sea (sandy seabed, shell sand, coral rubble, living reef, pink coral rock, seagrass meadow, seaweed rock, kelp forest floor, mussel bed, deep-sea mud, vent crust) or **✨ Auto**, which picks the ground from the shape of the land; *Auto-paint the whole diorama* repaints everything to match.
  - **Plant** — brush a whole mix onto the land, the one of your habitat or of another, or one kind you pick; *Take out* thins it again. Every kind settles only where it would live: on the ground it likes, at its depth of water, on ground no steeper than it can hold on to. That goes for trees and meadows as for corals, sponges, seagrass and kelp. Hundreds of plants cost the device little; tap one to look at it, pick it up as an object of its own, or take it out. They count in the food web, the health score and the quests.

  Neighbouring grounds run softly into each other, or meet along a ragged edge where they do in nature (worked out for every pixel by the ground's shader), and grass, flowers and pebbles stop where their ground does. In autumn the ground turns with the trees. New landforms and areas fade into the land around them. Lakes, rivers, islands and coasts add water when the diorama has none. Plus: grass density, and the **water** — its level, its kind (clear, lake, silty, glacier milk, sea, lagoon…), waves, clearness, currents and, in the sea, **coral bleaching**: turn it up and the corals, anemones and giant clams lose their colour, as they do when the sea gets too warm. Stones set into a stream part it, and where water drops at least 0.8 m free there is a waterfall, with its spray. The sides of the land are a cut through soil with its stones and jointed layers of rock, and through the water where ponds meet the edge.
- **Top view** (`T`, or the map button over the 3D view) looks straight down with a metre grid — drag to pan, pinch or scroll to zoom — which makes selecting areas and placing landforms easy. Every land tool works in it.
- **Diorama size**: Small 24 × 16, Medium 40 × 28, Large 64 × 44 or Huge 96 × 64 m, or any size from 12 to 128 m. Growing adds new land of the same habitat around the edges — its hills, ground pattern and creek carry on, joined exactly to the old edge without stretching it — and shrinking trims them (anything left outside is removed, after asking). Every habitat picks its size when it is created; Large, Huge and custom sizes unlock along the ranger path.
- **Ready-made lands** (World & land panel) lay the whole land anew: every habitat's own (with *Another* for a new one each time) and its other lands, planted or bare, or a finished habitat tile (beach, marsh, mangroves, frozen lake, lake, cave, groundwater cut-away). What you placed yourself stays.
- **Display** (World & land panel): the look is **🎨 Drawn** or **📷 Realistic**. In the realistic look the ground, rocks, walls, roofs, furniture and bark wear photographs of real surfaces with their relief, the trees wear photographed leaves, and glass, metal and wet things mirror the sky. It is saved with the diorama; a new one starts with it unless the device is set to *Fast*. The pictures are fetched as they are needed (a few MB the first time), and plain colours show until they are there. The frame (shoebox, museum case or island), the labels and true sizes are here too.
- Undo/redo, duplicate, delete, autosave, download/open `.diorama.json` files, save a picture.

### 🧩 Code
A Blockly workspace with the Scratch-like *Zelos* renderer. Every object has its own scripts (like Scratch sprites) and there is a **World** stage for weather, time and camera. Press **Play** (green) to run everything; **Stop** puts every object back exactly as it was built. Click any stack to try just that stack. Running blocks glow. Each object offers one-tap **starter ideas** (wander, say hello when tapped, find food, run from predators, fly in circles, sleep at night, camouflage, quiz question, have a baby; for the World: day–night cycle, storm show, seasons, narrated intro). Biome templates come with a few scripts already — e.g. on the savanna the lioness hunts while zebras and gazelles flee.

| Category | Blocks |
|---|---|
| **Events** | when ▶ clicked · when this is tapped · when key pressed · every N seconds · when it becomes night/day · when I touch … · when I receive · broadcast (and wait) |
| **Motion** | move N m · turn ↻/↺ · walk/run to … · wander · follow · run away from · circle around · point in direction / towards · go to · go to x y · glide · fly to height · change height · jump · spin · if on edge, bounce · x, y, height, direction |
| **Looks** | say / think (for N s) · play animation (walk, trot, gallop, graze, flap, glide…) · animate automatically · turn joint (head, jaw, tail, wings…) · set/clear colour · glow · see-through · size · show/hide · set label · set any design parameter (e.g. coral *bleaching*) |
| **Sound** | make my animal sound · play sound (26 synthesised sounds) · speak text · volume |
| **Control** | wait · repeat · forever · if / if-else · wait until · repeat until · stop · clones |
| **Sensing** | touching? · distance to · in water? · nearest animal/plant/food/predator · *property* of … · ask & answer · key pressed? · is it night? · time of day · timer |
| **Ecosystem** | eat … · nearest food · nearest predator · predator within N m? · energy · grow · have a baby · sleep |
| **World** | time of day · day–night speed · weather · season · fog · wind · water level · captions · camera look/follow/overview · add a new species · shared values |
| **Operators / Variables / My Blocks** | maths, comparisons, logic, text, variables, and custom blocks (functions) |

Food relations come from a species database, so *nearest food* for a lion finds a zebra, and *nearest predator* for a zebra finds the lion.

Teachers will find ready-made **coding challenges** in *🎓 Learn → Teachers* (predator–prey chase, nocturnal owl, chameleon camouflage, water-cycle story, quiz, population model).

### 🎤 Present
**Tour** visits each species (the ones with research notes first) in food-chain order — producers, plant-eaters, predators, decomposers — flying the camera to each and optionally narrating the student's notes. Its card docks along the bottom in the HUD's dark glass (a step for each stop along its top edge, the species' portrait, its fact or notes, *Back*, *Next*, *Auto* and *Narrate*), and the view keeps each stop centred above it.

### ⚔️ Food Fight
A turn-based food-web game for 1–4 players, played in any of the 16 habitats or in a student's own diorama.
- **Starting a match:** the home screen's *Food Fight* tile opens it in a fresh habitat (the lobby switches between them); inside a diorama, *Food Fight* on the Explore bar (or in More) starts one with the diorama's own living things as the opening ecosystem, and puts the diorama back exactly as it was afterwards. `#fight=savanna` opens the lobby in a habitat, `#fight=K7M4` joins a room.
- **How it plays:** each player chooses a **totem animal** of the habitat. The habitat starts with two plants and no totems, and everyone shares one face-up hand of 14 species cards (always including a food chain down to the plants for every totem) plus a Wild Card. A turn is one card: introduce a species, or boost one already there. Then the food web reacts: plants regrow and are grazed, animals share out their food, hunt, thrive or starve, and a species that reaches zero goes extinct (a totem can be brought back once there is food for it again). Points come from the totem's population — 2 a head for plant-eaters, 3 for hunters, 4 for top predators — plus a bonus for thriving food beneath it.
- **Choices in the lobby:** *Solo vs AI* (bots: 🌱 Sprout, 🧭 Ranger, 🦁 Apex), *Pass & Play* (2–4 players on one device; in secret-pick rounds the screen asks the others to look away), *Host Online* and *Join Room* (a 4-character room code; devices connect over WebRTC, introduced to each other by the public PeerJS server, so the school network has to allow it). Rounds (6, 8 or 12), a turn clock, turns taken in order or all at once in secret, and *Classic* or *Expanded* rules: Expanded adds decomposers and soil nutrients, partner species, Wild Cards of the habitat's own (a blizzard, a superbloom, a fungal boom…) and three powers each (🛡️ Adapt, ⚡ Surge, 🌟 Keystone).
- **Watching it happen:** the species appear in the diorama in numbers that follow their populations; every turn is replayed step by step (who played what, then who ate, starved or boomed, then the scores) at a pace the players choose, with the animals acting it out, and Wild Cards change the weather and the time of day. The **Visor** lays the live food web over the scene: each species ringed with how hard it is hunted or grazed (top) and how well it is fed (bottom). Hovering or selecting a card previews what it would change (as if nobody else moved).
- **Rewards:** XP for every match and a win, four badges (Food Fighter, Apex Strategist, Back from Extinction, Biome Champion), and every species played joins the Field Journal.
- The rules in full, with their numbers, the bots and the rooms are described in [`FOOD_FIGHT_PLAN.md`](FOOD_FIGHT_PLAN.md), which also lists the work still open.

---

## The habitats

| Biome | Base | Highlights |
|---|---|---|
| 🍂 Temperate Forest | a river with rapids between rocky banks | an oak wood with an understory of bracken, bluebells, foxgloves and moss, deer, red fox, a black bear waiting for fish, raccoon, owl, woodpecker, kingfisher, fire salamander, mushrooms on a fallen log, earthworms |
| 🌲 Boreal Taiga | a deep, clear lake in the snow | spruce, fir & larch, blueberries, reindeer lichen, moose, wolf pack, lynx, reindeer, beaver, otter, falling snow |
| 🌾 Prairie Grassland | rolling plains of tall grass, prairie potholes | big bluestem, goldenrod, milkweed, coneflowers, sunflowers, bison herd, pronghorn, coyote, badger, peregrine falcon, monarchs, bumblebees |
| 🦁 African Savanna | waterhole | umbrella acacias, a baobab, red oat grass, elephants, giraffes, zebras, gazelles, lions, cheetah, hyena, rhino, hippo, crocodile, ostrich, African fish eagle, termite mounds |
| 🦜 Tropical Rainforest | a waterfall and its misty river | kapok giants with buttresses & lianas, palms, banana, tree ferns, bromeliads, heliconia, monstera, pitcher plant, jaguar, anteater, capybara, macaws, toucan, tree & dart frogs, chameleon, python, glowing fungi |
| 🌵 Desert | dunes with an oasis | saguaros, Joshua tree, prickly pear, barrel cactus, agave, creosote, date palms, camels, fennec fox, bighorn, sidewinder, gecko, scorpion |
| 🐻‍❄️ Arctic Tundra | icy coast | arctic willow, cotton grass, reindeer lichen, purple saxifrage, iceberg, polar bears, arctic fox, reindeer, seals, puffins, arctic char, Arctic bumblebees |
| 🦩 Wetland Marsh | winding channels between low islands | a bird hide and a boardwalk, bald cypress with Spanish moss, willows, reeds & cattails, water lilies, lotus, flytrap & sundew, alligator, heron, crane, spoonbills, ducks, beaver, otter, bullfrogs, dragonflies |
| 🏔️ Mountain Peaks | a waterfall and its brook below granite crags | a wood of fir, spruce & larch, edelweiss, heather, lupines, snow leopard, mountain goats, ibex, bighorn, bear, bald eagle, falcon, alpine newt |
| 🐠 Coral Reef | fringing reef with spurs and grooves, bommies and a sandy lagoon (or a lagoon, a drop-off, sand flats) | seagrass, clownfish & anemone, tangs, lionfish, seahorse, manta ray, young great white shark, sea turtle, giant clam, crown-of-thorns |
| 🦦 Kelp Forest | boulder reef with ledges and sand channels under a canopy of giant kelp (or sand flats) | sea otters, urchins, sea stars, octopus, seal, shark, lobster |
| 🦀 Rocky Shore | rock platform with tide pools and surge channels | crabs, sea stars, urchins, anemones, puffins, pelicans, and beach finds (conch, sand dollar, crab molt, mermaid's purse, sea glass, driftwood & lost net) |
| 🌬️ Coastal Headland | sea cliffs with coves, a sheltered beach, heath and turf, footpaths | a weather station with its mast, windsock and wind turbine, a lighthouse, a keeper's cottage, a weather buoy and a fishing boat; sycamores, shore pines and gorse bent by the wind, heather, marram grass; puffins, gulls, peregrine falcon, sheep, rabbits, seal, dolphin; a cold front passes over the example |
| 🌋 Deep-Sea Vents | black smokers on a dark plain of ooze and pillow lava (or the plain alone) | giant tube worms, glass sponges, Venus’ flower baskets, lamp shells, sea cucumbers, nautilus, giant Pacific octopus; its food web starts from bacteria, not from sunlight |
| 🏡 Backyard Habitat | a garden with a pond | a house with a patio, a shed, fences and a hedge, flower beds, vegetable beds, an apple and a cherry tree, sunflowers, daisies, clover, dandelions, songbirds, hummingbird, squirrel, chipmunk, cottontail, hedgehog, box turtle, toad, bees, monarch, ladybird, fireflies, snail, earthworm |
| 📦 Blank | flat meadow | build anything |

Many habitats have more than one land to start from: river rapids, a mountain stream or a mountain lake (forest, taiga, mountains), a jungle waterfall, a cenote or a mangrove estuary (rainforest), winding channels (wetland), a reef island, a seagrass lagoon or a drop-off (reef), a surf beach (shore), and plain sand or ooze under the sea.

**Plants.** Conifers (Norway spruce, balsam fir, Scots pine, Atlas cedar, larch, coast redwood, bald cypress), broadleaf and flowering trees (oak, maple, birch, cherry, apple, hawthorn, baobab, kapok, mangrove), palms, desert plants, tundra shrubs, bamboo, banana and tree fern, plus wildflowers, garden flowers, grasses, ferns, mosses, lichens, aquatic plants and giant kelp. They follow the seasons (blossom, autumn colour, bare winter branches), light shines through their leaves and petals, and each is built at three detail levels.

**What people build and use.** 142 buildings and places are put together from one kit of parts: homes from a log cabin to a brick terrace, farms, shops, places of worship, castles and ruins, workshops and mills, harbours, camps, bridges, playgrounds and hides for watching wildlife. Doors open for whoever walks in, windows light up at night, chimneys smoke. The parts are there on their own too, with garden and farmyard things, 61 vehicles (cars, trucks, buses, trains, boats, aircraft), 234 pieces of furniture for every room and the patio, and the instruments of a weather station.

Small creatures are shown magnified so they can be seen (an ant-sized ladybird becomes ~35 cm; microscopic water bears are magnified ~600×). The info card says how much, and **Settings → True sizes** turns magnification off.

---

## Architecture

```
world-engine/    the World Engine: everything that makes a world, shared with other apps (this is the app's own copy, so it
                 builds on its own; see "The World Engine" below)
  src/assets/    what the library holds and how it is built: catalog (every library entry), data-* (its tables: species,
                 structures, vehicles, furniture; data-diet: body masses, hunting reach, diet corrections, partners;
                 data-remap: Wildform species built on better-matching rigs), foodweb (who eats whom, food webs, chains,
                 removal impact, suggestions), find (the library's search), settings (what of a piece can be set, in plain
                 words), modules (lazy loaders for the models), builder (quality tiers, prototype cache and cloning,
                 orientation, exhibit scale, mesh consolidation, rig discovery), thumbs/ and sizes.json (a picture and the
                 size of every piece), tuning.json (per-asset params saved from the workbench)
  src/assets/models/  the procedural generators, grouped by the kit they are built on:
                   rigs/         the mammals (mammals/animals.mjs grows and poses them, mammal-rig.mjs makes them models),
                                 and the bird, herp, fish, bug and sea-life rigs on one sweep engine (kit.mjs)
                   wildform/     the Wildform body-plan engine and its species plans
                   structures/   building parts, the plans that put them together (plans/) and what they share (lib/)
                   vehicles/, furniture/, garden/, weather/   each on a kit of its own (kit.mjs)
                   water/        habitat tiles, props, flocks and weather on one water-world library (kit.mjs)
                   beach/, aquarium/, plants/ (Worldflora, deciduous trees), rocks/, added/   self-contained modules
                   flora/, builtin/, proc/   TypeScript models (trees, herbs, corals and seaweeds; fungi, a fallen log,
                                 termite mound, nest, seal and whales) on a vertex-coloured geometry kit
  src/materials/ 249 photographed materials (library, files/), how a surface wears one (dress), how they are fetched and
                 kept on the graphics card (photos), and the trees' photographed leaves
  src/biomes/    templates (16 habitats + guides, their other lands and example dioramas), gardens (what grows on each kind
                 of ground, in layers), populate (a template → the plants and animals it holds, laid out from a seed),
                 make (a whole new world from a habitat, a land and a seed)
  src/land/      Terrain (heightfield + paint + water levels), terrainGen (biome recipes as fields defined everywhere, fitted
                 to a box size; carrying land on past the box for resizing and Roam), waters, headland and seafloor (the
                 shapes of streams, lakes, beaches, cliffs and sea beds), ground and groundTypes (36 kinds of ground, how
                 they meet, and their per-pixel shader), strata (the cut sides), landforms (ground styles, landform stamps,
                 area generators built from the stamps), areaShape (selected areas: boxes, ovals, and lasso or brush shapes
                 as coverage plus a distance to the outline), seat (a land laid round what stands there already),
                 HeightProbe (GPU top-down height maps for habitat tiles)
  src/edit/      the land tools: LandEditor (stamps with their preview, area selection, try again, auto-paint, levels, water,
                 level ground under a building), Gardener (planting), Strokes (the brushes that are held down), edits (a
                 landscape told as a list of edits), host (what they ask of an app)
  src/cover/     Planting (trees, plants, rocks and corals by the hundred: near ones whole, far ones as pictures),
                 Groundcover, GrassField and seabed (grass, flowers, pebbles, seagrass and shells by the kind of ground)
  src/water/     RealWater (deep water: a sea of waves, flowing streams, surf, rings, light on the bed) and its parts, Falls
                 and Spray, looks (clear, peaty, glacier milk, sea…), Water (the plain surface for the Fast tier and headsets)
  src/sky/       Sky (time-of-day palette & dome), Heavens (clouds, lightning, rainbow, northern lights), Weather and
                 Precipitation, surface (snow, wetness and puddles on every material), forecast (a day of weather), Puffs and
                 Motes (mist, smoke, pollen, fireflies)
  src/world/     Scenery (land, water, sky, light and plants, drawn together through Stage), Places (what goes on tables,
                 walls and the ground), placed (how high each kind of thing stands), World (a whole world for a simple app)
  src/backdrop/  Frame (shoebox / museum / island + painted backdrop with a live sky shader), backdrops (the scenes, layer
                 by layer), backdropPainter (paints a scene pixel by pixel in a worker: landforms as height fields seen in
                 perspective, heaped crowns and clouds, plus a relief map the shader lights from the painted sun)
  src/region/    large environments, made from a plan: land, rivers, coasts, roads, villages, places of work; their review
  src/motion/    legIK (plants a mammal's feet and fits it to the ground), turnBlend, drivers (wheels, rotors, doors, what the
                 wind turns), life (what a model does by itself)
  src/core/      document types, sizes (size presets), pace (fewer pixels on a slow device), and what the shaders share: air,
                 wind, sea, film
src/
  main.tsx       entry: the app, or the harness (?harness=1: a biome rendered without the UI, for automated checks)
  biomes/        factory (a habitat → a diorama document, with its labels, notes and starter scripts)
  engine/        the app's three.js side: Engine (renderer, camera, loop, picking, undo; the host of the land tools), Actor
                 (placed object: animation clips, procedural rig idle/gait, ambient behaviour, labels, speech bubbles),
                 Placing (what stands on what, and goes along with it), Nearby (far buildings and animals drawn simply),
                 WalkMode (first person, flying, roaming), XRMode (WebXR table-top AR/VR), EndlessWorld (streamed terrain
                 chunks with LOD and skirts, chunk water, instanced plants, roaming animals)
  code/          Blockly blocks & async JS generators, toolbox, theme, compile (workspace → async functions), runtime
                 (threads, events, clones, snapshot/restore, block API), recipes, sound (WebAudio synth, speech,
                 ambience)
  storage/       IndexedDB projects (localStorage fallback), export/import, settings
  learn/         Ranger training: lessons (units, lessons and steps, each step's target and the check that notices it
                 was done, from a snapshot of the diorama, camera motion and moments), store (lessons done, the one
                 under way or put aside, tips seen; stored in localStorage), signals (moments that leave no trace in
                 the diorama: an undo, the overview, a food-web pick…), help (How do I…?, shortcuts, gestures, notes
                 for teachers)
  game/          progress (XP, levels, ranks, discoveries, badges, stars, completed expeditions; stored in
                 localStorage), ecology (ecosystem health score, quests, stars), unlocks (the ranger path)
  foodfight/     Food Fight, free of the DOM and three.js except where noted: types (state, seats, tuning, the seeded
                 random numbers), deck (each habitat's species, totems, the 14-card hand), engine (the turn: actions,
                 the food web's reaction, scores, previews), wildcards, ai (the three bots), pacing (the recap's
                 beats), session (the React hook behind a match: local, host or client), net (PeerJS rooms), stage3d
                 (the match acted out in the diorama, which it puts back afterwards)
  ui/            React UI: Welcome (the home screen) + home/ (Expeditions and My dioramas trays), species/ (the real
                 photos, descriptions and range maps: media loads public/species/media.json when a card first opens;
                 SpeciesInfo draws the photo, credits, Red List scale and links; SpeciesSheet is the Journal's species
                 card), shell (top bar, bottom tab bar, top-bar tabs, shared breakpoints), Tray (pull-out tray, cream
                 or the HUD's dark glass), Modal (every panel: a tray pulled out over the screen's content between its
                 top bar and tab bar — the PanelHost each screen provides — on every screen size; closePanels for the
                 tab bars), common (buttons, sliders, tabs, cards and meters shared by the panels), sheetDrag (drag a
                 sheet down to close it), backStack (the phone's Back button closes the top-most tray, sheet or
                 diorama), Studio, Viewport (pointer/touch gestures), BuildPanels, LandPanel (land tools & diorama
                 size), Forecast (a day of weather and its chart), ExplorePanels, FoodWebView, Guide, CodePanel,
                 BottomSheet (draggable phone sheet), ContextBar, AssetThumb (the library's pictures), feedback
                 (haptics, UI sounds), game/ (HUD chips, quest tracker, journal, celebrations), foodfight/ (the lobby,
                 the match's HUD and its turn recap, the food-web visor, the results), learn/ (Coach: the welcome, the
                 lesson card that follows its control every frame with a spotlight ring and gesture hands, one-time
                 tips and the end of a lesson; place: where the card goes; LearnHub: lessons, How do I…?, shortcuts,
                 teachers). Controls a lesson can point at carry `data-tour` names.
  review/        asset review harness (review.html)
  workbench/     the animal workbench (workbench.html): main (UI, params as code, snapshots & sheets, the window.wb
                 API), viewport (3D view, clips, views), sources (each animal's files & code regions), editor
                 (CodeMirror), devServer (dev-only Vite plugin: read/write sources, hot-swap modules)
tools/           dev checks and scripts (see Developer tools)
public/          icons, manifest, Blockly media, and species/ (photos, range maps, descriptions, credits)
```

**How the models are used.** Every model module exports `createAsset(params)` and a `params` schema (the inspector's controls are generated from it), and usually `rig`, `COLORWAYS`, `createClips` and `userData.update` / `setNight` hooks. `world-engine/src/assets/modules.ts` loads them by path, so each becomes its own chunk; a family's shared `kit.mjs` is bundled once with the modules that import it. `builder.ts` adds per-quality parameters (e.g. leaner animals and lighter foliage on phones), puts on the photographs of the realistic look, turns models to face +Z, consolidates their meshes per animated joint, caches a prototype per parameter set and clones it (skinned rigs via `SkeletonUtils`), and discovers animation clips (rigs), rig pivots (Wildform) and update hooks (water-world, aquarium).

**Code execution.** Each object's workspace compiles to plain async JavaScript: hats become entries in a factory, loops yield every frame (`await api.tick()`), and every block calls a thread-local API. Calling the factory creates fresh closures, which gives each object — and each clone — its own variables. Threads are cancelled cooperatively on Stop and the scene snapshot is restored.

### Adding a species, a model or a biome
- **Species:** add a row to the matching `world-engine/src/assets/data-*.ts` table (or an `add({...})` entry in `catalog.ts`) with its asset module, params, biomes, taxonomy, diet, food tags (`tags` it *is*, `eats` it eats) and a fact. A new tree or herb is a species entry in `world-engine/src/assets/models/flora/trees.ts` or `herbs.ts` plus an `FL(...)` / `HB(...)` line in `catalog.ts`. A new mammal is a line in `SPECIES` of `rigs/mammals/animals.mjs` — copy the nearest animal's and change what differs — with a row in `data-mammals.ts`. A bird is a preset of the bird rig laid out from field-guide measurements; related species can share one through `specOverride`.
- **Model:** put the module in the folder of the engine it is built on (`world-engine/src/assets/models/water/` for one on the water-world kit, and so on); the loader picks it up by its path, and a catalog entry points at it with `path: P.water('<id>')` (or the family's helper). A module of its own, needing three.js alone, goes in with one command of the engine's tools, which checks it, takes its picture and its size and writes its entry: `node tools/assets.mjs add model.mjs --name "…"` in the engine's repository, with `--into` this app's copy. The same tool draws the library's pictures again when a shape changes.
- **Biome:** add a template to `world-engine/src/biomes/templates.ts` with a terrain recipe (or `sea`, a sea floor of `land/seafloor.ts`), environment, a garden (`gardens.ts`), placements (fixed `at` or scattered `count` + `area` with `where: 'dry' | 'wet'`), a guide and, if it has them, other lands and the land and size of its example. `acts: ['wander', 'hello']` names the starter scripts its animals carry (`src/code/recipes.ts`).

### The World Engine
`world-engine/` holds everything that makes a world and nothing about this app, so other apps are built on it too. Its home is the `engine/` folder of the World-Engine-Assets repository, with its documentation, tests and demo; the copy here is its full source, so the app builds and deploys on its own and the workbench edits models in place. The app imports it as `world-engine/<folder>/<file>`.

```bash
npm run engine:check
```

lists what was edited here since the copy was taken. To send those edits back to the engine, or to bring in a newer engine, give the engine's folder:

```bash
npm run engine:push -- ../World-Engine-Assets/engine
```

```bash
npm run engine:pull -- ../World-Engine-Assets/engine
```

A file changed on both sides is named and left alone.

### Animal rigs
- **Mammals** (`rigs/mammals/animals.mjs` and `rigs/mammal-rig.mjs`, 171 of them: wild species, farm animals and pets with their breeds, and the woolly mammoth). Ten body plans — light and heavy hoofed animals, dogs, cats, bears, giants, small mammals, hoppers, primates and oddities — share one set of bones, so a gait made for one works on all of them. A species is a single line that says how it differs from its plan: shoulder height; the depth and width of chest, waist and rump; the length and lie of neck, head and muzzle; its skull, legs, feet and tail; ears, eyes, horns or antlers; coat, markings and hair. From that the rig grows bones, one skin over them all, manes, beards and brushes of hair, hooves, claws and whiskers, and paints the coat, eyes and wet noses into the colours of its points. Settings make an animal younger, longer in the leg, bigger in the horn or shaggier, give it a coat of the user's own, or another build and other markings of the same species (`individual`). There are six levels of detail; the leanest, some 1,300 triangles, is for herds far away.
- **Planted-foot gaits.** The feet are placed first, and each leg then bends to reach its foot, so every gait fits every length of leg and back. A foot lands, rolls over its sole and is carried back at the speed of the body, then lifts and swings ahead. Footfalls follow each family: a walk in lateral sequence and a diagonal trot; a pace for camels and giraffes; an amble for elephants; a gallop, a bound for small mammals and hops for kangaroos and jerboas; apes walk on their knuckles. There are clips for walking in curves and turning on the spot, for idling, grazing, looking up, calling, sitting, lying down and rearing up. `node tools/gait-check.mjs` measures how far any foot sinks and slips in every clip.
- **Birds** (`rigs/bird-rig.mjs`, 38 species), each laid out from field-guide measurements of an adult (length, wingspan, wing chord, tail, tarsus, bill and head) on its family's measured outline: one continuous skin from body to bill, bills shaped by type, folded wings that lie on the flank and spread wings for flight, tails that fold like a roof, each family's legs and toes, and plumage painted by region and feather tract. Posture comes from the legs, so owls, raptors and parrots stand upright. Clips: perch, walk (planted feet; pigeons and fowl bob their heads), hop, peck, alert, flap and glide. `node tools/bird-check.mjs` builds every species in every pose and checks ground contact and the walk.
- **Reptiles and amphibians** (`rigs/herp-rig.mjs`, 28 species) on four body plans: saurian (lizards, the tuatara, chameleons, crocodilians, salamanders), ophidian (snakes and the caecilian), chelonian (tortoises and turtles with painted scutes) and anuran (frogs and toads). The skin is painted with scales and markings; clips plant the feet, snakes undulate or sidewind, frogs hop, displays spread frills, dewlaps and hoods, and swimmers swim in water. `node tools/herp-gait-check.mjs` checks every clip.
- **Fishes** (`rigs/fish-rig.mjs`, 14 species, and the fish of schools and the coral reef tile), each laid out from measured body sections from snout to tail, its fins fans of rays rooted where the real fish's are (translucent membranes with the rays and margins painted in), scales and markings painted into one texture, and skinned to a spine, so swimming sends a wave down the body at the species' own wavelength — a tuna's stiff body and beating tail, a trout's body wave, a clownfish hovering on sculling pectoral fins. The manta flies with its wings and the seahorse stands upright, its dorsal fin fluttering. Clips: idle (hovering on sculling fins), swim, alert (fins raised) and peck (a feeding snap). Schools instance a light copy of a species and bend every fish in the vertex shader.
- **Insects, spiders and crustaceans** (`rigs/bug-rig.mjs`, 23 species) on eight body plans (insects, spiders, scorpions, crabs, lobsters and shrimps, woodlice, centipedes, the horseshoe crab): jointed legs whose feet stay planted as they walk, in each group's own pattern (alternating tripods, alternating fours, crabs sideways, a wave down a centipede), compound eyes, antennae and mouthparts, and wings painted with their veins and scales — butterflies' slow wingbeats and glides, a beetle lifting its wing cases to unfold its flight wings, a bee's blur, a firefly's glowing lantern, a cricket's hop.
- **Other sea life** (`rigs/sea-rig.mjs`, 32 species) on thirteen body plans: the octopus spread on its arms and the cuttlefish with its rippling fin and W-shaped pupils, the chambered nautilus, sea slugs, the giant clam and the lamp shell, jellies (the moon jelly, the man o' war, a comb jelly), anemones and the pulsing xenia, staghorn, brain and table corals, sea stars, the purple urchin, the sea cucumber, barrel, glass and rope sponges, fan worms, horseshoe worms, a moss animal and worms of the sea floor. Jellies pulse, the rim snapping in and slowly relaxing; anemones and fan worms sway with the surge, curl their tentacles to the mouth to feed and pull in when alarmed (a fan worm vanishes into its tube); xenia's polyps open and close like hands; octopus and sea star arms reach and curl; urchin spines row the test along; the cuttlefish shoots out its tentacles to seize prey; worms and sea cucumbers crawl by waves of contraction.
- **In the app** (`src/engine/Actor.ts`), gaits change by Froude number (walk below ~0.5, trot to ~2.5, then gallop) and play at the rate that carries the planted feet back at ground speed; walkers ease into their pace; grazers reach the grass in front of their forefeet; pivot-legged walkers (lizards, tortoises) step at the cadence that keeps pace with the ground; swimmers swim at the rate their stroke carries them; and animals fixed in place (anemones, fan worms, clams) now and then feed or draw in.

### Animal workbench
A live view and code editor for every animal in the library, for checking and improving their accuracy:

```bash
npm run workbench
```

It opens `workbench.html` on the dev server (dev only; it is not part of the app build). It saves files only for requests from this machine: another device on the network can view it but not save.

- **Pick an animal** from the library on the left (search by name, scientific name or family; ↑ ↓ step through). It is built through the app's own builder, so what you see is what the app makes: orbit it, jump to the camera views (`1`–`7`, `8`/`9` for a close-up of the face), play and scrub its clips, see the wireframe, skeleton and bounds, change the lighting and the graphics tier, and switch between its true size and the magnified size small animals get in the app. A grid and a red marker (the way it should face) give scale and direction.
- **Compare it with the real animal:** its photo, taxonomy, real size and description sit beside the view, and *Overlay on 3D* lays the photo over the model (drag to move, wheel to scale, flip) to match silhouettes. *Snapshot* keeps captures to compare against later; *Sheet* makes one image of the photo beside the model from several views.
- **Params** shows the exact parameters the app builds it with, as editable code (for birds, `specOverride` reaches every anatomical and colour setting of the species preset), plus controls generated from the module's own schema. Every change rebuilds the model live; edits are kept per animal until you *Save to tuning.json*, which writes the differences to `world-engine/src/assets/tuning.json` for the app.
- **Code** opens the source that defines it — the model module, its species preset, the family defaults it inherits, the painter that colours it, the shared kit, its catalog rows and any remap onto another rig — with buttons that jump to each part. `Ctrl`/`Cmd`+`S` writes the file; a model module is re-imported in place and the model rebuilds in under a second, without reloading the page (saving a family's `kit.mjs`, or the mammals' `animals.mjs`, reloads the page, since other modules import it). *Revert to HEAD* restores the committed text.
- **Spec** lists what the build produced (size, triangles, clips, rig pivots, colour zones, the resolved anatomy) and **Diff** shows `git diff` of this animal's files.
- **From scripts:** the page exposes `window.wb` (select, setParams/patchParams, view, clip, capture, sheet, code.open/setText/save…), and `node tools/workbench.mjs` drives it with Playwright: `sheet --ids mammal/zebra,bird/owl --views front34,side,head --out shots/wb` saves photo-and-model sheets (`--group Mammals` for a whole library group, `--params '{"specOverride":{…}}'` to try a change without saving it), and `ui --id mammal/lion --tab code --out shots/wb.png` captures the whole workbench. It starts its own dev server, or uses one given with `--url`.

### Developer tools
Run these with `npm run dev` stopped (the browser-based ones start their own Vite server); they use the Playwright Chromium already on the machine.

- **Build fingerprints** — `node tools/fingerprint-check.mjs --save base.json` builds every catalog asset at every graphics tier through the app's builder (in Node) and hashes the result: hierarchy, geometry, materials and textures, skeletons, clips, rig pivots, schema and userData, and the scene after `setNight`/`update`. `--compare base.json` lists every build that differs (exiting non-zero), so a refactor can prove it changed nothing. `--only id,id` and `--tiers high` narrow it.
- **Gait and ground-contact checks** — `node tools/gait-check.mjs` (mammals) and `node tools/herp-gait-check.mjs` (reptiles and amphibians) pose every clip at 160 phases and report how far any foot sinks below the ground, how far planted feet slip along and across the walk, and how far the rest goes under (cm); `--only horse,lion` narrows it, `--save base.json` keeps the numbers and `--compare base.json` lists what got worse (exiting non-zero). `node tools/bird-check.mjs` builds every bird in every pose and checks ground contact, the clips, the planted walk, the options and `specOverride`. `node tools/turn-check.mjs` follows the mammals' feet through turns and curves, and `node tools/terrain-check.mjs` drives them with the app's own Actor over slopes, bumps and a hill.
- **Asset review harness** — `review.html` renders catalog assets through the app's own builder from several views (front ¾, side, top, with a marker showing which way is forward). Query parameters pick what to show: `ids=`, `cat=`, `group=`, `family=`, `match=`, `views=`, `clip=`, `season=`, `q=` (quality), or variants of one asset with `base=<id>&v=[{…},…]`. `node tools/review-assets.mjs --query "cat=animals&cols=3" --per 15 --out shots/animals` saves contact sheets.
- **Food-web check** — `node tools/foodweb-check.mjs` runs the who-eats-whom cases in `tools/foodweb-cases.js` (size limits, specialists, scavenging, eggs, parasites, partners) and lists every habitat's example diorama with its longest food chain and any animal with nothing to eat. It exits non-zero if a case fails.
- **Food Fight check** — `node tools/foodfight-check.mjs` (or `npm run check:foodfight`) deals 30 hands in every habitat and checks each totem has a food chain in its hand, plays 160 bot matches across habitats, rules, player counts and turn modes (no invalid populations, every match finishes, replays are identical), and checks that the bots get stronger from Sprout to Ranger to Apex. It exits non-zero if a check fails.
- **UI smoke test** — `node tools/ui-check.mjs --out shots/ui-check` taps an animal (field card + discovery), selects it in Build (context bar, resize), twists and pinches it with two fingers, resizes the phone panel by its header and taps a panel tab, on desktop and phone, and reports any page errors.
- **Home & Back-button check** — `node tools/home-check.mjs --out shots/home-check` opens each tray from the phone tab bar, steps back out of a habitat briefing, starts an expedition, opens and closes panels in the studio and on the home screen, reloads, drags trays and panels closed, and checks that every panel sits between the top bar and the tab bar with both still usable and its own ✕ reachable, that one panel replaces another, that any tab leaves them, and that Back always closes the top-most layer without leaving dead history entries. It exits non-zero if a check fails.
- **Ranger training check** — `node tools/learn-check.mjs --out shots/learn-check` starts a fresh device's first expedition, takes the guided start and follows the first unit by really doing each step, then checks the Learn hub, a quest's *Show me how* and the home screen's progress, on a phone and a desktop. `--suite tips` declines the guided start and checks the one-time tips; `--suite more` (teacher mode, the Forest example) starts every other lesson from the hub and completes it — stamping, painting and sculpting the land, writing labels, walking with the keyboard or the joystick, running code, touring and roaming. `--only phone|desktop` and `--lessons a,b` narrow it down. It exits non-zero if a check fails.
- **Screenshots** — `node tools/shoot.mjs` captures app URLs (desktop or `--device phone`) and prints triangles, draw calls and actor counts.
- **App icon** — `node tools/make-icons.mjs` draws the icon (a shoebox diorama: an open cardboard box with a tree, a fox and a painted sky inside) and writes `public/favicon.svg`, `public/icons/icon.svg` and the PNG icons for the manifest and iOS, including a maskable one whose art stays inside Android's safe zone. `--out dir` writes a preview set elsewhere.
- **Species photos, maps and descriptions** — `node tools/fetch-species-media.mjs` (run it with `NODE_USE_ENV_PROXY=1` behind a proxy) finds each living species on Wikidata and takes its own picture and range map from Wikimedia Commons, but only files whose licence lets anyone reuse them (public domain, CC0, CC BY or CC BY-SA, read from the file page's machine-readable licence data; GFDL-only and non-free files are skipped). Where Commons has no such photo it uses a curated or the most-favourited research-grade iNaturalist photo under one of those licences. The description is the opening of the species' Wikipedia article (CC BY-SA, via iNaturalist), shortened. Pictures are resized to WebP in `public/species/`, with credits, descriptions, the IUCN category and links in `public/species/media.json` and a credits table in `public/species/CREDITS.md`. Responses are cached in `.cache/species-media`; it only fetches species that are new (`--only id,id` redoes some, `--all` redoes every one from the cache, `--refresh` fetches again). `tools/species-media-pins.json` can pin a better picture for a species (`{"mammal/cat": {"commons": "File name.jpg"}}` or `{"inat": photoId}`).

---

## Devices & performance

- Built on standard WebGL 2, WebAudio and Speech Synthesis, for current desktop and mobile browsers. Automated checks run in Chromium at desktop and phone sizes.
- Phones: in Build and Code the panel takes most of the screen under a smaller 3D view that always stays visible; drag the panel's header to give either more room (it snaps, and flings). Held sideways, the panel sits beside the view and the mode tabs move into the top bar. While the camera is at its overview it re-fits the diorama whenever the view changes shape. Tapping an organism in Explore glides the camera so it sits in the space left by its species card.
- App feel: every screen has the same top bar and, on phones, the same bottom tab bar. Nothing covers them: the food web, guide, quests, Learn & help, Settings, More, the heart's details, the Journal, species cards and "Not unlocked yet" all open as **panels** that pull out over the diorama (or the home screen) between the top bar and the tab bar, like the home screen's trays. Both bars keep working — any tab leaves a panel, and opening another panel replaces it — and every panel keeps its title bar with ✕ on screen, because it is sized by the room between the bars rather than by viewport units (which phone browsers measure past their toolbars). Celebration banners, XP and messages pop up over the top bar there, and lesson cards stay clear of a panel's title bar, so nothing sits on a ✕. Wide screens pull them out the same way, over the studio under its top bar, at a width that stays easy to read (the heart is a popover there, and More a menu). Panels that are part of the game, like the quests and the heart's details, are drawn in the HUD's dark glass; reading panels are cream. The phone's Back button (or the browser's) closes whatever is on top — a panel, a tray, a habitat briefing — and leaves a diorama for the home screen, instead of leaving the site. Panels and trays can be dragged down by their title bar to close, or closed by tapping the dimmed diorama above them. *Add to Home Screen* (or *Install app*) opens it full screen with its own icon; the bars then extend under the status bar and home indicator.
- Touch: a bottom tab bar, undo/redo in the Build panel, one-finger orbit / two-finger pan-zoom, long-press to pick up, two-finger twist and pinch on a held object, forgiving taps on thin things like legs and branches, short haptic ticks where the device supports them, and safe-area padding for notched phones.
- Three graphics tiers (Fast / Balanced / Detailed) pick model detail, shadow resolution and grass density; the renderer also adapts its resolution to keep the frame rate up. Phones default to Fast. In Roam they also set how far you can see (about 145, 175 or 210 m) and how many plants and animals fill the world; its land is built a few milliseconds per frame, nearest first, coarser further away.
- Land grids are 25 cm for most dioramas and a little coarser for huge ones, so every size stays smooth to sculpt; huge dioramas keep a shorter undo history.
- All geometry is procedural, and the drawn look needs no image files (the noise in its shaders is generated at start-up, and the animals paint their own coats). Everything else ships with the app and is fetched only when it is used: the photographs of the realistic look (each material as one picture for its colour and one for its relief, in the size the graphics tier asks for), the library's pictures, and the species photos and range maps (some 600 small WebP pictures in `public/species/`). The only requests to other sites are fonts (optional — system fonts are the fallback) and, for an online Food Fight, the server that introduces the players to each other; links to Wikipedia, iNaturalist, Commons and the IUCN Red List open in a new tab.
- Water adapts to the device: *Balanced* and *Detailed* work out waves, currents and the light on the bed on the graphics card, *Fast* and headsets draw a plain surface over ground that darkens with its depth. A device that is too slow for the deep water gets fewer pixels first and simpler water after that.

## Licences

The model modules in `world-engine/src/assets/models` keep the licence stated in their headers: the bird, herp, fish, bug and sea-life rigs and their kit, the Wildform engine, Worldflora and the app's flora library are CC0 1.0; the water-world modules and their kit, the structures, most vehicles, the trailer depot, the garden plants, the beach finds, the minerals and rock samples, the aquarium module, the rocks and the hypercar are MIT; the robots are CC0; the weather instruments, the clouds, the machines of quarry and forest and the drawbridge are free to use, modify and pass on. The mammals, the furniture, the deciduous trees and the vehicles in `studio/` state none. Other app code in `src/` is provided under the MIT licence.

The photographed materials in `world-engine/src/materials/` are CC0 from Poly Haven and ambientCG, apart from five grounds and the two pictures of leaves, which come from this project's own water scenes; [`world-engine/src/materials/CREDITS.md`](world-engine/src/materials/CREDITS.md) names the source of each.

The species photos and range maps in `public/species/` are by the photographers and map makers credited on each card and in [`public/species/CREDITS.md`](public/species/CREDITS.md), used under their own licences (public domain, CC0, CC BY or CC BY-SA; resized to WebP). The species descriptions in `public/species/media.json` are adapted from Wikipedia and available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
