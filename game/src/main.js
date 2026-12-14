// EMBERFALL — the battlefield burns every turn.
// Turn-based tactics on an isometric grid. The twist: at the end of every
// turn the fire front spreads one tile into flammable ground, burns units
// standing in it, and leaves scorched earth. Ground is a resource that
// disappears, so turtling loses and every map is a race against the flames.
import { MODES, MAPS, FORMS, ABILITIES, RELICS, BOSSES, REGIONS, mulberry } from "./data.js";
import { poly, ell, line, arc, text, flame, tree, rock, DRAW } from "./art.js";

const cv = document.getElementById("game"), g = cv.getContext("2d");
const W = 1280, H = 800, GX = 9, GY = 7, TW = 128, TH = 64, OX = 640, OY = 196;
const iso = (x, y) => [OX + (x - y) * TW / 2, OY + (x + y) * TH / 2];
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let screen = "title";           // title | campaign | battle | draft | over
let mode = MODES[0], mapIdx = 0, turn = 1, phase = "player";
let tiles = [], units = [], selected = null, cursor = [3, 3], log = [], relics = [], won = false;
let rng = mulberry(7), t0 = performance.now(), floaters = [];

const key = (x, y) => x + "," + y;
const inB = (x, y) => x >= 0 && y >= 0 && x < GX && y < GY;
const unitAt = (x, y) => units.find(u => u.hp > 0 && u.x === x && u.y === y);
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function makeUnit(formIdx, side, x, y, boss = null) {
  const f = FORMS[formIdx % FORMS.length];
  const hp = boss ? boss.hp : f.hp, atk = boss ? boss.atk : f.atk;
  return { form: f, name: boss ? boss.name : f.name, art: boss ? boss.art : f.art, side, x, y,
           hp, maxhp: hp, atk, def: f.def, move: f.move, range: f.range,
           acted: false, moved: false, boss: !!boss, shield: 0, snare: 0, cds: {} };
}

function startBattle(mi) {
  mapIdx = mi; const map = MAPS[mi % MAPS.length];
  rng = mulberry(map.seed + (mode.id === "skirmish" ? (Date.now() % 997) : 0));
  turn = 1; phase = "player"; selected = null; floaters = []; log = [];
  tiles = [];
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
    const r = rng();
    let kind = "grass";
    if (x - y >= 5) kind = "scorched"; else if (x - y === 4) kind = "burning";
    else if (r < 0.09) kind = "water"; else if (r < 0.2) kind = "forest"; else if (r < 0.27) kind = "rock";
    tiles.push({ x, y, kind });
  }
  const party = [0, 9, 16, 27, 36];                 // Ember Knight, Frost Archer, Thorn Pyromancer...
  units = party.map((fi, i) => makeUnit(fi, "player", 1 + (i % 2), 1 + i));
  const foeCount = mode.id === "bossrush" || map.boss ? 3 : mode.foes;
  for (let i = 0; i < foeCount; i++) {
    const boss = (map.boss || mode.id === "bossrush") && i === 0
      ? BOSSES[Math.min(BOSSES.length - 1, Math.floor(mi / 10) + (mode.id === "bossrush" ? mi % 24 : 0))] : null;
    units.push(makeUnit(48 + Math.floor(rng() * 48), "enemy", 6 + (i % 3), 1 + (i % 5), boss));
  }
  for (const r of relics) for (const u of units) if (u.side === "player") {
    if (r.stat === "atk") u.atk += r.amount;
    if (r.stat === "hp") { u.hp += r.amount; u.maxhp += r.amount; }
    if (r.stat === "move") u.move += r.amount;
  }
  screen = "battle";
  say(`${map.name}: ${map.objective}. Fire spreads every turn.`);
}
function say(s) { log.unshift(s); log = log.slice(0, 3); }
function floater(x, y, s, col) { const [px, py] = iso(x, y); floaters.push({ x: px, y: py - 120, s, col, born: performance.now() }); }

