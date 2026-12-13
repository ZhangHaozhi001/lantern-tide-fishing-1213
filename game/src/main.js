// Lantern Tide — a dawn-pier fishing game.
// Cast by distance into three zones, read the bite, then fight the fish
// on a tension meter. Sell the catch, upgrade gear, fill the species log.
import { SPECIES, GEAR, WEATHERS, QUESTS, ZONES, zoneForDistance, pickSpecies, rollWeight, priceFor } from "./data.js";
import { drawFish, drawFisher, drawPier, drawLighthouse, drawBoat, roundedRect } from "./art.js";
import { SoundKit } from "./audio.js";

const W = 1280;
const H = 720;
const HORIZON = 302;
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const sound = new SoundKit();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const $ = (id) => document.getElementById(id);
const els = {
  coins: $("stat-coins"), caught: $("stat-caught"), casts: $("stat-casts"), dex: $("stat-dex"),
  dayLine: $("day-line"), prompt: $("prompt"), toast: $("toast"),
  catchCard: $("catch-card"), catchRarity: $("catch-rarity"), catchName: $("catch-name"),
  catchWeight: $("catch-weight"), catchNote: $("catch-note"), catchValue: $("catch-value"),
  catchCanvas: $("catch-canvas"), sidePanel: $("side-panel"), shopBody: $("shop-body"),
  shopSummary: $("shop-summary"), helpPanel: $("help-panel"),
};

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = shotMode ? mulberry(20261213) : Math.random;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const freshSave = () => ({
  coins: 25, day: 1, castsLeft: 20, caught: 0, earned: 0,
  gear: { rod: 0, line: 0, lure: 0, reel: 0 },
  bag: [], dex: {}, best: {}, questsDone: [], weatherIdx: 0,
  zoneCaught: { reeds: 0, channel: 0, trench: 0 }, rareCaught: 0,
});

function sanitizeSave(raw) {
  const base = freshSave();
  if (!raw || typeof raw !== "object") return base;
  const num = (v, d, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : d;
  const out = { ...base };
  out.coins = Math.floor(num(raw.coins, base.coins, 0, 999999));
  out.day = Math.floor(num(raw.day, 1, 1, 9999));
  out.castsLeft = Math.floor(num(raw.castsLeft, 20, 0, 20));
  out.caught = Math.floor(num(raw.caught, 0, 0, 999999));
  out.earned = Math.floor(num(raw.earned, 0, 0, 9999999));
  out.rareCaught = Math.floor(num(raw.rareCaught, 0, 0, 999999));
  out.weatherIdx = ((Math.floor(num(raw.weatherIdx, 0, -999, 999)) % WEATHERS.length) + WEATHERS.length) % WEATHERS.length;
  for (const g of GEAR) out.gear[g.id] = Math.floor(num(raw.gear?.[g.id], 0, 0, g.levels.length - 1));
  for (const z of ZONES) out.zoneCaught[z.id] = Math.floor(num(raw.zoneCaught?.[z.id], 0, 0, 999999));
  const known = new Set(SPECIES.map((sp) => sp.id));
  out.bag = Array.isArray(raw.bag) ? raw.bag.filter((i) => i && known.has(i.id) && Number.isFinite(i.kg) && Number.isFinite(i.value))
    .map((i) => ({ id: i.id, kg: i.kg, value: Math.max(1, Math.round(i.value)), perfect: !!i.perfect })) : [];
  out.dex = {}; out.best = {};
  for (const sp of SPECIES) {
    const n = Math.floor(num(raw.dex?.[sp.id], 0, 0, 999999));
    if (n > 0) { out.dex[sp.id] = n; out.best[sp.id] = num(raw.best?.[sp.id], sp.minKg, 0, sp.maxKg * 2); }
  }
  out.questsDone = Array.isArray(raw.questsDone) ? raw.questsDone.filter((id) => QUESTS.some((q) => q.id === id)) : [];
  return out;
}

let save = freshSave();
try {
  const raw = localStorage.getItem("lantern-tide-save-v1");
  if (raw && !shotMode) save = sanitizeSave(JSON.parse(raw));
} catch { /* private mode: play without saving */ }

function persist() {
  if (shotMode) return;
  try { localStorage.setItem("lantern-tide-save-v1", JSON.stringify(save)); } catch { /* ignore */ }
}

const game = {
  state: "aim", // aim | charging | flying | waiting | bite | fight | caught | dayend
  time: 0,
  aimFrac: 0.62,
  power: 0,
  powerDir: 1,
  bobber: null,
  castFrac: 0,
  zone: ZONES[1],
  waitTimer: 0,
  nibbleTimer: 0,
  biteTimer: 0,
  biteWindow: 1,
  pendingSpecies: null,
  fish: null,
  particles: [],
  ripples: [],
  shadows: [],
  toastTimer: 0,
  reelHeld: false,
  steer: 0,
  keys: new Set(),
  paused: false,
  shopOpen: false,
  helpOpen: false,
  lastCatch: null,
  message: "",
};

function weather() { return WEATHERS[save.weatherIdx % WEATHERS.length]; }

function landingFor(frac) {
  return { x: 452 + frac * 762, y: 512 - frac * 158 };
}

function toast(text) {
  els.toast.textContent = text;
  els.toast.classList.add("show");
  game.toastTimer = 2.6;
}

function setPrompt(main, sub) {
  els.prompt.innerHTML = "";
  els.prompt.append(document.createTextNode(main));
  if (sub) {
    const small = document.createElement("small");
    small.textContent = sub;
    els.prompt.append(small);
  }
}

function refreshHud() {
  els.coins.textContent = String(save.coins);
  els.caught.textContent = String(save.caught);
  els.casts.textContent = String(save.castsLeft);
  els.dex.textContent = `${Object.keys(save.dex).length}/12`;
  els.dayLine.textContent =
    `Day ${save.day} · ${weather().name} · ${weather().note}`;
}

function spawnShadow() {
  const zone = ZONES[Math.floor(rng() * 3)];
  const frac = zone.min + rng() * (Math.min(zone.max, 1) - zone.min);
  const p = landingFor(frac);
  game.shadows.push({
    x: p.x + (rng() - 0.5) * 160,
    y: p.y + 26 + rng() * 90,
    vx: (rng() > 0.5 ? 1 : -1) * (14 + rng() * 26),
    size: 34 + rng() * 52,
    wiggle: rng() * 10,
    species: pickSpecies(zone.id, save.gear.lure, weather(), rng),
  });
}
for (let i = 0; i < 9; i++) spawnShadow();

function splash(x, y, count = 18, power = 1) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x, y,
      vx: (rng() - 0.5) * 190 * power,
      vy: -(40 + rng() * 170) * power,
      life: 0.45 + rng() * 0.5,
      age: 0,
      size: 1.6 + rng() * 3.2,
      color: rng() > 0.35 ? "rgba(220,245,255,0.9)" : "rgba(255,214,140,0.9)",
    });
  }
  game.ripples.push({ x, y, r: 6, age: 0, max: 46 * power });
}

