// Lantern Tide species, zones, gear and weather tables.
// Every name and creature here was invented for this game.
export const ZONES = [
  { id: "reeds", name: "Reed Shallows", min: 0.0, max: 0.36, depth: "1-3 m", tint: "#2e8f86" },
  { id: "channel", name: "Amber Channel", min: 0.36, max: 0.72, depth: "4-9 m", tint: "#1f6f8b" },
  { id: "trench", name: "Lantern Trench", min: 0.72, max: 1.01, depth: "10-18 m", tint: "#173f6e" },
];

export const SPECIES = [
  { id: "minnow", name: "Copper Minnow", zone: "reeds", rarity: "Common", minKg: 0.08, maxKg: 0.4, base: 3, fight: 0.35, speed: 0.7, hue: 28, body: "#d98a4b", fin: "#8c4b22", pattern: "stripe", note: "Darts between reed shadows at first light." },
  { id: "perch", name: "Moss Perch", zone: "reeds", rarity: "Common", minKg: 0.3, maxKg: 1.4, base: 7, fight: 0.55, speed: 0.8, hue: 95, body: "#6f9e57", fin: "#38512c", pattern: "bars", note: "Guards the warm edge of the pier posts." },
  { id: "frogfish", name: "Puddle Frogfish", zone: "reeds", rarity: "Uncommon", minKg: 0.5, maxKg: 2.2, base: 16, fight: 0.7, speed: 0.55, hue: 130, body: "#4d8f6a", fin: "#274d38", pattern: "spots", note: "Croaks once when the hook lands nearby." },
  { id: "koi", name: "Paper Koi", zone: "reeds", rarity: "Rare", minKg: 0.8, maxKg: 3.4, base: 42, fight: 0.85, speed: 0.9, hue: 8, body: "#f2e3c9", fin: "#c94f38", pattern: "patch", note: "Pale as a folded letter, red at the edges." },
  { id: "trout", name: "Amber Trout", zone: "channel", rarity: "Common", minKg: 0.6, maxKg: 3.8, base: 18, fight: 0.9, speed: 1.1, hue: 36, body: "#b97a3e", fin: "#6e3f1d", pattern: "spots", note: "Runs with the channel current, then turns." },
  { id: "pike", name: "Reed Pike", zone: "channel", rarity: "Uncommon", minKg: 1.2, maxKg: 6.5, base: 34, fight: 1.15, speed: 1.25, hue: 80, body: "#5d7d45", fin: "#2f4423", pattern: "stripe", note: "An ambush with a long memory for lures." },
  { id: "catfish", name: "Bell Catfish", zone: "channel", rarity: "Uncommon", minKg: 2.0, maxKg: 9.0, base: 48, fight: 1.25, speed: 0.75, hue: 220, body: "#54677e", fin: "#2c3a4d", pattern: "plain", note: "Its whiskers ring faintly against the line." },
  { id: "eel", name: "Glass Eel", zone: "channel", rarity: "Rare", minKg: 0.7, maxKg: 4.2, base: 66, fight: 1.05, speed: 1.45, hue: 190, body: "#9fd4d6", fin: "#4d8f96", pattern: "stripe", note: "Nearly invisible until it bends the light." },
  { id: "tuna", name: "Dawn Tuna", zone: "trench", rarity: "Uncommon", minKg: 4.0, maxKg: 18.0, base: 95, fight: 1.6, speed: 1.6, hue: 210, body: "#3d6f9e", fin: "#1d3d5c", pattern: "stripe", note: "Crosses the trench like a thrown spear." },
  { id: "lantern", name: "Lantern Angler", zone: "trench", rarity: "Rare", minKg: 2.5, maxKg: 11.0, base: 140, fight: 1.45, speed: 0.9, hue: 265, body: "#4a3d6e", fin: "#241c3d", pattern: "spots", note: "Carries its own small moon into the deep." },
  { id: "ray", name: "Velvet Ray", zone: "trench", rarity: "Rare", minKg: 5.0, maxKg: 22.0, base: 175, fight: 1.7, speed: 1.0, hue: 240, body: "#3d4a7a", fin: "#1f2745", pattern: "spots", note: "Flies slowly under the boat traffic." },
  { id: "leviathan", name: "Old Lanternback", zone: "trench", rarity: "Legendary", minKg: 18.0, maxKg: 46.0, base: 520, fight: 2.2, speed: 1.35, hue: 45, body: "#7a5a2e", fin: "#3d2c14", pattern: "patch", note: "The pier lamps dim when it passes below." },
];

