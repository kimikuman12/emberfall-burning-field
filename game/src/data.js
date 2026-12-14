// EMBERFALL data: every count in the title is generated here, for real.
// 7 modes x 100 maps (10 regions x 10) x 96 unit forms (12 classes x 8 houses)
// x 48 abilities (12 classes x 4) x 36 relics x 24 bosses.

export const MODES = [
  { id: "campaign",  name: "CAMPAIGN",  blurb: "100 maps across 10 burning regions", color: "#68a054", fire: 1, foes: 5 },
  { id: "skirmish",  name: "SKIRMISH",  blurb: "One map, seeded, sudden fire",       color: "#d66e32", fire: 2, foes: 6 },
  { id: "siege",     name: "SIEGE",     blurb: "Hold the castle gate for 10 turns",  color: "#787c8c", fire: 1, foes: 8 },
  { id: "duel",      name: "DUEL",      blurb: "Your champion against theirs",       color: "#603496", fire: 1, foes: 1 },
  { id: "horde",     name: "HORDE",     blurb: "Waves of wolves, golems, ash-kin",   color: "#346e42", fire: 1, foes: 9 },
  { id: "ashrace",   name: "ASH RACE",  blurb: "Outrun the fire front to the ford",  color: "#e8be6e", fire: 3, foes: 4 },
  { id: "bossrush",  name: "BOSS RUSH", blurb: "24 bosses, back to back",            color: "#b22c34", fire: 2, foes: 3 },
];

export const REGIONS = [
  ["Frostmere", "#dfe9f2", "#9db8cc"], ["Pinewatch", "#5d9a54", "#3d6e3c"],
  ["Emberfields", "#8fbf62", "#5d8a44"], ["Suncleft", "#e8c078", "#c29854"],
  ["Mirefen", "#6a9a72", "#46684e"], ["Ashlands", "#8a8288", "#5c545c"],
  ["Cindercoast", "#7ab0b8", "#4e7e88"], ["Thornwild", "#4e8a4a", "#326030"],
  ["Gloamreach", "#7a6a9a", "#504468"], ["Pyraxis Throne", "#a84a3c", "#6e2e26"],
];
const MAP_WORDS = ["Ford", "Gate", "Hollow", "Stair", "Field", "Watch", "Bridge", "Vale", "Crown", "Pyre"];

// 100 campaign maps: region r, stage s -> deterministic seed, biome, objective.
export const MAPS = [];
for (let r = 0; r < 10; r++) for (let s = 0; s < 10; s++) {
  MAPS.push({
    n: r * 10 + s + 1, region: REGIONS[r][0], name: `${REGIONS[r][0]} ${MAP_WORDS[s]}`,
    seed: 1000 + r * 137 + s * 31, boss: s === 9,
    objective: s === 9 ? "Slay the boss" : ["Defeat every foe", "Survive 8 turns", "Reach the ford", "Hold the gate"][s % 4],
  });
}

export const CLASSES = [
  // name, hp, move, range, atk, def, art kind
  ["Knight", 34, 3, 1, 11, 4, "knight"], ["Archer", 22, 3, 3, 10, 1, "archer"],
  ["Pyromancer", 20, 3, 2, 13, 0, "mage"], ["Wolf Rider", 26, 5, 1, 10, 2, "wolf"],
  ["Bombard", 24, 2, 4, 15, 1, "cannon"], ["Stone Golem", 48, 2, 1, 13, 6, "golem"],
  ["Lancer", 28, 4, 1, 12, 2, "knight"], ["Stormcaller", 20, 3, 3, 12, 0, "mage"],
  ["Ranger", 23, 4, 3, 9, 1, "archer"], ["Ash Hound", 24, 5, 1, 11, 1, "wolf"],
  ["Mortar Crew", 22, 2, 4, 14, 1, "cannon"], ["Ember Titan", 52, 2, 1, 15, 5, "golem"],
];
export const HOUSES = ["Ember", "Frost", "Thorn", "Sun", "Mire", "Ash", "Storm", "Gloam"];
const HOUSE_MOD = [[2,0,1,0],[4,0,0,1],[0,1,0,1],[2,0,0,2],[3,0,0,1],[0,0,3,0],[0,1,2,0],[2,0,2,0]]; // hp,move,atk,def