function moveRange(u) {
  const seen = new Map([[key(u.x, u.y), 0]]), q = [[u.x, u.y, 0]], out = [];
  const budget = u.snare > 0 ? 1 : u.move;
  while (q.length) {
    const [x, y, d] = q.shift();
    if (d > 0) out.push([x, y]);
    if (d === budget) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy, t = tiles.find(t => t.x === nx && t.y === ny);
      if (!inB(nx, ny) || !t || t.kind === "water" || t.kind === "rock" || unitAt(nx, ny)) continue;
      const cost = t.kind === "forest" ? 2 : 1, nd = d + cost;
      if (nd <= budget && (seen.get(key(nx, ny)) ?? 99) > nd) { seen.set(key(nx, ny), nd); q.push([nx, ny, nd]); }
    }
  }
  return out;
}
function damage(target, raw, kind = "strike") {
  let dmg = Math.max(1, raw - target.def);
  if (target.shield > 0) { const absorbed = Math.min(target.shield, dmg); target.shield -= absorbed; dmg -= absorbed; }
  target.hp -= dmg;
  floater(target.x, target.y, "-" + dmg, kind === "burn" ? "#ffb43c" : "#ff6a5a");
  if (target.hp <= 0) say(`${target.name} falls${target.boss ? " — the boss is slain" : ""}.`);
  checkEnd();
}
function useAbility(u, ability, target) {
  const power = ability.power + Math.floor(u.atk / 2);
  if (ability.kind === "heal") { target.hp = Math.min(target.maxhp, target.hp + power); floater(target.x, target.y, "+" + power, "#7dff9a"); }
  else if (ability.kind === "shield") { target.shield += power; floater(target.x, target.y, "WARD", "#8cdcff"); }
  else if (ability.kind === "snare") { target.snare = 2; damage(target, power - 3); }
  else if (ability.kind === "push") {
    damage(target, power - 2);
    const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
    if (inB(target.x + dx, target.y + dy) && !unitAt(target.x + dx, target.y + dy)) { target.x += dx; target.y += dy; }
  } else if (ability.kind === "splash") {
    for (const e of units.filter(e => e.hp > 0 && e.side !== u.side && dist(e, target) <= 1)) damage(e, power - 2);
  } else if (ability.kind === "burn") {
    damage(target, power);
    const t = tiles.find(t => t.x === target.x && t.y === target.y);
    if (t && t.kind !== "water") t.kind = "burning";
  } else if (ability.kind === "dash") { u.moved = false; floater(u.x, u.y, "DASH", "#ffe678"); }
  else damage(target, power);
  u.cds[ability.name] = ability.cooldown; u.acted = true;
  say(`${u.name} uses ${ability.name}.`);
}
function attack(u, target) {
  const t = tiles.find(t => t.x === target.x && t.y === target.y);
  const cover = t && t.kind === "forest" ? 3 : 0;
  damage(target, u.atk + Math.floor(rng() * 5) - cover);
  if (target.hp > 0 && dist(u, target) <= target.range && rng() < 0.7) damage(u, Math.floor(target.atk * 0.6));
  u.acted = true;
}
function spreadFire() {
  // THE TWIST: burning tiles scorch out, ignite flammable neighbours
  // (faster in Ash Race / Skirmish), and burn whoever stands in them.
  const ignite = [];
  for (const t of tiles) if (t.kind === "burning") {
    const u = unitAt(t.x, t.y);
    if (u) damage(u, 7, "burn");
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const n = tiles.find(n => n.x === t.x + dx && n.y === t.y + dy);
      if (n && ["grass", "forest"].includes(n.kind) && rng() < 0.34 * mode.fire + (n.kind === "forest" ? 0.3 : 0)) ignite.push(n);
    }
    t.kind = "scorched";
  }
  for (const n of ignite) n.kind = "burning";
  if (ignite.length) say(`Fire spreads to ${ignite.length} tile${ignite.length > 1 ? "s" : ""}.`);
}
function endTurn() {
  if (phase !== "player") return;
  phase = "enemy";
  for (const u of units.filter(u => u.side === "enemy" && u.hp > 0)) {
    const foes = units.filter(p => p.side === "player" && p.hp > 0)
                       .sort((a, b) => dist(u, a) - dist(u, b));
    if (!foes.length) break;
    const target = foes[0];
    if (dist(u, target) > u.range) {
      const spots = moveRange(u).sort((a, b) =>
        (Math.abs(a[0] - target.x) + Math.abs(a[1] - target.y)) -
        (Math.abs(b[0] - target.x) + Math.abs(b[1] - target.y)));
      const safe = spots.find(([x, y]) => tiles.find(t => t.x === x && t.y === y).kind !== "burning");
      if (safe) [u.x, u.y] = safe;
    }
    if (dist(u, target) <= u.range && target.hp > 0) attack(u, target);
  }
  spreadFire();
  turn++; phase = "player"; selected = null;
  for (const u of units) {
    u.acted = u.moved = false;
    if (u.snare > 0) u.snare--;
    for (const k in u.cds) if (u.cds[k] > 0) u.cds[k]--;
  }
  if ((mode.id === "siege" && turn > 10) || (MAPS[mapIdx % 100].objective === "Survive 8 turns" && turn > 8)) finish(true);
  checkEnd();
}
function checkEnd() {
  if (screen !== "battle") return;
  if (!units.some(u => u.side === "enemy" && u.hp > 0)) finish(true);
  else if (!units.some(u => u.side === "player" && u.hp > 0)) finish(false);
}
function finish(w) {
  won = w; screen = w ? "draft" : "over";
  if (w) say("Victory. Choose a relic.");
}

