// 尖顶六边形（pointy-top）的轴坐标工具。
// 轴坐标 q/r：x = √3·s·(q + r/2)，y = 1.5·s·r。

export const SQRT3 = Math.sqrt(3);
export const DIRS = [
  [1, 0],   // 0 东
  [1, -1],  // 1 东北
  [0, -1],  // 2 西北
  [-1, 0],  // 3 西
  [-1, 1],  // 4 西南
  [0, 1],   // 5 东南
];
export const DIR_NAMES = ['东', '东北', '西北', '西', '西南', '东南'];

// 对每个邻居方向，共享边在两角点序列 [顶, 右上, 右下, 底, 左下, 左上] 中的起始下标。
export const EDGE_FOR_DIR = [1, 0, 5, 4, 3, 2];

export const key = (q, r) => `${q},${r}`;
export const parseKey = (k) => {
  const i = k.indexOf(',');
  return { q: Number(k.slice(0, i)), r: Number(k.slice(i + 1)) };
};

export function offsetToAxial(col, row) {
  return { q: col - Math.floor(row / 2), r: row };
}

export function neighborKeys(q, r) {
  const out = [];
  for (const [dq, dr] of DIRS) out.push(key(q + dq, r + dr));
  return out;
}

export function neighborCoord(q, r, dir) {
  const [dq, dr] = DIRS[dir];
  return { q: q + dq, r: r + dr };
}

export function hexDistanceCoord(aq, ar, bq, br) {
  const dq = aq - bq;
  const dr = ar - br;
  const ds = (-aq - ar) - (-bq - br);
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(ds)) / 2;
}

export function hexDistance(a, b) {
  return hexDistanceCoord(a.q, a.r, b.q, b.r);
}

export function hexToPixel(q, r, size) {
  return {
    x: SQRT3 * size * (q + r / 2),
    y: 1.5 * size * r,
  };
}

export function pixelToHex(x, y, size) {
  const qf = (SQRT3 / 3 * x - y / 3) / size;
  const rf = (2 / 3 * y) / size;
  const sf = -qf - rf;
  let rq = Math.round(qf);
  let rr = Math.round(rf);
  const rs = Math.round(sf);
  const dq = Math.abs(rq - qf);
  const dr = Math.abs(rr - rf);
  const ds = Math.abs(rs - sf);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return { q: rq, r: rr };
}

// 顺序：顶、右上、右下、底、左下、左上。
export function hexCorners(cx, cy, size) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const ang = (-90 + i * 60) * Math.PI / 180;
    pts.push([cx + Math.cos(ang) * size, cy + Math.sin(ang) * size]);
  }
  return pts;
}

export function hexPath(ctx, cx, cy, size) {
  const pts = hexCorners(cx, cy, size);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 6; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  return pts;
}

// 以指定地块为中心、按环排序的坐标（不含中心）。
export function hexSpiral(centerQ, centerR, radius) {
  const out = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      const s = -q - r;
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) !== radius) continue;
      out.push({ q: centerQ + q, r: centerR + r });
    }
  }
  return out;
}

export function hexesInRange(centerQ, centerR, radius) {
  const out = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      out.push({ q: centerQ + q, r: centerR + r });
    }
  }
  return out;
}

export function canonicalEdge(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function edgeBetween(keyA, keyB) {
  return canonicalEdge(keyA, keyB);
}