// 96 unit forms = 12 classes x 8 houses, each with real stat deltas.
export const FORMS = [];
CLASSES.forEach(([name, hp, move, range, atk, def, art], ci) => {
  HOUSES.forEach((house, hi) => {
    const m = HOUSE_MOD[hi];
    FORMS.push({ name: `${house} ${name}`, cls: ci, art, hp: hp + m[0], move: move + m[1],
                 range, atk: atk + m[2], def: def + m[3], house });
  });
});

// 48 abilities = 4 per class; each is implemented in main.js by `kind`.
const ABILITY_KINDS = ["strike", "burn", "heal", "push", "splash", "shield", "dash", "snare"];
const ABILITY_NAMES = [
  ["Oath Strike", "Shield Wall", "Banner Rally", "Last Stand"],
  ["Long Shot", "Fire Arrows", "Pinning Shot", "Volley"],
  ["Ember Bolt", "Ignite", "Flame Ward", "Meteor"],
  ["Savage Bite", "Pack Dash", "Howl", "Hamstring"],
  ["Bombardment", "Incendiary Shell", "Shrapnel", "Brace"],
  ["Slam", "Stone Skin", "Quake", "Hurl Rock"],
  ["Charge", "Lance Thrust", "Guard Stance", "Breakthrough"],
  ["Chain Lightning", "Tailwind", "Storm Ward", "Tempest"],
  ["Aimed Shot", "Snare Trap", "Swift Step", "Rain of Arrows"],
  ["Ember Fang", "Cinder Dash", "Ash Howl", "Scorch"],
  ["Mortar Arc", "Napalm", "Cluster Shell", "Dig In"],
  ["Magma Fist", "Obsidian Hide", "Eruption", "Throw Boulder"],
];
export const ABILITIES = [];
ABILITY_NAMES.forEach((names, ci) => names.forEach((name, ai) => {
  ABILITIES.push({ name, cls: ci, kind: ABILITY_KINDS[(ci + ai * 3) % 8],
                   power: 6 + ai * 3, cooldown: 1 + ai, unlock: ai });
}));

const RELIC_A = ["Ember", "Frost", "Thorn", "Sun", "Ash", "Storm", "Gloam", "Iron", "Bone", "Glass", "Oak", "Star"];
const RELIC_B = ["Heart", "Crown", "Boots"];
export const RELICS = []; // 36 = 12 x 3, drafted after victories
RELIC_A.forEach((a, i) => RELIC_B.forEach((b, j) => {
  RELICS.push({ name: `${a} ${b}`, stat: ["atk", "hp", "move"][j], amount: [2, 8, 1][j], tier: 1 + (i % 3) });
}));

const BOSS_A = ["Pyraxis", "Vesskar", "Miremother", "Thornking", "Gloamwyrm", "Suncleft Roc",
                "Ashen Judge", "Frostmaw", "Cinder Saint", "Storm Herald", "Bone Cartographer", "Glass Leviathan"];
export const BOSSES = []; // 24 = 12 named bosses x 2 ascensions
BOSS_A.forEach((name, i) => [0, 1].forEach((asc) => {
  BOSSES.push({ name: asc ? `${name}, Ascendant` : name, hp: 90 + i * 14 + asc * 70,
                atk: 14 + i + asc * 5, art: i % 3 === 0 ? "dragon" : i % 3 === 1 ? "golem" : "wolf" });
}));
BOSSES[0].name = "Pyraxis, the First Ember";

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
                 t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
                 return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
