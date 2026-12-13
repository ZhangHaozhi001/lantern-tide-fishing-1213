// Headless balance checks for Lantern Tide's tables.
// Run: node tests/simulate.mjs
import { SPECIES, ZONES, WEATHERS, zoneForDistance, pickSpecies, rollWeight, priceFor } from "../game/src/data.js";

let failures = 0;
const check = (name, ok) => {
  console.log(`${ok ? "ok" : "FAIL"} - ${name}`);
  if (!ok) failures++;
};

check("12 species", SPECIES.length === 12);
check("every zone has fish", ZONES.every((z) => SPECIES.some((s) => s.zone === z.id)));
check("zone boundaries", zoneForDistance(0.1).id === "reeds" &&
  zoneForDistance(0.5).id === "channel" && zoneForDistance(0.9).id === "trench");
check("weights stay in range", SPECIES.every((s) => {
  for (let i = 0; i < 200; i++) {
    const kg = rollWeight(s, Math.random);
    if (kg < s.minKg - 0.01 || kg > s.maxKg + 0.01) return false;
  }
  return true;
}));
check("perfect hook pays more", SPECIES.every((s) =>
  priceFor(s, s.maxKg / 2, true) > priceFor(s, s.maxKg / 2, false)));
check("deeper zones pay more on average", (() => {
  const avg = (zone) => {
    let total = 0;
    for (let i = 0; i < 4000; i++) {
      const s = pickSpecies(zone, 0, WEATHERS[0], Math.random);
      total += priceFor(s, rollWeight(s, Math.random), false);
    }
    return total / 4000;
  };
  const reeds = avg("reeds"), channel = avg("channel"), trench = avg("trench");
  console.log(`  average value reeds=${reeds.toFixed(1)} channel=${channel.toFixed(1)} trench=${trench.toFixed(1)}`);
  return reeds < channel && channel < trench;
})());
check("legendary is rare", (() => {
  let seen = 0;
  for (let i = 0; i < 20000; i++) {
    if (pickSpecies("trench", 0, WEATHERS[0], Math.random).rarity === "Legendary") seen++;
  }
  console.log(`  legendary rate ${(seen / 200).toFixed(2)}%`);
  return seen / 20000 < 0.03;
})());
check("lure improves rare odds", (() => {
  const rate = (lure) => {
    let rare = 0;
    for (let i = 0; i < 20000; i++) {
      const r = pickSpecies("channel", lure, WEATHERS[0], Math.random).rarity;
      if (r === "Rare") rare++;
    }
    return rare;
  };
  return rate(3) > rate(0);
})());

console.log(failures ? `${failures} failures` : "all balance checks passed");
process.exit(failures ? 1 : 0);