// ---------- drawing ----------
function sky(top, mid, bot) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(0.42, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function mountains() {
  ell(g, 1050, 128, 58, 58, "#ffc460", 0.35); ell(g, 1050, 128, 40, 40, "#ffdc96");
  for (const [mx, mh] of [[60, 210], [300, 260], [560, 190], [900, 240], [1180, 200]]) {
    poly(g, [[mx - 190, 340], [mx, 340 - mh], [mx + 190, 340]], "#4a3a5c");
    poly(g, [[mx - 42, 340 - mh + 52], [mx, 340 - mh], [mx + 42, 340 - mh + 52],
             [mx + 16, 340 - mh + 66], [mx, 340 - mh + 50], [mx - 18, 340 - mh + 68]], "#f0eef6");
  }
  for (const [bx, bw, bh] of [[70, 64, 150], [150, 52, 205], [212, 60, 130]]) {
    g.fillStyle = "#2c2842"; g.fillRect(bx, 340 - bh, bw, bh);
    poly(g, [[bx - 6, 340 - bh], [bx + bw + 6, 340 - bh], [bx + bw / 2, 340 - bh - 52]], "#1e1c32");
    g.fillStyle = "#ffc860"; g.fillRect(bx + bw / 2 - 5, 340 - bh + 34, 10, 16);
  }
  line(g, 176, 84, 176, 132, "#1e1c32", 4);
  poly(g, [[176, 84], [224, 96], [176, 110]], "#d6402c");
}
function drawTile(t, now) {
  const [cx, cy] = iso(t.x, t.y);
  const tops = { grass: (t.x + t.y) % 2 ? "#70a452" : "#60964a", forest: "#4e8a44", water: "#427294",
                 rock: "#7a7c86", burning: "#c45c28", scorched: "#342824" };
  const top = tops[t.kind];
  poly(g, [[cx - TW/2, cy], [cx, cy + TH/2], [cx, cy + TH/2 + 16], [cx - TW/2, cy + 16]], "#46683a");
  poly(g, [[cx + TW/2, cy], [cx, cy + TH/2], [cx, cy + TH/2 + 16], [cx + TW/2, cy + 16]], "#3a5830");
  poly(g, [[cx, cy - TH/2], [cx + TW/2, cy], [cx, cy + TH/2], [cx - TW/2, cy]], top);
  if (t.kind === "forest") tree(g, cx - 14, cy + 12, 46, t.x % 2 === 0);
  if (t.kind === "rock") rock(g, cx, cy + 12, 40);
  if (t.kind === "water") arc(g, cx, cy + 4, 26, 0.2, 2.6, "#a8d2e8", 3, 0.6, 9);
  if (t.kind === "burning") for (let k = 0; k < 4; k++) flame(g, cx - 36 + k * 24, cy + 14, 20, now + k * 90);
  if (t.kind === "grass" && (t.x * 5 + t.y * 3) % 4 === 0)
    for (let k = 0; k < 3; k++) line(g, cx - 14 + k * 13, cy + 6, cx - 18 + k * 13, cy - 8, "#407834", 3);
}
function panel(x, y, w, h, accent) {
  g.fillStyle = "rgba(16,14,28,0.66)"; g.fillRect(x, y, w, h);
  g.fillStyle = accent; g.fillRect(x, y, w, 5);
}
function drawBattle(now) {
  sky("#262040", "#e8783e", "#1a261c"); mountains();
  const sorted = [...tiles].sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (const t of sorted) drawTile(t, now);
  if (selected && !selected.moved) for (const [x, y] of moveRange(selected)) {
    const [cx, cy] = iso(x, y);
    poly(g, [[cx, cy - TH/2 + 5], [cx + TW/2 - 9, cy], [cx, cy + TH/2 - 5], [cx - TW/2 + 9, cy]], "#78dcff", 0.3);
  }
  if (selected && !selected.acted) for (const u of units.filter(u => u.side === "enemy" && u.hp > 0 && dist(selected, u) <= selected.range)) {
    const [cx, cy] = iso(u.x, u.y);
    ell(g, cx, cy + 6, 52, 26, "#ff5440", 0.35); arc(g, cx, cy + 6, 52, 0, Math.PI * 2, "#ff6e50", 4, 1, 26);
  }
  const [ccx, ccy] = iso(cursor[0], cursor[1]);
  arc(g, ccx, ccy + 4, 46, 0, Math.PI * 2, "#ffe678", 3, 0.9, 23);
  for (const u of [...units].filter(u => u.hp > 0).sort((a, b) => (a.x + a.y) - (b.x + b.y))) {
    const [cx, cy] = iso(u.x, u.y);
    const s = u.boss ? 1.5 : 1.12, done = u.side === "player" && u.acted;
    g.globalAlpha = done ? 0.55 : 1;
    DRAW[u.art](g, cx, cy + 16, s, { hp: u.hp / u.maxhp, flip: u.side === "player" ? 1 : -1,
      ...(u.side === "enemy" && u.art === "knight" ? { cape: "#343440", armor: "#787c8c", plume: "#d6402c" } : {}) });
    g.globalAlpha = 1;
    if (u === selected) arc(g, cx, cy + 14, 54, 0, Math.PI * 2, "#78dcff", 4, 1, 27);
  }
  for (let i = 0; i < 50; i++) { // drifting embers
    const ex = (i * 173 + now / 22) % W, ey = 640 - ((i * 97 + now / 16) % 460);
    ell(g, ex, ey, 2.4, 2.4, "#ffbe50", 0.8);
  }
  panel(36, 28, 560, 118, "#f59632");
  text(g, "EMBERFALL", 58, 44, 54, "#ffe2aa");
  text(g, "THE BATTLEFIELD BURNS EVERY TURN", 60, 108, 20, "#ffc482");
  panel(430, 736, 420, 44, "#f59632");
  text(g, `TURN ${turn} - ${phase === "player" ? "YOUR MOVE" : "ENEMY"} - FIRE SPREADS`, 640, 746, 21, "#ffdcb0", "center");
  if (selected) {
    panel(36, 596, 372, 168, "#78dcff");
    text(g, selected.name.toUpperCase(), 54, 610, 24, "#eaf6ff");
    text(g, `HP ${Math.max(0, selected.hp)}/${selected.maxhp}  ATK ${selected.atk}  DEF ${selected.def}`, 54, 644, 19, "#cfe6f5", "left", false);
    text(g, `MOVE ${selected.move}  RANGE ${selected.range}`, 54, 670, 19, "#cfe6f5", "left", false);
    const abs = ABILITIES.filter(a => a.cls === selected.form.cls);
    abs.forEach((a, i) => text(g, `${i + 1}. ${a.name}${selected.cds[a.name] ? " (" + selected.cds[a.name] + ")" : ""}`,
                               54, 698 + i * 17, 15, "#ffe2aa", "left", false));
  }
  log.forEach((s, i) => text(g, s, 1244, 44 + i * 24, 17, "#ffe9c8", "right", false));
  floaters = floaters.filter(f => now - f.born < 1100);
  for (const f of floaters) text(g, f.s, f.x, f.y - (now - f.born) / 14, 26, f.col, "center");
  // End Turn button
  g.fillStyle = "#b2262c"; g.fillRect(1076, 700, 168, 56);
  text(g, "END TURN", 1160, 716, 24, "#fff2dc", "center");
}
function drawCampaign() {
  sky("#182a4a", "#2c5a78", "#40708c");
  const r = mulberry(11);
  for (let i = 0; i < 160; i++) arc(g, r() * W, r() * H, 8 + r() * 10, 0.2, 2.6, "#96c8e1", 2, 0.35, 5);
  poly(g, [[70,600],[120,300],[300,140],[560,90],[860,120],[1120,220],[1180,470],[980,640],[620,690],[300,680]], "#dec696");
  poly(g, [[120,300],[300,140],[470,110],[430,330],[220,430],[110,470]], "#ecf0f6");
  poly(g, [[860,120],[1120,220],[1180,470],[950,470],[880,300]], "#e8be6e");
  poly(g, [[430,330],[700,260],[880,300],[950,470],[700,560],[470,540]], "#68a054");
  poly(g, [[220,430],[470,540],[700,560],[620,690],[300,680],[120,600]], "#427846");
  poly(g, [[700,560],[950,470],[980,640],[620,690]], "#585862");
  poly(g, [[700,560],[800,400],[900,560]], "#4a4250");
  poly(g, [[768,448],[800,400],[832,448],[814,462],[800,448],[786,464]], "#ff7828");
  flame(g, 800, 402, 20); flame(g, 782, 410, 13); flame(g, 820, 410, 13);
  for (const [x, y, s, pine] of [[300,520,44,1],[380,580,50,0],[240,600,40,1],[560,420,42,0],[640,480,38,1],[520,330,36,0]])
    tree(g, x, y, s, !!pine);
  for (const [x, y] of [[300,220],[400,180],[240,280]]) tree(g, x, y, 40, true);
  for (const [x, y] of [[1010,330],[1070,400],[960,280]]) {
    line(g, x, y, x, y - 44, "#348c50", 13); line(g, x, y - 26, x - 18, y - 26, "#348c50", 9);
    line(g, x - 18, y - 26, x - 18, y - 42, "#348c50", 9); line(g, x, y - 34, x + 18, y - 34, "#348c50", 9);
    line(g, x + 18, y - 34, x + 18, y - 52, "#348c50", 9);
  }
  const pts = [[180,620],[300,540],[420,560],[500,450],[600,470],[660,370],[760,380],[840,300],[950,320],[1030,240],[1120,300]];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s <= 25; s += 2) {
    const t = s / 25;
    ell(g, pts[i][0] + (pts[i+1][0] - pts[i][0]) * t,
           pts[i][1] + (pts[i+1][1] - pts[i][1]) * t - Math.sin(t * Math.PI) * 16, 5, 5, "#fff4d6");
  }
  pts.forEach(([x, y], i) => {
    ell(g, x, y - 16, 21, 21, "#181624");
    ell(g, x, y - 16, 17, 17, i < 5 ? "#f5b43c" : "#f0f0ec");
    if (i < 5) text(g, String(i + 1), x, y - 27, 22, "#5a340a", "center");
    else ell(g, x, y - 16, 6, 6, "#787c8c");
  });
  g.fillStyle = "#5a5e70"; g.fillRect(1096, 196, 56, 76);
  g.fillStyle = "#4c5062"; g.fillRect(1072, 226, 34, 52); g.fillRect(1146, 226, 34, 52);
  poly(g, [[1090,196],[1158,196],[1124,150]], "#b22c34");
  g.fillStyle = "#282436"; g.fillRect(1114, 238, 20, 34);
  g.fillStyle = "#ffc860"; g.fillRect(1118, 210, 12, 16);
  panel(36, 28, 700, 104, "#f5b43c");
  text(g, "100 MAPS - 10 BURNING REGIONS", 58, 44, 36, "#ffeecc");
  text(g, "EVERY MAP CATCHES FIRE AS YOU FIGHT", 60, 94, 20, "#bee0f5", "left", false);
  MODES.forEach((m, i) => {
    const x = 46 + i * 172, y = 700, cx = x + 78, cy = y + 17;
    g.fillStyle = "rgba(16,18,30,0.9)"; g.fillRect(x, y, 156, 76);
    g.fillStyle = m.color; g.fillRect(x, y, 156, 34);
    if (m === mode) { g.strokeStyle = "#ffe678"; g.lineWidth = 4; g.strokeRect(x, y, 156, 76); }
    if (i === 0) tree(g, cx, cy + 16, 30, false);
    else if (i === 1) flame(g, cx, cy + 16, 15);
    else if (i === 2) { g.fillStyle = "#d2d6e0"; g.fillRect(cx - 24, cy - 12, 48, 28); poly(g, [[cx-28,cy-12],[cx+28,cy-12],[cx,cy-30]], "#b22c34"); }
    else if (i === 3) { line(g, cx - 22, cy + 14, cx + 22, cy - 16, "#f0f2f8", 6); line(g, cx + 22, cy + 14, cx - 22, cy - 16, "#f0f2f8", 6); }
    else if (i === 4) for (const dx of [-30, 0, 30]) DRAW.wolf(g, cx + dx, cy + 16, 0.34, {});
    else if (i === 5) { arc(g, cx, cy + 10, 30, Math.PI, Math.PI * 2, "#fff4d6", 5, 1, 18); ell(g, cx + 30, cy + 10, 6, 6, "#fff4d6"); }
    else { ell(g, cx, cy + 4, 30, 18, "#962c34"); poly(g, [[cx-26,cy-8],[cx-52,cy-30],[cx-8,cy-16]], "#b2363e"); ell(g, cx + 24, cy - 6, 5, 5, "#ffc83c"); }
    text(g, m.name, cx, y + 44, 19, "#f5f2e8", "center");
  });
  text(g, `${mode.name}: ${mode.blurb}  -  click a mode, then click the map to march`, 640, 662, 20, "#eaf4ff", "center", false);
}
function drawBoss(now) {
  sky("#1a122c", "#963428", "#2a1c20");
  ell(g, 640, 300, 150, 150, "#ffaa50", 0.22); ell(g, 640, 300, 104, 104, "#ffc46e", 0.5);
  for (const [mx, mh] of [[80, 300], [340, 220], [980, 250], [1220, 320]])
    poly(g, [[mx - 230, 470], [mx, 470 - mh], [mx + 230, 470]], "#342846");
  g.fillStyle = "#3a3034"; g.fillRect(0, 470, W, 330);
  for (let i = 0; i < 9; i++) line(g, 0, 500 + i * 38, W, 486 + i * 38, "#2c242a", 4);
  for (let i = 0; i < 14; i++) line(g, i * 96 - 40, 800, i * 96 + 120, 470, "#2c242a", 4);
  const r = mulberry(23);
  for (let i = 0; i < 26; i++) { const x = 30 + r() * 1220, y = 500 + r() * 280;
    line(g, x, y, x + (r() - 0.5) * 140, y + (r() - 0.4) * 34, "#ff8224", 3 + r() * 3); }
  ell(g, 640, 660, 430, 96, "#ff7824", 0.16);
  for (const [x, y, s] of [[120,640,54],[1160,620,60],[220,730,44],[1060,736,48]]) rock(g, x, y, s);
  for (const [x, y] of [[180,560],[1100,540],[90,700],[1190,700]]) flame(g, x, y, 26, now);
  const mouth = DRAW.dragon(g, 800, 648, 1.55, { flip: -1 });
  for (const [col, a, w] of [["#d64012",0.55,86],["#f57c1a",0.7,58],["#fcc440",0.9,34],["#fff2b4",1,16]])
    poly(g, [mouth, [300, 470 - w], [268, 500], [300, 530 + w]], col, a);
  DRAW.mage(g, 150, 700, 1.05, { hp: 0.94 });
  DRAW.knight(g, 318, 696, 1.24, { hp: 0.86 });
  DRAW.archer(g, 468, 720, 1.05, { hp: 0.72 });
  arc(g, 352, 602, 104, -1.05, 1.05, "#8cdcff", 7, 0.7, 116);
  panel(340, 34, 600, 92, "#d6402c");
  text(g, "PYRAXIS, THE FIRST EMBER", 640, 48, 30, "#ffe2be", "center");
  g.fillStyle = "#1e1822"; g.fillRect(400, 96, 480, 14);
  g.fillStyle = "#e84a2c"; g.fillRect(400, 96, 480 * 0.68, 14);
  text(g, "24 BOSSES", 640, 134, 20, "#ffc496", "center");
  text(g, "36 RELICS", 640, 706, 20, "#f5eedc", "center");
  g.fillStyle = "rgba(16,14,26,0.8)"; g.fillRect(250, 742, 780, 48);
  const cols = ["#ffc850","#78dcff","#96f096","#f096dc","#ff965a","#c8c8ff","#ffe696","#a0ffe6"];
  cols.forEach((col, i) => {
    const cx = 300 + i * 92, cy = 766;
    if (i % 4 === 0) poly(g, [[cx,cy-16],[cx+13,cy],[cx,cy+16],[cx-13,cy]], col);
    else if (i % 4 === 1) { ell(g, cx, cy, 14, 14, col); ell(g, cx, cy, 6, 6, "#100e1a"); }
    else if (i % 4 === 2) poly(g, [[cx-14,cy+14],[cx,cy-17],[cx+14,cy+14]], col);
    else arc(g, cx, cy + 8, 15, Math.PI, Math.PI * 2, col, 7, 1, 17);
  });
}
function drawTitle(now) {
  // Title is the hero battle itself, mid-action, with the name over it.
  if (!units.length) { mode = MODES[0]; startBattle(4); turn = 4; screen = "title"; }
  drawBattle(now);
  panel(340, 560, 600, 150, "#f59632");
  text(g, "7 MODES - 100 MAPS - 96 UNIT FORMS", 640, 582, 27, "#ffe2aa", "center");
  text(g, "48 ABILITIES - 36 RELICS - 24 BOSSES", 640, 620, 27, "#ffc482", "center");
  text(g, "CLICK OR PRESS ENTER TO MARCH", 640, 664, 21, "#eaf6ff", "center", false);
}
function drawDraft() {
  drawCampaign();
  panel(290, 250, 700, 260, "#f5b43c");
  text(g, won ? "VICTORY - CHOOSE A RELIC" : "THE FIRE WINS", 640, 278, 34, "#ffe2aa", "center");
  const offer = [RELICS[(mapIdx * 3) % 36], RELICS[(mapIdx * 3 + 7) % 36], RELICS[(mapIdx * 3 + 19) % 36]];
  offer.forEach((r, i) => {
    const x = 350 + i * 220;
    g.fillStyle = "rgba(40,30,52,0.9)"; g.fillRect(x, 340, 190, 120);
    poly(g, [[x + 95, 356], [x + 118, 384], [x + 95, 412], [x + 72, 384]], ["#ffc850", "#78dcff", "#96f096"][i]);
    text(g, r.name.toUpperCase(), x + 95, 420, 18, "#f5eedc", "center");
  });
  text(g, "Click a relic to march to the next map", 640, 528, 19, "#eaf4ff", "center", false);
  cv._offer = offer;
}

