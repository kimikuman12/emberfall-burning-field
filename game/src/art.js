// EMBERFALL canvas art: large characterful units drawn from shapes, never
// letter tokens. The same drawings appear in battle, on the campaign map,
// in the boss arena, and in the ?shot= scenes the screenshots render.

export function poly(g, pts, col, a = 1) {
  g.globalAlpha = a; g.fillStyle = col; g.beginPath();
  pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.closePath(); g.fill(); g.globalAlpha = 1;
}
export function ell(g, x, y, rx, ry, col, a = 1) {
  g.globalAlpha = a; g.fillStyle = col; g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
}
export function line(g, x1, y1, x2, y2, col, w, a = 1) {
  g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.globalAlpha = 1;
}
export function arc(g, x, y, r, a0, a1, col, w, a = 1, ry = null) {
  g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath();
  g.ellipse(x, y, r, ry ?? r, 0, a0, a1); g.stroke(); g.globalAlpha = 1;
}
export function text(g, s, x, y, size, col, align = "left", bold = true) {
  g.font = `${bold ? "800" : "600"} ${size}px Georgia, 'Times New Roman', serif`;
  g.textAlign = align; g.textBaseline = "top";
  g.fillStyle = "rgba(12,8,6,0.65)"; g.fillText(s, x + 2, y + 2);
  g.fillStyle = col; g.fillText(s, x, y);
}
export function flame(g, x, y, s, t = 0) {
  const lean = Math.sin(t / 180 + x) * 4;
  for (const [col, k] of [["#d64012", 1], ["#f57c1a", 0.72], ["#fcc440", 0.45], ["#fff0aa", 0.22]]) {
    const w = s * k, h = s * 2.1 * k;
    poly(g, [[x - w, y], [x - w * 0.55, y - h * 0.55], [x + lean + s * 0.25, y - h],
             [x + w * 0.6, y - h * 0.5], [x + w, y]], col, 0.95);
  }
}
export function tree(g, x, y, s, pine = true) {
  g.fillStyle = "#5c3c24"; g.fillRect(x - 3 * s / 40, y - 26 * s / 40, 6 * s / 40, 28 * s / 40);
  if (pine) for (let i = 0; i < 3; i++) {
    const ww = [34, 27, 19][i] * s / 40, yy = y - (18 + i * 19) * s / 40;
    poly(g, [[x - ww, yy], [x + ww, yy], [x, yy - 34 * s / 40]], i % 2 ? "#18402a" : "#265c34");
  } else {
    ell(g, x - 16 * s / 40, y - 34 * s / 40, 20 * s / 40, 20 * s / 40, "#2c6e3a");
    ell(g, x + 16 * s / 40, y - 36 * s / 40, 22 * s / 40, 22 * s / 40, "#2c6e3a");
    ell(g, x, y - 52 * s / 40, 26 * s / 40, 26 * s / 40, "#38824a");
    ell(g, x - 8 * s / 40, y - 58 * s / 40, 12 * s / 40, 12 * s / 40, "#56a04e");
  }
}
export function rock(g, x, y, s) {
  poly(g, [[x - 30 * s / 40, y], [x - 18 * s / 40, y - 24 * s / 40], [x + 4 * s / 40, y - 34 * s / 40],
           [x + 28 * s / 40, y - 14 * s / 40], [x + 32 * s / 40, y]], "#6e707a");
  poly(g, [[x - 18 * s / 40, y - 24 * s / 40], [x + 4 * s / 40, y - 34 * s / 40],
           [x + 10 * s / 40, y - 8 * s / 40], [x - 8 * s / 40, y]], "#8c8e98");
}
function shadowHp(g, x, y, s, rx, frac, topY, col = "#5cdc6e") {
  ell(g, x, y, rx * s, rx * 0.28 * s, "#0a100a", 0.35);
  if (frac == null) return;
  g.fillStyle = "rgba(16,18,22,0.85)"; g.fillRect(x - 31 * s, topY - 2, 62 * s + 4, 9);
  g.fillStyle = col; g.fillRect(x - 31 * s + 2, topY, 62 * s * Math.max(0, frac), 5);
}

