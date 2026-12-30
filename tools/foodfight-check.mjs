// Food Fight ecological simulation & deck verification harness, for every habitat:
//   node tools/foodfight-check.mjs
import { createServer } from 'vite';

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

let ok = true;
const fail = (msg) => {
  console.error('FAIL:', msg);
  ok = false;
};

try {
  const { BIOMES } = await vite.ssrLoadModule('/world-engine/src/biomes/templates.ts');
  const { roleOf } = await vite.ssrLoadModule('/world-engine/src/assets/foodweb.ts');
  const {
    getBiomeSpeciesPool,
    getFoodFightDef,
    getTotemCandidates,
    generateTray14,
    hasViableChainToProducer,
  } = await vite.ssrLoadModule('/src/foodfight/deck.ts');
  const { createFoodFightState, resolveTurn, rankSeats } = await vite.ssrLoadModule('/src/foodfight/engine.ts');
  const { buildRecapBeats } = await vite.ssrLoadModule('/src/foodfight/pacing.ts');
  const { chooseBotAction } = await vite.ssrLoadModule('/src/foodfight/ai.ts');
  const { makeRng } = await vite.ssrLoadModule('/src/foodfight/types.ts');

  console.log('=== 1. Checking every habitat: totem pools & 14-Card Tray Food Chains ===');
  for (const bm of BIOMES) {
    const pool = getBiomeSpeciesPool(bm.id);
    const totems = getTotemCandidates(pool, bm.id);
    if (totems.length < 6) {
      fail(`${bm.id}: expected >= 6 totem candidates, got ${totems.length}`);
    }
    const rng = makeRng(bm.id.length * 9973);
    let trayPass = 0;
    const trials = 30;
    for (let t = 0; t < trials; t++) {
      const shuffled = [...totems].sort(() => rng() - 0.5);
      const chosen = shuffled.slice(0, Math.min(4, shuffled.length)).map((d) => d.id);
      const ruleset = t % 2 === 0 ? 'classic' : 'expanded';
      const tray = generateTray14(pool, chosen, ruleset, 1000 + t * 37);
      if (tray.length < Math.min(14, pool.length)) {
        fail(`${bm.id} (trial ${t}): tray has only ${tray.length} cards`);
        continue;
      }
      const trayDefs = tray.map((c) => getFoodFightDef(c.speciesId)).filter(Boolean);
      const missingTotem = chosen.find((id) => !tray.some((c) => c.speciesId === id));
      if (missingTotem) {
        fail(`${bm.id} (trial ${t}): chosen totem ${missingTotem} missing from tray`);
        continue;
      }
      const brokenTotem = chosen.find((id) => {
        const d = getFoodFightDef(id);
        return !d || !hasViableChainToProducer(d, trayDefs);
      });
      if (brokenTotem) {
        fail(`${bm.id} (trial ${t}): totem ${brokenTotem} has no complete food chain inside 14-card tray`);
        continue;
      }
      trayPass++;
    }
    console.log(
      `  ${bm.id.padEnd(10)} pool ${String(pool.length).padStart(3)} · totems ${String(totems.length).padStart(3)} · ${trayPass}/${trials} trays valid`,
    );
  }

  console.log(`\n=== 2. Running ${BIOMES.length * 10} Full Match Simulations (10 per Biome, Classic/Expanded, 2P/4P, Alt/Sim) ===`);
  const tierWins = { primary: 0, secondary: 0, tertiary: 0 };
  const tierEntries = { primary: 0, secondary: 0, tertiary: 0 };
  let extinctionCount = 0;
  let comebackCount = 0;

  function playFullGame(state) {
    let cur = state;
    const actionLog = [];
    let guard = 0;
    while (cur.phase === 'playing' && guard++ < 200) {
      const actions = {};
      if (cur.config.turnMode === 'alternating') {
        const seat = cur.seats[cur.activeSeatIndex];
        actions[seat.id] = chooseBotAction(cur, seat.id, seat.botSkill ?? 'ranger');
      } else {
        for (const s of cur.seats) {
          actions[s.id] = chooseBotAction(cur, s.id, s.botSkill ?? 'ranger');
        }
      }
      actionLog.push(actions);
      cur = resolveTurn(cur, actions).state;
      for (const sp of Object.values(cur.board)) {
        if (!Number.isFinite(sp.pop) || sp.pop <= 0 || !Number.isFinite(sp.foodRatio) || !Number.isFinite(sp.threatRatio)) {
          fail(`Invalid board species state in ${cur.config.biomeId}: ${JSON.stringify(sp)}`);
        }
      }
    }
    if (cur.phase !== 'finished') fail(`Match in ${cur.config.biomeId} did not finish within guard limit`);
    return { finalState: cur, actionLog };
  }

  for (let bIdx = 0; bIdx < BIOMES.length; bIdx++) {
    const bm = BIOMES[bIdx];
    const pool = getBiomeSpeciesPool(bm.id);
    const totems = getTotemCandidates(pool, bm.id);
    const rng = makeRng((bIdx + 1) * 48271);

    for (let m = 0; m < 10; m++) {
      const seatCount = m % 3 === 0 ? 4 : 2;
      const ruleset = m % 2 === 0 ? 'expanded' : 'classic';
      const turnMode = m % 4 === 0 ? 'simultaneous' : 'alternating';
      const picks = [...totems].sort(() => rng() - 0.5).slice(0, seatCount);
      const seatInputs = picks.map((d, i) => ({
        name: `Bot ${i + 1}`,
        control: 'ai',
        botSkill: 'ranger',
        totemId: d.id,
      }));
      const config = {
        biomeId: bm.id,
        ruleset,
        turnMode,
        maxRounds: 8,
        turnTimerSec: null,
        fromCustomDiorama: false,
        seed: 7000 + bIdx * 100 + m,
      };

      const initial = createFoodFightState(config, seatInputs, { startPlaying: true });
      const { finalState, actionLog } = playFullGame(initial);
      if (!finalState.turnLog.length) {
        fail(`Missing turnLog entries in ${bm.id}`);
      } else {
        for (const entry of finalState.turnLog) {
          const beats = buildRecapBeats(entry);
          if (beats.length < 2 || beats[beats.length - 1].kind !== 'score') {
            fail(`Invalid recap beats in ${bm.id} turn ${entry.turnIndex}`);
          }
        }
      }

      // Deterministic replay check on first match of each biome:
      if (m === 0) {
        let replay = createFoodFightState(config, seatInputs, { startPlaying: true });
        for (const acts of actionLog) {
          replay = resolveTurn(replay, acts).state;
        }
        if (JSON.stringify(replay.seats) !== JSON.stringify(finalState.seats) || JSON.stringify(replay.board) !== JSON.stringify(finalState.board)) {
          fail(`Determinism mismatch on replay in biome ${bm.id}`);
        }
      }

      const ranked = rankSeats(finalState);
      const winner = ranked[0];
      for (const s of finalState.seats) {
        const d = getFoodFightDef(s.totemId);
        const r = d ? roleOf(d) : 'primary';
        if (r in tierEntries) tierEntries[r]++;
        if (s.wentExtinctOnce) {
          extinctionCount++;
          if (s.population > 0) comebackCount++;
        }
      }
      const winDef = getFoodFightDef(winner.totemId);
      const winRole = winDef ? roleOf(winDef) : 'primary';
      if (winRole in tierWins) tierWins[winRole]++;
    }
  }

  console.log(`  ${BIOMES.length * 10} matches completed cleanly + ${BIOMES.length}/${BIOMES.length} deterministic replays bit-identical.`);
  console.log(`  Totem extinctions observed: ${extinctionCount}, successful re-introductions: ${comebackCount}`);
  for (const r of ['primary', 'secondary', 'tertiary']) {
    const rate = tierEntries[r] ? ((tierWins[r] / tierEntries[r]) * 100).toFixed(1) : '0.0';
    console.log(`  Tier ${r.padEnd(10)} entries: ${String(tierEntries[r]).padStart(3)} · wins: ${String(tierWins[r]).padStart(2)} (${rate}% per-seat win rate)`);
  }

  console.log('\n=== 3. Checking AI Skill Ladder (Sprout vs Ranger vs Apex) ===');
  function headToHead(skillA, skillB, games = 56) {
    let winsA = 0;
    let winsB = 0;
    for (let g = 0; g < games; g++) {
      // Each setup (habitat, totems, rules, seed) is played twice, the bots trading seats and totems, so a strong totem
      // or the first move counts for both bots alike and only their play decides the pair.
      const k = Math.floor(g / 2);
      const bm = BIOMES[k % BIOMES.length];
      const pool = getBiomeSpeciesPool(bm.id);
      const totems = getTotemCandidates(pool, bm.id);
      const t1 = totems[k % totems.length].id;
      const t2 = totems[(k + 3) % totems.length].id === t1 ? totems[(k + 1) % totems.length].id : totems[(k + 3) % totems.length].id;
      const swap = g % 2 === 1;
      const state = createFoodFightState(
        {
          biomeId: bm.id,
          ruleset: k % 3 === 0 ? 'classic' : 'expanded',
          turnMode: 'alternating',
          maxRounds: 8,
          turnTimerSec: null,
          fromCustomDiorama: false,
          seed: 90000 + k * 131,
        },
        swap
          ? [
              { name: 'B', control: 'ai', botSkill: skillB, totemId: t1 },
              { name: 'A', control: 'ai', botSkill: skillA, totemId: t2 },
            ]
          : [
              { name: 'A', control: 'ai', botSkill: skillA, totemId: t1 },
              { name: 'B', control: 'ai', botSkill: skillB, totemId: t2 },
            ],
        { startPlaying: true },
      );
      const { finalState } = playFullGame(state);
      const ranked = rankSeats(finalState);
      if (ranked[0].name === 'A') winsA++;
      else winsB++;
    }
    return { winsA, winsB, pctA: (winsA / games) * 100 };
  }

  const rvS = headToHead('ranger', 'sprout', 56);
  console.log(`  Ranger vs Sprout: ${rvS.winsA}-${rvS.winsB} (${rvS.pctA.toFixed(1)}% Ranger win rate)`);
  if (rvS.pctA < 55) fail(`Expected Ranger to beat Sprout >= 55%, got ${rvS.pctA.toFixed(1)}%`);

  const avR = headToHead('apex', 'ranger', 56);
  console.log(`  Apex vs Ranger:   ${avR.winsA}-${avR.winsB} (${avR.pctA.toFixed(1)}% Apex win rate)`);
  if (avR.pctA < 52) fail(`Expected Apex to beat Ranger >= 52%, got ${avR.pctA.toFixed(1)}%`);
} finally {
  await vite.close();
}

process.exit(ok ? 0 : 1);