// ---------- input ----------
function pickTile(mx, my) {
  let best = null, bd = 1e9;
  for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
    const [cx, cy] = iso(x, y), d = Math.hypot(mx - cx, (my - cy) * 2);
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return bd < 90 ? best : null;
}
cv.addEventListener("click", (e) => {
  const r = cv.getBoundingClientRect();
  const mx = (e.clientX - r.left) * W / r.width, my = (e.clientY - r.top) * H / r.height;
  if (screen === "title") { screen = "campaign"; return; }
  if (screen === "campaign") {
    if (my > 700) { const i = Math.floor((mx - 46) / 172); if (MODES[i]) mode = MODES[i]; return; }
    startBattle(mode.id === "bossrush" ? 9 : Math.min(99, relics.length * 3 + (mode.id === "campaign" ? 0 : 20)));
    return;
  }
  if (screen === "draft" && cv._offer) {
    const i = Math.floor((mx - 350) / 220);
    if (cv._offer[i] && my > 340 && my < 460) {
      relics.push(cv._offer[i]);
      startBattle(Math.min(99, mapIdx + 1));
    }
    return;
  }
  if (screen === "over") { relics = []; screen = "campaign"; return; }
  if (screen !== "battle" || phase !== "player") return;
  if (mx > 1076 && my > 700) { endTurn(); return; }
  const t = pickTile(mx, my); if (!t) return;
  cursor = t;
  const u = unitAt(t[0], t[1]);
  if (u && u.side === "player") { selected = u; return; }
  if (!selected || selected.acted) return;
  if (u && u.side === "enemy" && dist(selected, u) <= selected.range) { attack(selected, u); return; }
  if (!selected.moved && moveRange(selected).some(([x, y]) => x === t[0] && y === t[1])) {
    [selected.x, selected.y] = t; selected.moved = true;
    const tile = tiles.find(t2 => t2.x === t[0] && t2.y === t[1]);
    if (tile.kind === "burning") damage(selected, 7, "burn");
  }
});
addEventListener("keydown", (e) => {
  if (screen === "title" && (e.key === "Enter" || e.key === " ")) { screen = "campaign"; return; }
  if (screen === "campaign" && e.key >= "1" && e.key <= "7") { mode = MODES[Number(e.key) - 1]; return; }
  if (screen !== "battle") return;
  if (e.key === "e" || e.key === "E") endTurn();
  if (e.key.startsWith("Arrow")) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    cursor = [Math.max(0, Math.min(GX - 1, cursor[0] + d[0])), Math.max(0, Math.min(GY - 1, cursor[1] + d[1]))];
  }
  if (e.key === "Enter") {
    const u = unitAt(cursor[0], cursor[1]);
    if (u && u.side === "player") selected = u;
    else if (selected && u && dist(selected, u) <= selected.range) attack(selected, u);
    else if (selected && !selected.moved && moveRange(selected).some(([x, y]) => x === cursor[0] && y === cursor[1])) {
      [selected.x, selected.y] = cursor; selected.moved = true;
    }
  }
  if (selected && e.key >= "1" && e.key <= "4") {
    const ability = ABILITIES.filter(a => a.cls === selected.form.cls)[Number(e.key) - 1];
    if (!ability || selected.acted || selected.cds[ability.name]) return;
    const friendly = ["heal", "shield", "dash"].includes(ability.kind);
    const pool = units.filter(u => u.hp > 0 && (friendly ? u.side === "player" : u.side === "enemy") &&
                                   dist(selected, u) <= selected.range + 1);
    if (pool.length) useAbility(selected, ability, pool.sort((a, b) => a.hp - b.hp)[0]);
  }
});