export const GEAR = [
  { id: "rod", name: "Rod", icon: "rod", levels: ["Bamboo Rod", "Cedar Rod", "Carbon Rod", "Lanternwood Rod"], costs: [0, 60, 160, 380], blurb: "Wider perfect-hook window, steadier casts." },
  { id: "line", name: "Line", icon: "line", levels: ["Hemp Line", "Braided Line", "Steel-core Line", "Moonthread Line"], costs: [0, 50, 140, 320], blurb: "More strain headroom before a snap." },
  { id: "lure", name: "Lure", icon: "lure", levels: ["Plain Hook", "Copper Spoon", "Glass Minnow", "Lantern Lure"], costs: [0, 45, 130, 300], blurb: "Faster bites and better rare odds." },
  { id: "reel", name: "Reel", icon: "reel", levels: ["Hand Reel", "Brass Reel", "Twin-drag Reel", "Harbor Reel"], costs: [0, 55, 150, 340], blurb: "Reel faster without spiking tension." },
];

export const WEATHERS = [
  { id: "clear", name: "Clear dawn", bite: 1.0, rare: 1.0, wind: 0.0, note: "Flat water. Every ripple tells the truth." },
  { id: "breeze", name: "Harbor breeze", bite: 1.08, rare: 1.05, wind: 0.35, note: "Casts drift right. Aim a touch left." },
  { id: "mist", name: "Low mist", bite: 0.92, rare: 1.35, wind: -0.12, note: "Slow bites, but rare fish feel brave." },
  { id: "rain", name: "Soft rain", bite: 1.22, rare: 1.12, wind: 0.1, note: "Rain rings hide your bobber. Fish love it." },
  { id: "golden", name: "Golden hour", bite: 1.12, rare: 1.5, wind: 0.0, note: "One bright hour. The trench wakes up." },
];

export const QUESTS = [
  { id: "first", text: "Land your first fish", target: 1, metric: "caught", reward: 15 },
  { id: "five", text: "Land 5 fish in total", target: 5, metric: "caught", reward: 35 },
  { id: "channel", text: "Catch a fish from the Amber Channel", target: 1, metric: "channel", reward: 30 },
  { id: "trench", text: "Catch a fish from the Lantern Trench", target: 1, metric: "trench", reward: 60 },
  { id: "rare", text: "Catch a Rare or Legendary fish", target: 1, metric: "rare", reward: 80 },
  { id: "rich", text: "Earn 400 coins from sales", target: 400, metric: "earned", reward: 90 },
  { id: "dex", text: "Record 8 species in the log", target: 8, metric: "species", reward: 120 },
];

export function zoneForDistance(frac) {
  return ZONES.find((z) => frac >= z.min && frac < z.max) || ZONES[ZONES.length - 1];
}

export function rarityWeight(rarity, lureLevel, weather) {
  const base = { Common: 100, Uncommon: 46, Rare: 15, Legendary: 2.2 }[rarity] || 10;
  if (rarity === "Common") return base;
  return base * (1 + lureLevel * 0.22) * (weather ? weather.rare : 1);
}

export function pickSpecies(zoneId, lureLevel, weather, rng) {
  const pool = SPECIES.filter((s) => s.zone === zoneId);
  let total = 0;
  const weights = pool.map((s) => {
    const w = rarityWeight(s.rarity, lureLevel, weather);
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function rollWeight(species, rng) {
  // Skew toward small fish; the top of the range stays a story.
  const t = Math.pow(rng(), 1.65);
  const kg = species.minKg + (species.maxKg - species.minKg) * t;
  return Math.round(kg * 100) / 100;
}

export function priceFor(species, kg, perfect) {
  const sizeBonus = 0.65 + (kg / species.maxKg) * 1.15;
  const perfectBonus = perfect ? 1.25 : 1;
  return Math.max(1, Math.round(species.base * sizeBonus * perfectBonus));
}