function startCharge() {
  if (game.state !== "aim" || game.shopOpen || game.helpOpen) return;
  if (save.castsLeft <= 0) { openShop(true); return; }
  sound.ensure();
  game.state = "charging";
  game.power = 0;
  game.powerDir = 1;
  setPrompt("Charging the cast… release to throw!", "Longer cast = deeper zone = rarer, stronger fish");
}

function releaseCast() {
  if (game.state !== "charging") return;
  const windDrift = weather().wind * 0.05;
  game.castFrac = clamp(0.08 + game.power * 0.92 + windDrift, 0.03, 1);
  game.zone = zoneForDistance(game.castFrac);
  const target = landingFor(game.castFrac);
  game.bobber = {
    x: 330, y: 300, sx: 330, sy: 300, tx: target.x, ty: target.y,
    t: 0, dur: 0.75 + game.castFrac * 0.55, landed: false,
  };
  game.state = "flying";
  save.castsLeft -= 1;
  persist();
  sound.cast();
  refreshHud();
  setPrompt(`Cast away — heading for the ${game.zone.name}…`, `${game.zone.depth} deep · ${save.castsLeft} casts left today`);
}

function landBobber() {
  const b = game.bobber;
  b.landed = true;
  splash(b.tx, b.ty, 16, 0.8);
  sound.splash(false);
  game.state = "waiting";
  const lureSpeed = 1 + save.gear.lure * 0.18;
  game.waitTimer = (2.0 + rng() * 3.4) / (weather().bite * lureSpeed);
  game.nibbleTimer = 0.7 + rng() * 1.1;
  game.pendingSpecies = pickSpecies(game.zone.id, save.gear.lure, weather(), rng);
  setPrompt(`Bobber down in the ${game.zone.name}. Watch it…`,
    "Nibbles are teases — strike only when the bobber plunges and ! flashes");
}

function startBite() {
  game.state = "bite";
  game.biteTimer = 0;
  game.biteWindow = 0.82 + save.gear.rod * 0.14;
  splash(game.bobber.tx, game.bobber.ty, 22, 1.1);
  sound.bite();
  setPrompt("BITE! Strike now!", "SPACE or click — fast strike = Perfect Hook, +25% value");
}

function missBite(reason) {
  game.state = "aim";
  game.bobber = null;
  game.pendingSpecies = null;
  toast(reason);
  setPrompt("It slipped away. Cast again.", aimHint());
  checkDayEnd();
}

function strike() {
  if (game.state === "waiting") {
    missBite("Too soon — that was only a nibble.");
    return;
  }
  if (game.state !== "bite") return;
  const perfect = game.biteTimer < 0.34 + save.gear.rod * 0.05;
  const species = game.pendingSpecies;
  const kg = rollWeight(species, rng);
  game.fish = {
    species, kg, perfect,
    x: game.bobber.tx, y: game.bobber.ty + 30,
    dist: Math.round(38 + game.castFrac * 62), tension: 18, strain: 0,
    mode: "run", modeTimer: 1.1, runDir: rng() > 0.5 ? 1 : -1,
    wiggle: 0, jump: 0, tired: 0, reelClick: 0,
  };
  game.state = "fight";
  sound.hook(perfect);
  splash(game.fish.x, game.bobber.ty, 30, 1.4);
  toast(perfect ? "PERFECT HOOK!" : "Hooked!");
  setPrompt(`On the line: something ${species.rarity.toLowerCase()} fights back!`,
    "Hold SPACE / mouse to reel · release during runs · A/D steer against the run");
}

function aimHint() {
  const zone = zoneForDistance(game.aimFrac);
  return `Aim: ${zone.name} (${zone.depth}) · hold SPACE or mouse, release to cast · L log & shop`;
}

function checkDayEnd() {
  if (save.castsLeft <= 0 && game.state === "aim") {
    game.state = "dayend";
    setPrompt("The light is gone — day over. Open the log to sell and rest.",
      "Press L for the Harbor Log & Shop");
    toast("Day over — sell your catch!");
  }
}

function landFish() {
  const f = game.fish;
  const value = priceFor(f.species, f.kg, f.perfect);
  const record = !save.best[f.species.id] || f.kg > save.best[f.species.id];
  save.caught += 1;
  save.zoneCaught[f.species.zone] += 1;
  if (f.species.rarity === "Rare" || f.species.rarity === "Legendary") save.rareCaught += 1;
  save.dex[f.species.id] = (save.dex[f.species.id] || 0) + 1;
  if (record) save.best[f.species.id] = f.kg;
  save.bag.push({ id: f.species.id, kg: f.kg, value, perfect: f.perfect });
  game.lastCatch = { species: f.species, kg: f.kg, value, perfect: f.perfect, record };
  game.state = "caught";
  game.bobber = null;
  sound.catchJingle(f.species.rarity);
  splash(430, 452, 42, 1.7);
  showCatchCard();
  checkQuests();
  persist();
  refreshHud();
}