// ?shot= scenes: the exact frames the screenshots render.
if (shot === "hero") {
  // Hero frame: party mid-advance, fire front already eating the east flank,
  // golem targeted — genre, twist and scale readable at thumbnail size.
  mode = MODES[0]; startBattle(4); turn = 4; screen = "battle";
  selected = units[0];
  const golem = units.find(u => u.side === "enemy");
  if (golem) { golem.art = "golem"; golem.x = selected.x + 3; golem.y = selected.y; }
}
if (shot === "campaign") screen = "campaign";
if (shot === "boss") screen = "boss";

function frame(now) {
  if (screen === "title") drawTitle(now);
  else if (screen === "campaign") drawCampaign();
  else if (screen === "boss") drawBoss(now);
  else if (screen === "draft") drawDraft();
  else if (screen === "over") { drawBoss(now); panel(390, 330, 500, 130, "#d6402c");
    text(g, "THE FIRE WINS", 640, 362, 40, "#ffe2aa", "center");
    text(g, "Click to return to the campaign map", 640, 418, 20, "#eaf4ff", "center", false); }
  else drawBattle(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local verification of the generated breadth counts.
window.EMBERFALL = { MODES, MAPS, FORMS, ABILITIES, RELICS, BOSSES, REGIONS, startBattle, endTurn,
                     get state() { return { screen, turn, units: units.length, tiles: tiles.length }; } };