export function knight(g, x, y, s, o = {}) {
  const cape = o.cape || "#b2262c", armor = o.armor || "#c4ccd8", plume = o.plume || "#f0be3c", f = o.flip || 1;
  shadowHp(g, x, y, s, 34, o.hp, y - 140 * s);
  poly(g, [[x - 8 * s * f, y - 78 * s], [x - 46 * s * f, y - 6 * s], [x - 14 * s * f, y - 4 * s], [x + 2 * s * f, y - 60 * s]], cape);
  line(g, x - 10 * s, y - 34 * s, x - 16 * s, y - 2 * s, "#464a58", 13 * s);
  line(g, x + 12 * s, y - 34 * s, x + 20 * s, y - 2 * s, "#545866", 13 * s);
  poly(g, [[x - 22 * s, y - 82 * s], [x + 22 * s, y - 82 * s], [x + 17 * s, y - 32 * s], [x - 17 * s, y - 32 * s]], armor);
  poly(g, [[x - 22 * s, y - 82 * s], [x, y - 82 * s], [x, y - 32 * s], [x - 17 * s, y - 32 * s]], "#dee4ee");
  g.fillStyle = "#6e4822"; g.fillRect(x - 17 * s, y - 40 * s, 34 * s, 7 * s);
  ell(g, x, y - 64 * s, 8 * s, 8 * s, plume);
  ell(g, x - 24 * s, y - 78 * s, 13 * s, 13 * s, armor); ell(g, x + 24 * s, y - 78 * s, 13 * s, 13 * s, armor);
  const sx = x - 38 * s * f;
  poly(g, [[sx - 17 * s, y - 84 * s], [sx + 17 * s, y - 84 * s], [sx + 15 * s, y - 40 * s], [sx, y - 24 * s], [sx - 15 * s, y - 40 * s]], "#2e56a0");
  poly(g, [[sx - 17 * s, y - 84 * s], [sx + 17 * s, y - 84 * s], [sx + 16 * s, y - 72 * s], [sx - 16 * s, y - 72 * s]], "#f0be3c");
  poly(g, [[sx, y - 70 * s], [sx + 8 * s, y - 52 * s], [sx, y - 38 * s], [sx - 8 * s, y - 52 * s]], "#f5f5f0");
  const hx = x + 30 * s * f, hy = y - 66 * s;
  line(g, x + 22 * s * f, y - 76 * s, hx, hy, armor, 11 * s);
  line(g, hx, hy, hx + 34 * s * f, hy - 52 * s, "#ebf2fa", 7 * s);
  line(g, hx + 34 * s * f, hy - 52 * s, hx + 42 * s * f, hy - 64 * s, "#fafcff", 4 * s);
  ell(g, x, y - 96 * s, 17 * s, 19 * s, armor);
  g.fillStyle = "#343844"; g.fillRect(x - 15 * s, y - 100 * s, 30 * s, 8 * s);
  for (let i = 0; i < 5; i++) line(g, x - 4 * s, y - 112 * s, x - (26 - i * 5) * s * f, y - (124 - i * 4) * s, plume, 7 * s);
}
export function archer(g, x, y, s, o = {}) {
  const f = o.flip || 1;
  shadowHp(g, x, y, s, 30, o.hp, y - 138 * s);
  poly(g, [[x - 6 * s * f, y - 80 * s], [x - 40 * s * f, y - 4 * s], [x - 10 * s * f, y - 4 * s], [x + 4 * s * f, y - 58 * s]], "#1e5030");
  line(g, x - 8 * s, y - 36 * s, x - 18 * s, y - 2 * s, "#4a3a28", 12 * s);
  line(g, x + 10 * s, y - 36 * s, x + 22 * s, y - 4 * s, "#58442e", 12 * s);
  poly(g, [[x - 19 * s, y - 84 * s], [x + 19 * s, y - 84 * s], [x + 15 * s, y - 34 * s], [x - 15 * s, y - 34 * s]], "#2c6e42");
  line(g, x - 16 * s, y - 78 * s, x + 16 * s, y - 44 * s, "#966834", 8 * s);
  ell(g, x, y - 97 * s, 15 * s, 15 * s, "#ecbe96");
  poly(g, [[x - 19 * s, y - 92 * s], [x + 19 * s, y - 92 * s], [x + 6 * s, y - 122 * s], [x - 8 * s, y - 124 * s]], "#1e5030");
  const bx = x + 40 * s * f, by = y - 78 * s;
  arc(g, bx, by, 44 * s, f > 0 ? -1.25 : Math.PI - 1.25, f > 0 ? 1.25 : Math.PI + 1.25, "#7a5028", 6 * s);
  const tx = bx + 44 * s * Math.cos(1.25) * f;
  line(g, tx, by - 44 * s * Math.sin(1.25), x + 2 * s * f, by, "#f0f0e6", 2.5 * s);
  line(g, tx, by + 44 * s * Math.sin(1.25), x + 2 * s * f, by, "#f0f0e6", 2.5 * s);
  line(g, x + 2 * s * f, by, bx + 26 * s * f, by, "#d2b478", 4 * s);
  poly(g, [[bx + 26 * s * f, by - 5 * s], [bx + 40 * s * f, by], [bx + 26 * s * f, by + 5 * s]], "#ebf2fa");
  line(g, x + 14 * s * f, y - 78 * s, bx, by, "#ecbe96", 9 * s);
}
export function mage(g, x, y, s, o = {}) {
  const f = o.flip || 1;
  shadowHp(g, x, y, s, 32, o.hp, y - 172 * s);
  poly(g, [[x - 26 * s, y - 4 * s], [x - 14 * s, y - 86 * s], [x + 14 * s, y - 86 * s], [x + 28 * s, y - 4 * s]], "#603496");
  poly(g, [[x - 26 * s, y - 4 * s], [x - 14 * s, y - 86 * s], [x, y - 86 * s], [x - 4 * s, y - 4 * s]], "#7e4cba");
  poly(g, [[x - 24 * s, y - 16 * s], [x + 26 * s, y - 16 * s], [x + 28 * s, y - 4 * s], [x - 26 * s, y - 4 * s]], "#f0be3c");
  ell(g, x, y - 98 * s, 15 * s, 15 * s, "#f0c6a0");
  ell(g, x, y - 88 * s, 12 * s, 16 * s, "#e8e8ee");
  poly(g, [[x - 30 * s, y - 108 * s], [x + 30 * s, y - 108 * s], [x + 8 * s, y - 118 * s], [x - 16 * s, y - 160 * s]], "#462674");
  ell(g, x - 8 * s, y - 132 * s, 4 * s, 4 * s, "#ffe678");
  const sx = x + 34 * s * f;
  line(g, sx, y - 6 * s, sx + 6 * s * f, y - 128 * s, "#6e4822", 7 * s);
  ell(g, sx + 7 * s * f, y - 138 * s, 26 * s, 26 * s, "#78c8ff", 0.3);
  ell(g, sx + 7 * s * f, y - 138 * s, 16 * s, 16 * s, "#8cdcff", 0.55);
  ell(g, sx + 7 * s * f, y - 138 * s, 10 * s, 10 * s, "#dcf8ff");
  line(g, x + 14 * s * f, y - 76 * s, sx, y - 84 * s, "#603496", 11 * s);
}
export function golem(g, x, y, s, o = {}) {
  const f = o.flip || 1;
  shadowHp(g, x, y, s, 44, o.hp, y - 150 * s, "#ffaa3c");
  line(g, x - 20 * s, y - 40 * s, x - 28 * s, y - 2 * s, "#60626c", 22 * s);
  line(g, x + 22 * s, y - 40 * s, x + 32 * s, y - 2 * s, "#6e707a", 22 * s);
  poly(g, [[x - 42 * s, y - 104 * s], [x + 42 * s, y - 104 * s], [x + 34 * s, y - 36 * s], [x - 34 * s, y - 36 * s]], "#7a7c86");
  poly(g, [[x - 42 * s, y - 104 * s], [x, y - 104 * s], [x, y - 36 * s], [x - 34 * s, y - 36 * s]], "#94969e");
  for (const [dx, dy] of [[-24, -84], [8, -70], [-6, -50], [24, -92]])
    line(g, x + dx * s, y + dy * s, x + (dx + 12) * s, y + (dy + 14) * s, "#ff8c28", 4 * s);
  line(g, x - 40 * s, y - 96 * s, x - 66 * s, y - 44 * s, "#6e707a", 24 * s);
  line(g, x + 40 * s, y - 96 * s, x + 70 * s * f, y - 128 * s, "#7a7c86", 24 * s);
  ell(g, x - 68 * s, y - 40 * s, 17 * s, 17 * s, "#60626c");
  ell(g, x + 72 * s * f, y - 132 * s, 18 * s, 18 * s, "#6e707a");
  poly(g, [[x - 20 * s, y - 104 * s], [x + 20 * s, y - 104 * s], [x + 14 * s, y - 130 * s], [x - 14 * s, y - 130 * s]], "#868894");
  ell(g, x - 8 * s, y - 118 * s, 4.5 * s, 4.5 * s, "#ffb43c");
  ell(g, x + 8 * s, y - 118 * s, 4.5 * s, 4.5 * s, "#ffb43c");
  for (const dx of [-30, 0, 30])
    poly(g, [[x + dx * s - 9 * s, y - 102 * s], [x + dx * s + 9 * s, y - 102 * s], [x + dx * s, y - 136 * s]], "#ff7828");
}
export function wolf(g, x, y, s, o = {}) {
  const f = o.flip || 1;
  shadowHp(g, x, y, s, 40, o.hp, y - 96 * s);
  for (const dx of [-26, -14, 18, 30])
    line(g, x + dx * s * f, y - 30 * s, x + (dx - 4) * s * f, y - 2 * s, "#424654", 10 * s);
  ell(g, x, y - 44 * s, 44 * s, 24 * s, "#565a68");
  ell(g, x - 6 * s * f, y - 52 * s, 34 * s, 18 * s, "#6e727e");
  const hx = x + 46 * s * f, hy = y - 62 * s;
  ell(g, hx, hy, 20 * s, 16 * s, "#565a68");
  poly(g, [[hx + 8 * s * f, hy - 6 * s], [hx + 34 * s * f, hy + 2 * s], [hx + 8 * s * f, hy + 10 * s]], "#464a58");
  ell(g, hx + 32 * s * f, hy + s, 4 * s, 4 * s, "#18181e");
  poly(g, [[hx - 14 * s * f, hy - 12 * s], [hx - 4 * s * f, hy - 30 * s], [hx + 4 * s * f, hy - 12 * s]], "#565a68");
  ell(g, hx + 8 * s * f, hy - 5 * s, 3.5 * s, 3.5 * s, "#ffbe46");
  line(g, x - 42 * s * f, y - 54 * s, x - 72 * s * f, y - 78 * s, "#565a68", 12 * s);
  poly(g, [[x - 20 * s * f, y - 64 * s], [x + 16 * s * f, y - 66 * s], [x + 2 * s * f, y - 44 * s], [x - 12 * s * f, y - 44 * s]], "#b2262c");
}
export function cannon(g, x, y, s, o = {}) {
  const f = o.flip || 1;
  shadowHp(g, x, y, s, 42, o.hp, y - 112 * s);
  for (const dx of [-22, 24]) { ell(g, x + dx * s, y - 18 * s, 19 * s, 19 * s, "#5c3c24"); ell(g, x + dx * s, y - 18 * s, 8 * s, 8 * s, "#966834"); }
  poly(g, [[x - 34 * s, y - 34 * s], [x + 34 * s, y - 34 * s], [x + 26 * s, y - 52 * s], [x - 26 * s, y - 52 * s]], "#7a5028");
  line(g, x - 6 * s * f, y - 58 * s, x + 58 * s * f, y - 84 * s, "#3a3c46", 24 * s);
  line(g, x - 6 * s * f, y - 64 * s, x + 58 * s * f, y - 90 * s, "#606470", 8 * s);
  ell(g, x + 60 * s * f, y - 85 * s, 10 * s, 13 * s, "#1e1e26");
  for (let i = 0; i < 3; i++) ell(g, x - (44 + i * 4) * s * f, y - (10 + i * 13) * s, 11 * s, 11 * s, "#2c2e36");
  ell(g, x - 46 * s * f, y - 66 * s, 13 * s, 13 * s, "#ecb28c");
  ell(g, x - 46 * s * f, y - 52 * s, 13 * s, 15 * s, "#c46028");
  poly(g, [[x - 60 * s * f, y - 74 * s], [x - 32 * s * f, y - 74 * s], [x - 46 * s * f, y - 96 * s]], "#966834");
}
export function dragon(g, x, y, s, o = {}) {
  const f = o.flip || -1, body = "#962c34";
  shadowHp(g, x, y, s, 150, o.hp, y - 330 * s, "#e84a2c");
  line(g, x - 40 * s * f, y - 70 * s, x - 150 * s * f, y - 40 * s, body, 44 * s);
  line(g, x - 150 * s * f, y - 40 * s, x - 235 * s * f, y - 78 * s, body, 28 * s);
  poly(g, [[x - 10 * s * f, y - 150 * s], [x - 150 * s * f, y - 300 * s], [x - 120 * s * f, y - 190 * s],
           [x - 70 * s * f, y - 250 * s], [x - 30 * s * f, y - 160 * s]], "#6e1e28", 0.9);
  line(g, x - 52 * s, y - 66 * s, x - 66 * s, y - 4 * s, "#7c242c", 34 * s);
  line(g, x + 58 * s, y - 66 * s, x + 78 * s, y - 4 * s, "#7c242c", 34 * s);
  ell(g, x, y - 104 * s, 104 * s, 62 * s, body);
  ell(g, x + 18 * s * f, y - 82 * s, 74 * s, 40 * s, "#ecbe8c");
  for (let i = 0; i < 5; i++)
    arc(g, x + 18 * s * f, y - 82 * s, (64 - i * 11) * s, 0.25, Math.PI - 0.25, "#c69660", 4 * s, 1, (34 - i * 5) * s);
  const wx = x - 6 * s * f, wy = y - 148 * s;
  poly(g, [[wx, wy], [wx - 190 * s * f, wy - 190 * s], [wx - 150 * s * f, wy - 70 * s],
           [wx - 104 * s * f, wy - 128 * s], [wx - 62 * s * f, wy - 44 * s], [wx - 24 * s * f, wy - 86 * s]], "#b2363e");
  line(g, wx, wy, wx - 190 * s * f, wy - 190 * s, "#6e1e28", 12 * s);
  const hx = x + 128 * s * f, hy = y - 196 * s;
  line(g, x + 66 * s * f, y - 128 * s, hx, hy + 18 * s, body, 52 * s);
  for (let i = 0; i < 4; i++) {
    const px = x + (60 + i * 20) * s * f, py = y - (150 + i * 16) * s;
    poly(g, [[px - 10 * s, py], [px + 10 * s, py], [px - 16 * s * f, py - 30 * s]], "#f5e6c8");
  }
  ell(g, hx, hy, 42 * s, 30 * s, body);
  poly(g, [[hx + 18 * s * f, hy - 14 * s], [hx + 84 * s * f, hy + 2 * s], [hx + 20 * s * f, hy + 18 * s]], "#a43038");
  poly(g, [[hx + 16 * s * f, hy + 16 * s], [hx + 76 * s * f, hy + 26 * s], [hx + 18 * s * f, hy + 30 * s]], "#7c242c");
  for (let i = 0; i < 5; i++) {
    const tx = hx + (30 + i * 11) * s * f;
    poly(g, [[tx - 4 * s, hy + 12 * s], [tx + 4 * s, hy + 12 * s], [tx, hy + 24 * s]], "#faf8ee");
  }
  for (const dx of [-16, 4]) line(g, hx + dx * s * f, hy - 24 * s, hx + (dx - 40) * s * f, hy - 58 * s, "#f5e6c8", 10 * s);
  ell(g, hx + 16 * s * f, hy - 10 * s, 7 * s, 7 * s, "#ffc83c");
  ell(g, hx + 18 * s * f, hy - 10 * s, 3 * s, 3 * s, "#14100c");
  return [hx + 84 * s * f, hy + 12 * s];
}
export const DRAW = { knight, archer, mage, golem, wolf, cannon, dragon };