function snapLine() {
  sound.snap();
  toast("The line snapped!");
  game.fish = null;
  game.bobber = null;
  game.state = "aim";
  setPrompt("Snapped! Ease off when the tension needle hits red.", aimHint());
  checkDayEnd();
}

function questProgress(q) {
  if (q.metric === "caught") return save.caught;
  if (q.metric === "channel") return save.zoneCaught.channel;
  if (q.metric === "trench") return save.zoneCaught.trench;
  if (q.metric === "rare") return save.rareCaught;
  if (q.metric === "earned") return save.earned;
  if (q.metric === "species") return Object.keys(save.dex).length;
  return 0;
}

function checkQuests() {
  for (const q of QUESTS) {
    if (!save.questsDone.includes(q.id) && questProgress(q) >= q.target) {
      save.questsDone.push(q.id);
      save.coins += q.reward;
      sound.quest();
      toast(`Quest done: ${q.text} (+${q.reward} coins)`);
    }
  }
}

function update(dt) {
  game.time += dt;
  if (game.toastTimer > 0) {
    game.toastTimer -= dt;
    if (game.toastTimer <= 0) els.toast.classList.remove("show");
  }
  // Ambient fish shadows cruise the zones.
  for (const s of game.shadows) {
    s.x += s.vx * dt;
    s.wiggle += dt * 7;
    if (s.x > 1260) s.vx = -Math.abs(s.vx);
    if (s.x < 440) s.vx = Math.abs(s.vx);
  }
  for (const p of game.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
  }
  game.particles = game.particles.filter((p) => p.age < p.life);
  for (const r of game.ripples) { r.age += dt; r.r += 52 * dt; }
  game.ripples = game.ripples.filter((r) => r.age < 1.1);

  if (game.shopOpen || game.helpOpen) return;

  if (game.state === "aim") {
    if (game.keys.has("a")) game.aimFrac = clamp(game.aimFrac - dt * 0.55, 0.03, 1);
    if (game.keys.has("d")) game.aimFrac = clamp(game.aimFrac + dt * 0.55, 0.03, 1);
  }

  if (game.state === "charging") {
    game.power += game.powerDir * dt * 1.15;
    if (game.power >= 1) { game.power = 1; game.powerDir = -1; }
    if (game.power <= 0) { game.power = 0; game.powerDir = 1; }
  }

  if (game.state === "flying" && game.bobber) {
    const b = game.bobber;
    b.t += dt / b.dur;
    const t = clamp(b.t, 0, 1);
    b.x = lerp(b.sx, b.tx, t);
    b.y = lerp(b.sy, b.ty, t) - Math.sin(t * Math.PI) * (150 + game.castFrac * 90);
    if (b.t >= 1) landBobber();
  }

  if (game.state === "waiting") {
    game.waitTimer -= dt;
    game.nibbleTimer -= dt;
    if (game.nibbleTimer <= 0 && game.waitTimer > 0.45) {
      game.nibbleTimer = 0.8 + rng() * 1.4;
      game.ripples.push({ x: game.bobber.tx, y: game.bobber.ty, r: 4, age: 0, max: 26 });
      sound.nibble();
    }
    if (game.waitTimer <= 0) startBite();
  }

  if (game.state === "bite") {
    game.biteTimer += dt;
    if (game.biteTimer > game.biteWindow) missBite("Too slow — the fish spat the hook.");
  }

  if (game.state === "fight" && game.fish) updateFight(dt);
}

function updateFight(dt) {
  const f = game.fish;
  const sp = f.species;
  f.wiggle += dt * (6 + sp.speed * 5);
  f.modeTimer -= dt;
  f.tired = clamp(f.tired + dt * 0.016, 0, 0.55);
  if (f.modeTimer <= 0) {
    if (f.mode === "calm") {
      f.mode = rng() < 0.22 ? "thrash" : "run";
      f.runDir = rng() > 0.5 ? 1 : -1;
      f.modeTimer = (0.9 + rng() * 1.1) * (1 - f.tired * 0.4);
      if (f.mode === "thrash") { f.jump = 1; splash(f.x, surfaceYAt(f.x), 24, 1.3); sound.splash(true); }
    } else {
      f.mode = "calm";
      f.modeTimer = 1.4 + rng() * 1.6;
    }
  }
  if (f.jump > 0) f.jump = Math.max(0, f.jump - dt * 1.15);

  const running = f.mode !== "calm";
  const fightPower = sp.fight * (1 - f.tired) * (0.75 + f.kg / sp.maxKg * 0.55);
  const steerHelp = running && game.steer === -f.runDir ? 0.55 : 1;

  if (game.reelHeld) {
    const reelSpeed = (10.5 + save.gear.reel * 2.4) * (running ? 0.42 : 1);
    f.dist -= reelSpeed * dt;
    const tensionGain = (running ? 30 : 11) * fightPower * steerHelp * (1 - save.gear.reel * 0.07);
    f.tension += tensionGain * dt;
    f.reelClick -= dt;
    if (f.reelClick <= 0) { f.reelClick = 0.07; sound.reelTick(); }
  } else {
    f.tension -= 38 * dt;
    if (running) f.dist += 3.6 * fightPower * dt;
  }
  f.tension = clamp(f.tension, 0, 100);
  f.dist = clamp(f.dist, 0, 112);

  const strainLimit = 100 + save.gear.line * 45;
  if (f.tension > 82) {
    f.strain += (f.tension - 82) * 2.6 * dt;
    if (rng() < dt * 3) sound.strain();
  } else {
    f.strain = Math.max(0, f.strain - 26 * dt);
  }
  if (f.strain >= strainLimit) { snapLine(); return; }
  if (f.dist >= 112) { missBite("It ran to the trench and shook free."); game.fish = null; return; }

  // Fish position follows distance-to-pier plus its run direction.
  const homeX = 452 + (f.dist / 100) * 700;
  const sway = running ? f.runDir * 46 : Math.sin(game.time * 1.7) * 16;
  f.x = lerp(f.x, clamp(homeX + sway, 440, 1240), dt * 2.4);
  const surf = surfaceYAt(f.x);
  const jumpArc = f.jump > 0 ? Math.sin((1 - f.jump) * Math.PI) * 92 : 0;
  f.y = lerp(f.y, surf + 34 - jumpArc, dt * (f.jump > 0 ? 9 : 2.2));
  if (running && rng() < dt * 5) {
    game.ripples.push({ x: f.x, y: surf, r: 5, age: 0, max: 34 });
  }

  if (f.dist <= 0) landFish();
}

function surfaceYAt(x) {
  const frac = clamp((x - 452) / 762, 0, 1);
  return 512 - frac * 158;
}

function showCatchCard() {
  const c = game.lastCatch;
  els.catchRarity.textContent = c.perfect ? `${c.species.rarity} · Perfect Hook` : c.species.rarity;
  els.catchRarity.style.color =
    c.species.rarity === "Legendary" ? "#ffd678" :
    c.species.rarity === "Rare" ? "#9fd4ff" :
    c.species.rarity === "Uncommon" ? "#a8e6b0" : "#f0c75e";
  els.catchName.textContent = c.species.name;
  els.catchWeight.textContent = `${c.kg.toFixed(2)} kg${c.record ? " · new record!" : ""}`;
  els.catchNote.textContent = c.species.note;
  els.catchValue.textContent =
    `Catch #${save.caught} counted · worth ${c.value} coins · log ${Object.keys(save.dex).length}/12 species`;
  const cctx = els.catchCanvas.getContext("2d");
  cctx.clearRect(0, 0, 680, 300);
  const glow = cctx.createRadialGradient(340, 150, 10, 340, 150, 260);
  glow.addColorStop(0, "rgba(240,199,94,0.35)");
  glow.addColorStop(1, "rgba(240,199,94,0)");
  cctx.fillStyle = glow;
  cctx.beginPath();
  cctx.ellipse(340, 150, 320, 145, 0, 0, Math.PI * 2);
  cctx.fill();
  const size = clamp(230 + c.kg * 9, 250, 470);
  drawFish(cctx, c.species, 340, 152, size, -0.06, false, 1.2);
  els.catchCard.classList.add("show");
}

function closeCatchCard() {
  els.catchCard.classList.remove("show");
  game.fish = null;
  game.bobber = null;
  game.pendingSpecies = null;
  game.state = "aim";
  setPrompt(save.castsLeft > 0 ? "Cast again — the trench is calling." : "That was the last cast of the day.", aimHint());
  checkDayEnd();
  persist();
}

function bagValue() { return save.bag.reduce((sum, item) => sum + item.value, 0); }

function openShop(dayEnd = false) {
  if (game.state === "caught") { toast("Keep the catch first!"); return; }
  game.shopOpen = true;
  renderShop(dayEnd);
  els.sidePanel.classList.add("show");
  sound.click();
}
function closeShop() {
  game.shopOpen = false;
  els.sidePanel.classList.remove("show");
  if (game.state === "dayend" && save.castsLeft > 0) game.state = "aim";
  sound.click();
}

function renderShop(dayEnd = false) {
  const w = weather();
  els.shopSummary.textContent =
    `Day ${save.day} · ${w.name} · ${save.coins} coins · bag holds ${save.bag.length} fish worth ${bagValue()} coins · caught ${save.caught} total`;
  const body = els.shopBody;
  body.innerHTML = "";

  const add = (html) => {
    const div = document.createElement("div");
    div.innerHTML = html;
    body.append(div);
    return div;
  };

  // Sell row.
  const sellRow = add(`<div class="row"><div><b>Today's catch</b>
    <div class="meta">${save.bag.length ? save.bag.map((i) => {
      const s = SPECIES.find((sp) => sp.id === i.id);
      return `${s.name} ${i.kg.toFixed(2)}kg`;
    }).join(" · ") : "Bag is empty — go catch something."}</div></div></div>`);
  const sellBtn = document.createElement("button");
  sellBtn.className = "primary";
  sellBtn.textContent = `Sell all (+${bagValue()})`;
  sellBtn.disabled = save.bag.length === 0;
  sellBtn.onclick = () => {
    save.coins += bagValue();
    save.earned += bagValue();
    save.bag = [];
    sound.coin();
    checkQuests();
    persist(); refreshHud(); renderShop(dayEnd);
  };
  sellRow.querySelector(".row").append(sellBtn);

  // Gear upgrades.
  add(`<h3>Gear — upgrades change the cast, the hook and the fight</h3>`);
  for (const gear of GEAR) {
    const level = save.gear[gear.id];
    const maxed = level >= gear.levels.length - 1;
    const nextCost = maxed ? null : gear.costs[level + 1];
    const row = add(`<div class="row"><div><b>${gear.name}: ${gear.levels[level]}</b>
      <div class="meta">${gear.blurb}${maxed ? "" : ` Next: ${gear.levels[level + 1]}`}</div></div></div>`);
    const btn = document.createElement("button");
    btn.textContent = maxed ? "Max" : `Upgrade ${nextCost}c`;
    btn.disabled = maxed || save.coins < nextCost;
    btn.onclick = () => {
      save.coins -= nextCost;
      save.gear[gear.id] += 1;
      sound.coin();
      toast(`${gear.name} upgraded: ${gear.levels[save.gear[gear.id]]}`);
      persist(); refreshHud(); renderShop(dayEnd);
    };
    row.querySelector(".row").append(btn);
  }

  // Quests.
  add(`<h3>Harbor quests</h3>`);
  for (const q of QUESTS) {
    const done = save.questsDone.includes(q.id);
    const progress = Math.min(questProgress(q), q.target);
    add(`<div class="row"><div>${done ? "Done" : "Open"} — ${q.text}
      <div class="meta">${progress}/${q.target}</div></div>
      <div class="price">+${q.reward}c</div></div>`);
  }

  // Species log.
  add(`<h3>Species log — ${Object.keys(save.dex).length}/12 recorded</h3>`);
  const grid = document.createElement("div");
  grid.className = "dex-grid";
  for (const s of SPECIES) {
    const cell = document.createElement("div");
    const seen = save.dex[s.id] || 0;
    cell.className = `dex-cell${seen ? "" : " unknown"}`;
    cell.innerHTML = seen
      ? `<b>${s.name}</b><span>${s.rarity} · caught ${seen} · best ${save.best[s.id].toFixed(2)} kg</span>`
      : `<b>???</b><span>${s.rarity} · ${ZONES.find((z) => z.id === s.zone).name}</span>`;
    grid.append(cell);
  }
  body.append(grid);

  // Day controls.
  const dayRow = add(`<div class="row" style="margin-top:14px"><div><b>${dayEnd || save.castsLeft <= 0 ? "Rest until tomorrow" : "End the day early"}</b>
    <div class="meta">A new day brings new weather and 20 fresh casts.</div></div></div>`);
  const dayBtn = document.createElement("button");
  dayBtn.className = "primary";
  dayBtn.textContent = `Start day ${save.day + 1}`;
  dayBtn.onclick = () => {
    save.day += 1;
    save.castsLeft = 20;
    save.weatherIdx = Math.floor(rng() * WEATHERS.length);
    game.state = "aim";
    game.bobber = null;
    game.fish = null;
    game.pendingSpecies = null;
    game.reelHeld = false;
    els.catchCard.classList.remove("show");
    persist(); refreshHud(); closeShop();
    toast(`Day ${save.day}: ${weather().name}`);
    setPrompt(`Day ${save.day} — ${weather().name}. ${weather().note}`, aimHint());
  };
  dayRow.querySelector(".row").append(dayBtn);
}

function drawSky() {
  const w = weather();
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 40);
  if (w.id === "rain") {
    sky.addColorStop(0, "#5d7488"); sky.addColorStop(0.7, "#93a8b5"); sky.addColorStop(1, "#c3cdd2");
  } else if (w.id === "mist") {
    sky.addColorStop(0, "#8fa8bc"); sky.addColorStop(0.7, "#d9c9ae"); sky.addColorStop(1, "#f2ddba");
  } else if (w.id === "golden") {
    sky.addColorStop(0, "#7a5a9e"); sky.addColorStop(0.55, "#e07a4a"); sky.addColorStop(1, "#ffd678");
  } else {
    sky.addColorStop(0, "#3d6f9e"); sky.addColorStop(0.55, "#e8a06a"); sky.addColorStop(1, "#ffd9a0");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON + 2);

  // Sun low over the trench.
  const sunX = 1010, sunY = HORIZON - 58;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  sunGlow.addColorStop(0, "rgba(255,236,180,0.95)");
  sunGlow.addColorStop(0.25, "rgba(255,196,110,0.55)");
  sunGlow.addColorStop(1, "rgba(255,196,110,0)");
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Layered headlands.
  const ridge = (base, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.013 + seed * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON);
    ctx.closePath();
    ctx.fill();
  };
  ridge(HORIZON - 6, 86, "rgba(74,90,122,0.55)", 1.7);
  ridge(HORIZON - 2, 52, "rgba(52,72,94,0.75)", 4.2);

  // Clouds drifting with the weather's wind.
  ctx.fillStyle = w.id === "rain" ? "rgba(70,88,104,0.7)" : "rgba(255,240,220,0.55)";
  const drift = (game.time * (6 + w.wind * 22)) % 1500;
  const clouds = [[140, 66, 1], [520, 44, 0.75], [860, 84, 1.15], [1150, 52, 0.85], [330, 118, 0.6]];
  for (const [cx, cy, s] of clouds) {
    const x = ((cx + drift) % 1500) - 110;
    ctx.beginPath();
    ctx.ellipse(x, cy, 58 * s, 24 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 40 * s, cy + 9 * s, 38 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 42 * s, cy + 8 * s, 42 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 4 * s, cy - 14 * s, 34 * s, 19 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Birds.
  ctx.strokeStyle = "rgba(30,44,60,0.75)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const bx = ((game.time * 26 + i * 230) % 1420) - 70;
    const by = 92 + i * 22 + Math.sin(game.time * 1.3 + i * 2) * 7;
    const flap = Math.sin(game.time * 7 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

function drawWater() {
  const water = ctx.createLinearGradient(0, HORIZON, 0, H);
  water.addColorStop(0, "#e8a06a");
  water.addColorStop(0.12, "#4d8fa8");
  water.addColorStop(0.45, "#1f6f8b");
  water.addColorStop(1, "#123a5c");
  ctx.fillStyle = water;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Zone bands, labelled so distance reads as a choice.
  for (const zone of ZONES) {
    const a = landingFor(zone.min);
    const b = landingFor(Math.min(zone.max, 1));
    ctx.fillStyle = zone.id === "trench" ? "rgba(10,26,54,0.30)" :
      zone.id === "channel" ? "rgba(20,80,110,0.18)" : "rgba(46,143,134,0.16)";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y + 66);
    ctx.lineTo(b.x, b.y + 66);
    ctx.lineTo(b.x, H);
    ctx.lineTo(a.x, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,246,227,0.72)";
    ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${zone.name} · ${zone.depth}`, (a.x + b.x) / 2, H - 96);
  }

  // Sun glitter path.
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = HORIZON + 14 + t * 330;
    const spread = 26 + t * 150;
    const x = 1010 + Math.sin(i * 12.9898) * spread + Math.sin(game.time * 2 + i) * 7;
    const len = 14 + t * 54 * (0.5 + 0.5 * Math.sin(i * 7.3 + game.time * 3));
    ctx.fillStyle = `rgba(255,214,140,${0.34 - t * 0.16})`;
    ctx.fillRect(x - len / 2, y, len, 3);
  }

  // Moving wave strokes.
  ctx.strokeStyle = "rgba(220,245,255,0.28)";
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = HORIZON + 34 + row * 44;
    for (let i = 0; i < 7; i++) {
      const x = ((i * 197 + row * 89 + game.time * (14 + row * 3)) % 1400) - 60;
      const len = 34 + row * 7;
      ctx.beginPath();
      ctx.moveTo(x, y + Math.sin(game.time * 1.8 + i + row) * 2.5);
      ctx.quadraticCurveTo(x + len / 2, y - 4, x + len, y);
      ctx.stroke();
    }
  }

  // Fish shadows under the surface.
  for (const s of game.shadows) {
    drawFish(ctx, s.species, s.x, s.y, s.size, 0, s.vx < 0, s.wiggle, 0.30);
  }

  // Reeds at the shallow edge.
  ctx.strokeStyle = "#2e6b4f";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const x = 438 + i * 13 + Math.sin(i * 3.7) * 5;
    const sway = Math.sin(game.time * 1.4 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(x, 566);
    ctx.quadraticCurveTo(x + sway * 0.4, 512, x + sway, 468 - (i % 4) * 13);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = "#6e4526";
      ctx.beginPath();
      ctx.ellipse(x + sway, 462 - (i % 4) * 13, 5, 13, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ripples.
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(230,250,255,${0.55 * (1 - r.age / 1.1)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWeatherFx() {
  const w = weather();
  if (w.id === "rain") {
    ctx.strokeStyle = "rgba(210,235,255,0.5)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137 + game.time * 420) % 1400) - 60;
      const y = ((i * 211 + game.time * 640) % 760) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 22);
      ctx.stroke();
    }
  }
  if (w.id === "mist") {
    for (let i = 0; i < 5; i++) {
      const y = HORIZON + 26 + i * 52;
      const x = Math.sin(game.time * 0.16 + i * 2.1) * 90;
      const grad = ctx.createLinearGradient(0, y - 30, 0, y + 30);
      grad.addColorStop(0, "rgba(240,238,230,0)");
      grad.addColorStop(0.5, "rgba(240,238,230,0.34)");
      grad.addColorStop(1, "rgba(240,238,230,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(x - 100, y - 30, W + 200, 60);
    }
  }
}

function rodTip(hand) {
  let bend = 0;
  if (game.state === "charging") bend = -game.power * 46;
  if (game.state === "fight" && game.fish) bend = game.fish.tension * 0.85;
  if (game.state === "bite") bend = 34;
  if (game.state === "waiting") bend = 8 + Math.sin(game.time * 2) * 3;
  return { x: hand.x + 168 - bend * 0.55, y: hand.y - 128 + bend, bend };
}

function drawLineAndBobber(hand) {
  const tip = rodTip(hand);
  // Rod.
  ctx.strokeStyle = "#3d2c1c";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hand.x - 16, hand.y + 14);
  ctx.quadraticCurveTo(hand.x + 96, hand.y - 86, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(240,199,94,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hand.x + 40, hand.y - 42);
  ctx.quadraticCurveTo(hand.x + 110, hand.y - 92, tip.x, tip.y);
  ctx.stroke();
  // Reel spool.
  ctx.fillStyle = "#c9a24d";
  ctx.beginPath();
  ctx.arc(hand.x + 8, hand.y + 12, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#6e5518";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  if (game.shopOpen || game.helpOpen) return;

  let target = null;
  if (game.state === "aim" || game.state === "charging") {
    const frac = game.state === "charging" ? clamp(0.08 + game.power * 0.92 + weather().wind * 0.05, 0.03, 1) : game.aimFrac;
    target = landingFor(clamp(frac, 0.03, 1));
    // Aim marker and dotted forecast.
    ctx.strokeStyle = "rgba(255,246,227,0.85)";
    ctx.lineWidth = 2.4;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + target.x) / 2, Math.min(tip.y, target.y) - 170, target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(game.time * 5) * 0.14;
    ctx.strokeStyle = "#ffd678";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(target.x, target.y, 30 * pulse, 11 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(13,34,46,0.85)";
    const zone = zoneForDistance(clamp(frac, 0.03, 1));
    const label = `${zone.name} · ${zone.depth}`;
    ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
    const tw = ctx.measureText(label).width + 24;
    roundedRect(ctx, target.x - tw / 2, target.y - 52, tw, 30, 9);
    ctx.fill();
    ctx.fillStyle = "#fff6e3";
    ctx.textAlign = "center";
    ctx.fillText(label, target.x, target.y - 31);
    if (game.state === "charging") drawPowerMeter();
    return;
  }

  if (game.bobber && game.state === "flying") target = { x: game.bobber.x, y: game.bobber.y };
  else if (game.state === "fight" && game.fish) target = { x: game.fish.x, y: game.fish.y - 8 };
  else if (game.bobber) target = { x: game.bobber.tx, y: game.bobber.ty };
  if (!target) return;

  // The line: taut in a fight, slack while waiting.
  const taut = game.state === "fight" ? clamp(game.fish.tension / 100, 0.15, 1) : 0.18;
  const sag = (1 - taut) * 90;
  ctx.strokeStyle = game.state === "fight" && game.fish.tension > 82
    ? "rgba(255,110,80,0.95)" : "rgba(255,250,235,0.9)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + target.x) / 2, (tip.y + target.y) / 2 + sag, target.x, target.y);
  ctx.stroke();

  // Bobber.
  if (game.state !== "fight") {
    const dip = game.state === "bite" ? 13 : Math.sin(game.time * 3.2) * 2.6;
    ctx.fillStyle = "#e8e2d4";
    ctx.beginPath();
    ctx.arc(target.x, target.y + dip, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#c9542e";
    ctx.beginPath();
    ctx.arc(target.x, target.y + dip, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#ffd678";
    ctx.fillRect(target.x - 2, target.y + dip - 20, 4, 12);
  }

  if (game.state === "bite") {
    const scale = 1 + Math.sin(game.time * 18) * 0.16;
    ctx.save();
    ctx.translate(target.x, target.y - 74);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#c9542e";
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff6e3";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 38px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 0, 14);
    ctx.restore();
    // Shrinking strike window ring.
    const left = 1 - game.biteTimer / game.biteWindow;
    ctx.strokeStyle = "#ffd678";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(target.x, target.y - 74, 36, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
    ctx.stroke();
  }
}

function drawPowerMeter() {
  const x = 470, y = 132, w = 340, h = 22;
  ctx.fillStyle = "rgba(13,34,46,0.88)";
  roundedRect(ctx, x - 14, y - 40, w + 28, 84, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(240,199,94,0.5)";
  ctx.stroke();
  ctx.fillStyle = "#fff6e3";
  ctx.font = "800 17px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("CAST POWER", x, y - 14);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, "#2e8f86");
  grad.addColorStop(0.55, "#f0c75e");
  grad.addColorStop(1, "#c9542e");
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundedRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = grad;
  roundedRect(ctx, x, y, Math.max(10, w * game.power), h, 8);
  ctx.fill();
  ctx.fillStyle = "rgba(255,246,227,0.85)";
  ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Reeds", x, y + h + 18);
  ctx.textAlign = "center";
  ctx.fillText("Channel", x + w * 0.54, y + h + 18);
  ctx.textAlign = "right";
  ctx.fillText("Trench", x + w, y + h + 18);
}

function drawFightHud() {
  if (game.state !== "fight" || !game.fish) return;
  const f = game.fish;
  const x = 390, y = 118, w = 500;
  ctx.fillStyle = "rgba(13,34,46,0.9)";
  roundedRect(ctx, x - 18, y - 46, w + 36, 142, 16);
  ctx.fill();
  ctx.strokeStyle = "rgba(240,199,94,0.55)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = "#fff6e3";
  ctx.font = "800 19px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  const modeText = f.mode === "calm" ? "It is tiring — reel!" :
    f.mode === "thrash" ? "It thrashes at the surface!" :
    `It runs ${f.runDir > 0 ? "right" : "left"} — steer ${f.runDir > 0 ? "A" : "D"}, ease off!`;
  ctx.fillText(modeText, x, y - 16);
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffd678";
  ctx.fillText(`${Math.max(0, Math.round(f.dist))} m`, x + w, y - 16);

  // Tension bar with green / amber / red bands.
  const bands = [[0, 0.55, "#3fae6a"], [0.55, 0.82, "#f0c75e"], [0.82, 1, "#d94f30"]];
  for (const [a, b, color] of bands) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.32;
    ctx.fillRect(x + w * a, y, w * (b - a), 20);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = f.tension > 82 ? "#ff6a4a" : f.tension > 55 ? "#ffd678" : "#7fe0a8";
  roundedRect(ctx, x, y, Math.max(8, w * f.tension / 100), 20, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(255,246,227,0.9)";
  ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LINE TENSION", x, y + 38);

  // Strain (line health) bar.
  const strainLimit = 100 + save.gear.line * 45;
  const strainFrac = clamp(f.strain / strainLimit, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundedRect(ctx, x, y + 48, w, 12, 6);
  ctx.fill();
  ctx.fillStyle = strainFrac > 0.65 ? "#ff6a4a" : "#9fd4ff";
  roundedRect(ctx, x, y + 48, Math.max(6, w * (1 - strainFrac)), 12, 6);
  ctx.fill();
  ctx.fillStyle = "rgba(255,246,227,0.9)";
  ctx.fillText("LINE STRENGTH", x, y + 78);
  ctx.textAlign = "right";
  ctx.fillText(game.reelHeld ? "REELING" : "hold SPACE / mouse to reel", x + w, y + 78);
}

function drawParticles() {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawSky();
  drawLighthouse(ctx, 1152, HORIZON + 4, game.time, 0.92);
  drawBoat(ctx, 742, HORIZON + 26, game.time, false);
  drawBoat(ctx, 1018, HORIZON + 48, game.time + 3, true);
  drawWater();

  // The hooked fish, under or breaking the surface.
  if (game.state === "fight" && game.fish) {
    const f = game.fish;
    const size = clamp(96 + f.kg * 7, 110, 250);
    const angle = f.jump > 0 ? -0.55 + (1 - f.jump) * 0.9 : Math.sin(game.time * 2.4) * 0.08;
    drawFish(ctx, f.species, f.x, f.y, size, angle, f.runDir < 0, f.wiggle, f.jump > 0 ? 1 : 0.92);
    if (f.species.rarity === "Rare" || f.species.rarity === "Legendary") {
      ctx.fillStyle = "rgba(13,34,46,0.85)";
      ctx.font = "800 16px 'Segoe UI', system-ui, sans-serif";
      const label = `${f.species.rarity} — ${f.species.name}`;
      const tw = ctx.measureText(label).width + 26;
      roundedRect(ctx, f.x - tw / 2, f.y - size * 0.52 - 44, tw, 30, 9);
      ctx.fill();
      ctx.fillStyle = "#ffd678";
      ctx.textAlign = "center";
      ctx.fillText(label, f.x, f.y - size * 0.52 - 23);
    }
  }

  const deckY = drawPier(ctx, W, HORIZON, game.time);
  const lean = game.state === "charging" ? -game.power * 0.1 :
    game.state === "fight" && game.fish ? game.fish.tension * 0.0011 : 0.02;
  const hand = drawFisher(ctx, 252, deckY - 14, { lean, armLift: game.state === "charging" ? -game.power * 16 : 0 }, game.time);
  drawLineAndBobber(hand);
  drawParticles();
  drawWeatherFx();
  drawFightHud();

  // Vignette to keep the frame composed.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(4,14,24,0.34)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function pressAction() {
  sound.ensure();
  if (game.shopOpen || game.helpOpen) return;
  if (game.state === "aim") startCharge();
  else if (game.state === "waiting" || game.state === "bite") strike();
  else if (game.state === "fight") game.reelHeld = true;
  else if (game.state === "caught") closeCatchCard();
  else if (game.state === "dayend") openShop(true);
}
function releaseAction() {
  if (!game.shopOpen && !game.helpOpen && game.state === "charging") releaseCast();
  game.reelHeld = false;
}

canvas.addEventListener("pointerdown", (e) => { if (e.button !== 0) return; e.preventDefault(); pressAction(); });
window.addEventListener("blur", () => { game.reelHeld = false; game.keys.clear(); game.steer = 0; });
window.addEventListener("pointercancel", () => { game.reelHeld = false; });
window.addEventListener("pointerup", releaseAction);
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * W;
  if (game.state === "aim") {
    game.aimFrac = clamp((x - 452) / 762, 0.03, 1);
    setPrompt("Hold to charge your cast, release to throw.", aimHint());
  }
});

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === " ") e.preventDefault();
  if (e.repeat) return;
  game.keys.add(key);
  if (key === "a") game.steer = -1;
  if (key === "d") game.steer = 1;
  if (key === "l") { game.shopOpen ? closeShop() : openShop(game.state === "dayend"); return; }
  if (key === "h") {
    game.helpOpen = !game.helpOpen;
    els.helpPanel.classList.toggle("show", game.helpOpen);
    return;
  }
  if (key === "m") toggleSound();
  if (key === "enter" && game.state === "caught") { closeCatchCard(); return; }
  if (key === " ") pressAction();
});
window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  game.keys.delete(key);
  if (key === "a" && game.steer === -1) game.steer = game.keys.has("d") ? 1 : 0;
  if (key === "d" && game.steer === 1) game.steer = game.keys.has("a") ? -1 : 0;
  if (key === " ") releaseAction();
});

function toggleSound() {
  sound.muted = !sound.muted;
  $("btn-sound").textContent = sound.muted ? "Sound: off" : "Sound: on";
}
$("btn-shop").onclick = () => { game.shopOpen ? closeShop() : openShop(game.state === "dayend"); };
$("btn-close-shop").onclick = closeShop;
$("btn-sound").onclick = toggleSound;
$("btn-help").onclick = () => {
  game.helpOpen = !game.helpOpen;
  els.helpPanel.classList.toggle("show", game.helpOpen);
};
$("btn-close-help").onclick = () => {
  game.helpOpen = false;
  els.helpPanel.classList.remove("show");
};
$("btn-keep").onclick = closeCatchCard;

// Screenshot staging: ?shot=cover|bite|catch|shop sets a real game state
// so each screenshot is a true render of play, not a mock-up.
function stageShot() {
  if (!shotMode) return;
  save = freshSave();
  save.coins = 186;
  save.day = 3;
  save.castsLeft = 14;
  save.caught = 9;
  save.earned = 240;
  save.gear = { rod: 1, line: 1, lure: 2, reel: 1 };
  save.dex = { minnow: 2, perch: 1, trout: 2, pike: 1, catfish: 1, eel: 1, tuna: 1 };
  save.best = { minnow: 0.31, perch: 1.1, trout: 2.9, pike: 4.4, catfish: 6.2, eel: 2.7, tuna: 12.5 };
  save.zoneCaught = { reeds: 3, channel: 5, trench: 1 };
  save.rareCaught = 1;
  save.weatherIdx = 4; // golden hour
  game.time = 8.4;

  const lantern = SPECIES.find((s) => s.id === "lantern");
  if (shotMode === "cover" || shotMode === "fight") {
    game.state = "fight";
    game.zone = ZONES[2];
    game.castFrac = 0.86;
    game.bobber = { tx: 1107, ty: 376, landed: true };
    game.fish = {
      species: lantern, kg: 8.6, perfect: true,
      x: 940, y: 330, dist: 38, tension: 64, strain: 12,
      mode: "thrash", modeTimer: 9, runDir: 1, wiggle: 2.2, jump: 0.52, tired: 0.2, reelClick: 0,
    };
    game.reelHeld = true;
    splash(940, 408, 34, 1.5);
    setPrompt("On the line: a Rare Lantern Angler breaks the surface!",
      "Hold to reel · release during runs · keep tension out of the red");
    toast("PERFECT HOOK!");
  } else if (shotMode === "bite") {
    game.state = "bite";
    game.zone = ZONES[1];
    game.castFrac = 0.55;
    game.bobber = { tx: 871, ty: 425, landed: true };
    game.pendingSpecies = SPECIES.find((s) => s.id === "eel");
    game.biteTimer = 0.12;
    game.biteWindow = 0.96;
    splash(871, 425, 20, 1);
    setPrompt("BITE! Strike now!", "SPACE or click — fast strike = Perfect Hook, +25% value");
  } else if (shotMode === "catch") {
    save.caught = 10;
    save.dex.lantern = 1;
    save.best.lantern = 8.6;
    game.state = "caught";
    game.lastCatch = { species: lantern, kg: 8.6, value: 168, perfect: true, record: true };
    game.bobber = { tx: 940, ty: 400, landed: true };
    showCatchCard();
    setPrompt("Landed! The catch is counted in the log.", "Sell it in the Harbor Log & Shop (L)");
  } else if (shotMode === "shop") {
    save.bag = [
      { id: "trout", kg: 2.9, value: 24, perfect: false },
      { id: "eel", kg: 2.7, value: 71, perfect: true },
      { id: "lantern", kg: 8.6, value: 168, perfect: true },
    ];
    game.state = "aim";
    game.aimFrac = 0.8;
    openShop(false);
    setPrompt("The day so far, priced in the harbor log.", "Sell the bag, upgrade gear, chase the last 5 species");
  } else {
    game.state = "aim";
    game.aimFrac = 0.8;
    setPrompt("Hold to charge your cast, release to throw.", aimHint());
  }
  refreshHud();
}

stageShot();
refreshHud();
if (!shotMode) setPrompt("Hold to charge your cast, release to throw.", aimHint());

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!shotMode) update(dt);
  else {
    // Keep water and particles alive for staged screenshots.
    game.time += dt * 0.35;
    for (const p of game.particles) {
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    }
    game.particles = game.particles.filter((p) => p.age < p.life);
    for (const r of game.ripples) { r.age += dt; r.r += 52 * dt; }
    game.ripples = game.ripples.filter((r) => r.age < 1.1);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
