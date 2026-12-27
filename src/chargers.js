import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';
const YB = 0.978,
  H = 0.345,
  YT = YB + H;
/* half width of the front glass along its height: t = 0 bottom, 1 top */
const halfWidth = (t) => {
  const p = [
    [0, 0.06],
    [0.12, 0.0668],
    [0.3, 0.0733],
    [0.48, 0.0762],
    [0.66, 0.0752],
    [0.84, 0.0712],
    [1, 0.0664],
  ];
  let i = 0;
  while (i < p.length - 2 && t > p[i + 1][0]) i++;
  const g = (j) => p[Math.max(0, Math.min(p.length - 1, j))],
    [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)],
    s = (t - b[0]) / (c[0] - b[0]);
  const m1 = ((c[1] - a[1]) / (c[0] - a[0] || 1)) * (c[0] - b[0]),
    m2 = ((d[1] - b[1]) / (d[0] - b[0] || 1)) * (c[0] - b[0]);
  return (
    (2 * s ** 3 - 3 * s * s + 1) * b[1] +
    (s ** 3 - 2 * s * s + s) * m1 +
    (-2 * s ** 3 + 3 * s * s) * c[1] +
    (s ** 3 - s * s) * m2
  );
};
/* distance from the wall: fullest at mid height, tucked in at both ends */
const bulge = (t) =>
  0.082 + 0.028 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, 0.1 + 0.82 * t))), 0.8);
const RA = 0.009,
  SM = 0.0045;
const edge = (t) => {
  const d = Math.min(t, 1 - t) * H;
  return halfWidth(t) - (d < RA ? RA - Math.sqrt(Math.max(0, RA * RA - (RA - d) ** 2)) : 0);
};
const depth = (s, t) => {
  const w = edge(t),
    d = Math.min((1 - Math.abs(s)) * w, Math.min(t, 1 - t) * H);
  return (
    bulge(t) -
    0.0125 * Math.pow(Math.abs(s), 2.3) -
    (d < SM ? SM - Math.sqrt(Math.max(0, SM * SM - (SM - d) ** 2)) : 0)
  );
};
/* top and bottom edges are slightly crowned */
const rise = (s, t) => YB + t * H - (t > 0.5 ? (t - 0.5) * 2 : -(0.5 - t) * 2) * 0.0045 * s * s;
const surfacePoint = (s, t) => [s * edge(t), rise(s, t), depth(s, t)];
const steps = (n, f) => {
  const o = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n;
    o.push(f(a));
  }
  return o;
};
const cosineEase = (a) => 0.5 - 0.5 * Math.cos(Math.PI * a);
function buildGeometry(p, i, uv) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  if (uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(i);
  g.computeVertexNormals();
  return g;
}
function frontGlass() {
  const S = steps(28, (a) => 2 * cosineEase(a) - 1),
    V = steps(44, cosineEase),
    p = [],
    uv = [],
    ix = [],
    n = S.length;
  for (const t of V)
    for (const s of S) {
      const q = surfacePoint(s, t);
      p.push(...q);
      uv.push(q[0] / 0.16 + 0.5, (q[1] - YB) / H);
    }
  for (let r = 0; r < V.length - 1; r++)
    for (let c = 0; c < n - 1; c++) {
      const a = r * n + c;
      ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  return buildGeometry(p, ix, uv);
}
/* outline of the front glass, counter-clockwise from the front */
function frontOutline() {
  const S = steps(20, (a) => 2 * cosineEase(a) - 1),
    V = steps(36, cosineEase),
    o = [];
  S.forEach((s) => o.push([s, 0]));
  V.slice(1).forEach((t) => o.push([1, t]));
  S.slice(0, -1)
    .reverse()
    .forEach((s) => o.push([s, 1]));
  V.slice(1, -1)
    .reverse()
    .forEach((t) => o.push([-1, t]));
  return o;
}
/* side skirt: from the edge of the glass back to z1, scaled by k */
function skirt(z1, k) {
  const C = frontOutline(),
    p = [],
    ix = [],
    n = C.length;
  C.forEach(([s, t]) => {
    const q = surfacePoint(s, t);
    p.push(...q, q[0] * k, (q[1] - 1.15) * k + 1.15, z1);
  });
  for (let i = 0; i < n; i++) {
    const a = 2 * i,
      b = 2 * ((i + 1) % n);
    ix.push(a, a + 1, b, b, a + 1, b + 1);
  }
  return buildGeometry(
    p,
    ix,
    p.flatMap((_, i) => (i % 3 ? [] : [0.02, 0.5])),
  );
}
/* constant-section solid: 2D outline from z0 to z1, chamfered at the front, closed at both ends */
function prism(P, z0, z1, sm) {
  const n = P.length,
    cx = P.reduce((a, q) => a + q[0], 0) / n,
    cy = P.reduce((a, q) => a + q[1], 0) / n,
    p = [],
    ix = [];
  const an = (k, z) =>
    P.forEach(([x, y]) => {
      const dx = x - cx,
        dy = y - cy,
        l = Math.hypot(dx, dy);
      p.push(x - (dx / l) * k, y - (dy / l) * k, z);
    });
  an(0, z0);
  an(0, z1 - sm);
  an(0, z1 - sm);
  an(sm, z1);
  an(sm, z1);
  for (const r of [0, 2])
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = r * n + i,
        b = r * n + j;
      ix.push(a, b, a + n, b, b + n, a + n);
    }
  const c = p.length / 3;
  p.push(cx, cy, z1);
  for (let i = 0; i < n; i++) ix.push(4 * n + i, 4 * n + ((i + 1) % n), c);
  an(0, z0);
  p.push(cx, cy, z0);
  for (let i = 0; i < n; i++) ix.push(c + 1 + ((i + 1) % n), c + 1 + i, c + 1 + n);
  return buildGeometry(p, ix);
}
const roundedRect = (w, y0, y1, r) => {
  const o = [];
  [
    [w - r, y0 + r, -90],
    [w - r, y1 - r, 0],
    [-w + r, y1 - r, 90],
    [-w + r, y0 + r, 180],
  ].forEach(([x, y, a]) => {
    for (let i = 0; i <= 6; i++) {
      const b = ((a + 15 * i) * Math.PI) / 180;
      o.push([x + r * Math.cos(b), y + r * Math.sin(b)]);
    }
  });
  return o;
};
/* smooth curve through points, and a tube of variable radius */
function spline(P, k) {
  const o = [],
    g = (j) => P[Math.max(0, Math.min(P.length - 1, j))];
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < k; j++) {
      const s = j / k,
        a = g(i - 1),
        b = g(i),
        c = g(i + 1),
        d = g(i + 2);
      o.push(
        [0, 1, 2].map(
          (x) =>
            0.5 *
            (2 * b[x] +
              (c[x] - a[x]) * s +
              (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * s * s +
              (3 * b[x] - a[x] - 3 * c[x] + d[x]) * s ** 3),
        ),
      );
    }
  o.push(P[P.length - 1]);
  return o;
}
const normalize = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  },
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function tube(P, r, sides = 10, flat = 1) {
  const n = P.length,
    p = [],
    ix = [];
  let u = null;
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(n - 1, i + 1)],
      t = normalize([0, 1, 2].map((x) => b[x] - a[x]));
    if (!u) u = normalize(cross(t, Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
    const w = normalize(cross(t, u));
    u = cross(w, t);
    const R = typeof r == 'function' ? r(i / (n - 1)) : r;
    for (let j = 0; j < sides; j++) {
      const q = (2 * Math.PI * j) / sides,
        c = Math.cos(q) * R,
        s = Math.sin(q) * R * flat;
      p.push(...[0, 1, 2].map((x) => P[i][x] + u[x] * c + w[x] * s));
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      ix.push(a, b, a + sides, b, b + sides, a + sides);
    }
  for (const e of [0, n - 1]) {
    const c = p.length / 3;
    p.push(...P[e]);
    for (let j = 0; j < sides; j++) {
      const a = e * sides + j,
        b = e * sides + ((j + 1) % sides);
      e ? ix.push(a, b, c) : ix.push(b, a, c);
    }
  }
  return buildGeometry(p, ix);
}
/* white glass: light shading and silver wordmark */
let glassTex;
function glassTexture() {
  if (glassTex) return glassTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1104;
  const x = c.getContext('2d');
  let g = x.createLinearGradient(0, 0, 0, 1104);
  g.addColorStop(0, '#f1f3f5');
  g.addColorStop(0.45, '#fbfcfd');
  g.addColorStop(1, '#e3e6ea');
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 1104);
  const pm = 512 / 0.16,
    L = 0.0118 * pm,
    A = 0.0096 * pm,
    sp = 0.0021 * pm,
    pitch = 0.019 * pm,
    x0 = 256 - 2 * pitch - L / 2,
    y0 = 0.19 * 1104 - A / 2;
  x.fillStyle = '#858b93';
  const letters = [
    (ox) => {
      x.fillRect(ox, y0, L, sp);
      x.fillRect(ox + L / 2 - sp / 2, y0 + sp * 1.55, sp, A - sp * 1.55);
    },
    (ox) => [0, 0.5, 1].forEach((k) => x.fillRect(ox, y0 + k * (A - sp), L, sp)),
    (ox) => {
      [0, 0.5, 1].forEach((k) => x.fillRect(ox, y0 + k * (A - sp), L, sp));
      x.fillRect(ox, y0, sp, A / 2);
      x.fillRect(ox + L - sp, y0 + A / 2, sp, A / 2);
    },
    (ox) => {
      x.fillRect(ox, y0, sp, A);
      x.fillRect(ox, y0 + A - sp, L, sp);
    },
    (ox) => {
      x.fillRect(ox, y0, L, sp);
      x.fillRect(ox, y0 + sp * 1.75, sp, A - sp * 1.75);
      x.fillRect(ox + L - sp, y0 + sp * 1.75, sp, A - sp * 1.75);
      x.fillRect(ox, y0 + sp * 1.75, L, sp * 0.9);
    },
  ];
  letters.forEach((f, i) => f(x0 + i * pitch));
  glassTex = new CanvasTexture(c);
  glassTex.colorSpace = SRGBColorSpace;
  glassTex.anisotropy = 8;
  glassTex.needsUpdate = true;
  return glassTex;
}
let glowTex;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d'),
    d = x.createImageData(64, 128);
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 64; i++) {
      const u = (i - 31.5) / 31.5,
        w = (j - 58) / (j < 58 ? 58 : 69),
        k = (j * 64 + i) * 4;
      d.data[k] = d.data[k + 1] = d.data[k + 2] = 255;
      d.data[k + 3] = 150 * Math.exp(-6 * u * u) * (1 - u * u) * Math.max(0, 1 - w * w);
    }
  x.putImageData(d, 0, 0);
  glowTex = new CanvasTexture(c);
  glowTex.colorSpace = SRGBColorSpace;
  glowTex.needsUpdate = true;
  return glowTex;
}
function wallConnector(color, height = 1.15) {
  const G = new Group(),
    mat = (c, r, m = 0, al = {}) => new MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...al });
  const add = (p, g, m) => {
    const o = new Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const white = mat(0xffffff, 0.16, 0, { map: glassTexture() }),
    side = mat(0xeceef1, 0.3),
    black = mat(0x17181b, 0.5),
    hole = mat(0x030304, 0.9),
    rubber = mat(0x0d0e10, 0.58),
    soft = mat(0x121316, 0.42);
  add(G, frontGlass(), white);
  add(G, skirt(0.064, 0.985), side);
  /* black body behind the glass: plate, body with the cable groove, wall base */
  add(
    G,
    prism(
      frontOutline()
        .filter((_, i) => i % 2 == 0)
        .map(([s, t]) => [s * edge(t) * 0.97, (rise(s, t) - 1.15) * 0.975 + 1.15]),
      0.054,
      0.068,
      0.001,
    ),
    black,
  );
  add(G, prism(roundedRect(0.061, 1.0, 1.245, 0.012), 0, 0.06, 0.002), black);
  /* connector socket on the right side */
  const socket = add(
    G,
    tube(
      spline(
        [
          [0.06, 1.128, 0.034],
          [0.0705, 1.121, 0.034],
        ],
        4,
      ),
      0.0245,
      20,
    ),
    black,
  );
  socket.castShadow = false;
  add(
    G,
    tube(
      [
        [0.066, 1.124, 0.034],
        [0.0712, 1.1206, 0.034],
      ],
      0.0205,
      20,
    ),
    hole,
  ).castShadow = false;
  /* thin wedge-shaped vertical LED that fades towards the bottom */
  const led = ledMaterial(color),
    n = 14,
    p = [],
    ix = [];
  for (let i = 0; i <= n; i++) {
    const t = 0.375 - (0.18 * i) / n,
      w = 0.0026 * (1 - (0.7 * i) / n);
    for (const s of [-1, 1]) p.push(s * w, YB + t * H, depth(0, t) + 0.0007);
  }
  for (let i = 0; i < n; i++) {
    const a = 2 * i;
    ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  add(G, buildGeometry(p, ix), led).castShadow = false;
  /* faint glow of the LED on the glass */
  const ap = [],
    au = [],
    ai = [];
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 4; j++) {
      const a = (j / 4) * 2 - 1,
        t = 0.42 - (0.27 * i) / 10,
        x = a * 0.016;
      ap.push(x, YB + t * H, depth(x / edge(t), t) + 0.0004);
      au.push(j / 4, 1 - i / 10);
      if (i < 10 && j < 4) {
        const q = i * 5 + j;
        ai.push(q, q + 5, q + 1, q + 1, q + 5, q + 6);
      }
    }
  const al = add(
    G,
    buildGeometry(ap, ai, au),
    mat(0x000000, 1, 0, {
      emissive: +color || 0,
      emissiveIntensity: 1.1,
      map: glowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  al.castShadow = al.receiveShadow = false;
  /* coiled cable: four turns side by side, resting on the body and a little slack at the bottom */
  const loops = [],
    K = 48,
    O = [
      [0, 0, 0],
      [0.0165, 0.001, 0.004],
      [0.004, 0.0175, 0.01],
      [0.0195, 0.0185, 0.013],
      [0.0195, 0.0185, 0.013],
    ];
  for (let i = K / 2; i <= 4.5 * K; i++) {
    const n = Math.min(3, (i / K) | 0),
      q = i / K - n,
      m = Math.min(1, Math.max(0, (q - 0.72) / 0.28)),
      e = m * m * (3 - 2 * m),
      [r, z, m2] = [0, 1, 2].map((x) => O[n][x] + (O[n + 1][x] - O[n][x]) * e);
    const a = -Math.PI / 2 - (i / K) * 2 * Math.PI,
      ry = 0.176 + r * 0.8 + m2 * 0.5,
      su = 1.262 + r * 0.6;
    loops.push([
      Math.cos(a) * (0.136 + r) + 0.003 * Math.sin(n * 2 + a),
      su - ry + Math.sin(a) * ry,
      0.0115 + z,
    ]);
  }
  add(G, tube(loops, 0.0086, 9), rubber);
  /* section that leaves the bottom and climbs into the coil */
  add(
    G,
    tube(
      spline(
        [
          [0, 0.996, 0.04],
          [0, 0.965, 0.041],
          [0.006, 0.93, 0.043],
          [0.04, 0.9, 0.046],
          [0.095, 0.93, 0.046],
          [0.134, 0.995, 0.042],
          [0.146, 1.07, 0.036],
          [0.137, 1.16, 0.031],
          [0.092, 1.235, 0.029],
          [0.03, 1.263, 0.028],
        ],
        8,
      ),
      0.0086,
      9,
    ),
    rubber,
  );
  add(
    G,
    tube(
      [
        [0, 0.992, 0.04],
        [0, 0.97, 0.04],
      ],
      0.0125,
      14,
    ),
    soft,
  );
  /* height: where the centre of the unit sits */
  const dy = height - 1.15;
  if (dy) G.traverse((o) => o.isMesh && o.geometry.translate(0, dy, 0));
  return {
    group: G,
    cableStart: [
      [-0.15, 1.04 + dy, 0.045],
      [-0.156, 0.86 + dy, 0.055],
      [-0.14, 0.53 + dy, 0.14],
    ],
  };
}
/* draws the wordmark on a canvas: centre (cx, cy), total width, colour */
function drawWordmark(x, cx, cy, tot, col) {
  const p = tot / 4.62,
    L = p * 0.62,
    A = p * 0.5,
    s = p * 0.112,
    y = cy - A / 2,
    X = (i) => cx - 2 * p - L / 2 + i * p,
    f = (...a) => x.fillRect(...a);
  x.fillStyle = col;
  f(X(0), y, L, s);
  f(X(0) + L / 2 - s / 2, y + s * 1.55, s, A - s * 1.55);
  for (const i of [1, 2]) [0, 0.5, 1].forEach((k) => f(X(i), y + k * (A - s), L, s));
  f(X(2), y, s, A / 2);
  f(X(2) + L - s, y + A / 2, s, A / 2);
  f(X(3), y, s, A);
  f(X(3), y + A - s, L, s);
  f(X(4), y, L, s);
  f(X(4), y + s * 1.75, L, s * 0.9);
  f(X(4), y + s * 1.75, s, A - s * 1.75);
  f(X(4) + L - s, y + s * 1.75, s, A - s * 1.75);
}
const ledMaterial = (color) =>
  new MeshStandardMaterial({ color: 0x000000, roughness: 0.4, emissive: color, emissiveIntensity: 2.4 });
const textures = {};
function canvasTexture(n, w, h, f) {
  if (textures[n]) return textures[n];
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'));
  const t = (textures[n] = new CanvasTexture(c));
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const toolkit = () => ({
  mat: (c, r, m = 0, al = {}) => new MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...al }),
  add: (p, g, m) => {
    const o = new Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    p.add(o);
    return o;
  },
});

/* SUPERCHARGER V3 (250 kW), shaped after public photos of European stalls */
const CX = 0,
  CY = 0.99,
  N3 = 320;
/* opening: straight sides, round bottom, rounded top corners; d = widening */
function opening(d) {
  const a = 0.245 + d,
    y0 = 0.675,
    y1 = 1.55 + d,
    r = 0.07 + d,
    o = [],
    arc = (x, y, R, da, al, n) => {
      for (let i = 0; i <= n; i++) {
        const t = ((da + ((al - da) * i) / n) * Math.PI) / 180;
        o.push([x + R * Math.cos(t), y + R * Math.sin(t)]);
      }
    };
  arc(0, y0, a, -180, 0, 36);
  for (let i = 1; i < 14; i++) o.push([a, y0 + ((y1 - r - y0) * i) / 14]);
  arc(a - r, y1 - r, r, 0, 90, 10);
  for (let i = 1; i < 8; i++) o.push([(a - r) * (1 - i / 4), y1]);
  arc(-a + r, y1 - r, r, 90, 180, 10);
  for (let i = 1; i < 14; i++) o.push([-a, y1 - r - ((y1 - r - y0) * i) / 14]);
  return o;
}
/* outer outline: wide head, rounded shoulders, foot slightly wider */
function outlineV3(k = 0) {
  const o = [],
    q = [
      [0.385, 0.035],
      [0.375, 1.0],
      [0.372, 1.37],
      ...steps(10, (a) => [0.372 + 0.058 * a ** 1.6, 1.372 + 0.128 * a]),
      [0.43, 1.53],
      [0.43, 1.8],
      [0.424, 1.822],
      [0.408, 1.836],
    ];
  const d = q.map(([x, y]) => [x - k, y > 1 ? y - k * 0.6 : y + k * 0.6]);
  d.forEach((p) => o.push(p));
  for (let i = 1; i < 20; i++) {
    const s = 1 - i / 10;
    o.push([s * (0.408 - k), 1.836 - k * 0.6 + 0.064 * (1 - s * s)]);
  }
  d.slice()
    .reverse()
    .forEach(([x, y]) => o.push([-x, y]));
  return o;
}
function rayHit(P, t) {
  const dx = Math.cos(t),
    dy = Math.sin(t);
  let b = 0;
  for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i],
      [x2, y2] = P[(i + 1) % P.length],
      ex = x2 - x1,
      ey = y2 - y1,
      D = dx * ey - dy * ex;
    if (Math.abs(D) < 1e-9) continue;
    const l = ((x1 - CX) * ey - (y1 - CY) * ex) / D,
      m = ((x1 - CX) * dy - (y1 - CY) * dx) / D;
    if (l > 0 && m >= -1e-6 && m <= 1.000001) b = Math.max(b, l);
  }
  return b;
}
const resample = (P) => {
  const o = [];
  for (let i = 0; i < N3; i++) {
    const t = (2 * Math.PI * (i + 0.5)) / N3,
      r = rayHit(P, t);
    o.push([CX + r * Math.cos(t), CY + r * Math.sin(t)]);
  }
  return o;
};
/* band between two or more rings with the same number of points */
function band(A, uv) {
  const n = A[0].length,
    p = [],
    u = [],
    ix = [];
  A.forEach((a) =>
    a.forEach((q) => {
      p.push(...q);
      if (uv) u.push(...uv(q));
    }),
  );
  for (let r = 0; r < A.length - 1; r++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        a = r * n + i,
        b = r * n + j;
      ix.push(a, b, a + n, b, b + n, a + n);
    }
  return buildGeometry(p, ix, uv && u);
}
function superchargerV3() {
  const G = new Group(),
    { mat, add } = toolkit();
  const tx = canvasTexture('sc', 1024, 2048, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 2048);
    g.addColorStop(0, '#f7f8f9');
    g.addColorStop(1, '#e6e8ea');
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 2048);
    drawWordmark(x, 512, 2048 * (1 - 1.735 / 1.92), (1024 * 0.5) / 0.9, '#cf1228');
  });
  const white = mat(0xffffff, 0.2, 0, { map: tx }),
    side = mat(0xf0f1f2, 0.28),
    steel = mat(0xa9adb1, 0.34, 0.85),
    red = mat(0xc4101f, 0.26),
    black = mat(0x111215, 0.5),
    hole = mat(0x020203, 0.95),
    rubber = mat(0x0b0c0e, 0.6),
    plinth = mat(0x8d8e8c, 0.95);
  add(G, prism(roundedRect(0.5, -0.32, 0.32, 0.02), 0, 0.045, 0.006), plinth).rotation.x = -Math.PI / 2;
  const zf = (x) => 0.192 - 0.034 * (x / 0.43) ** 2,
    outer = resample(outlineV3()),
    st2 = resample(outlineV3(0.012)),
    fo = resample(opening(0.028));
  /* two identical white faces, front and back */
  for (const v of [1, -1]) {
    const F = new Group();
    if (v < 0) F.rotation.y = Math.PI;
    G.add(F);
    const A = [];
    for (let r = 0; r <= 6; r++)
      A.push(
        st2.map((e, i) => {
          const s = r / 6,
            x = e[0] + (fo[i][0] - e[0]) * s,
            y = e[1] + (fo[i][1] - e[1]) * s;
          return [x, y, zf(x)];
        }),
      );
    A.unshift(outer.map(([x, y]) => [x, y, zf(x) - 0.012]));
    add(
      F,
      band(A, (q) => [q[0] / 0.9 + 0.5, q[1] / 1.92]),
      white,
    );
    add(
      F,
      band([
        outer.map(([x, y]) => [x, y, y < 1.44 ? 0.125 : y > 1.5 ? 0 : (0.125 * (1.5 - y)) / 0.06]),
        outer.map(([x, y]) => [x, y, zf(x) - 0.012]),
      ]),
      side,
    );
  }
  /* brushed steel body visible from the sides */
  const bodyA = resample([
      [0.428, 0.03],
      [0.428, 1.64],
      [-0.428, 1.64],
      [-0.428, 0.03],
    ]),
    co2 = resample([
      [0.42, 0.038],
      [0.42, 1.63],
      [-0.42, 1.63],
      [-0.42, 0.038],
    ]),
    f3 = resample(opening(0.03));
  add(G, band([bodyA.map((q) => [...q, -0.138]), bodyA.map((q) => [...q, 0.138])]), steel);
  for (const v of [1, -1]) {
    const F = new Group();
    if (v < 0) F.rotation.y = Math.PI;
    G.add(F);
    add(
      F,
      band([bodyA.map((q) => [...q, 0.138]), co2.map((q) => [...q, 0.146]), f3.map((q) => [...q, 0.146])]),
      steel,
    );
  }
  /* red frame: runs around the opening and lines it from side to side */
  const profile = [
      [0.036, 0.0],
      [0.034, 0.01],
      [0.028, 0.016],
      [0.01, 0.016],
      [0.003, 0.011],
      [0, 0.0],
    ],
    an = [];
  profile.forEach(([d, z]) => an.push(opening(d).map(([x, y]) => [x, y, zf(x) + z - 0.002])));
  [...profile].reverse().forEach(([d, z]) => an.push(opening(d).map(([x, y]) => [x, y, -zf(x) - z + 0.002])));
  add(G, band(an), red);
  /* inside: connector holster on the left, cable exit on the right, light at the top */
  add(
    G,
    prism(
      [
        [-0.236, 1.545],
        [-0.246, 1.4],
        [-0.24, 1.325],
        [-0.215, 1.298],
        [-0.18, 1.31],
        [-0.078, 1.485],
        [-0.06, 1.545],
      ],
      -0.078,
      0.078,
      0.008,
    ),
    black,
  );
  add(
    G,
    tube(
      [
        [-0.14, 1.419, 0],
        [-0.108, 1.4, 0],
      ],
      0.043,
      22,
    ),
    black,
  );
  add(
    G,
    tube(
      [
        [-0.13, 1.413, 0],
        [-0.1065, 1.3992, 0],
      ],
      0.034,
      22,
    ),
    hole,
  ).castShadow = false;
  add(
    G,
    prism(
      roundedRect(0.046, 1.455, 1.548, 0.014).map(([x, y]) => [x + 0.19, y]),
      -0.05,
      0.05,
      0.008,
    ),
    black,
  );
  add(
    G,
    tube(
      [
        [0.19, 1.47, 0],
        [0.19, 1.415, 0],
      ],
      (a) => 0.029 - 0.006 * a,
      16,
    ),
    black,
  );
  add(
    G,
    prism(roundedRect(0.05, 1.541, 1.549, 0.002), -0.012, 0.012, 0.001),
    ledMaterial(0xffffff),
  ).castShadow = false;
  add(
    G,
    tube(
      [
        [0.19, 1.43, 0],
        [0.19, 1.36, 0],
      ],
      0.0165,
      12,
    ),
    rubber,
  );
  return {
    group: G,
    cableStart: [
      [0.19, 1.4, 0],
      [0.183, 1.02, 0.03],
      [0.105, 0.7, 0.17],
      [-0.08, 0.47, 0.34],
    ],
  };
}

/* SUPERCHARGER V4: 1946 x 680 x 306 mm, shaped after public photos of European stalls */
function outlineV4(k = 0, b = 0) {
  const o = [],
    w = 0.34 - k,
    y0 = 0.185 + k + b,
    yl = 0.185 + 0.36,
    top = 1.922 - k;
  for (let i = 0; i <= 40; i++) {
    const t = Math.PI * (1 + i / 40),
      c = Math.cos(t),
      s = Math.sin(t),
      e = 0.86;
    o.push([Math.sign(c) * Math.abs(c) ** e * (w - 0.012), yl + Math.sign(s) * Math.abs(s) ** e * (yl - y0)]);
  }
  for (let i = 1; i <= 16; i++) {
    const a = i / 16;
    o.push([w - 0.012 * (1 - a) ** 1.5, yl + (top - yl) * a]);
  }
  for (let i = 1; i < 24; i++) {
    const s = 1 - i / 12;
    o.push([s * w, top + 0.024 * (1 - s * s)]);
  }
  for (let i = 16; i >= 1; i--) {
    const a = i / 16;
    o.push([-w + 0.012 * (1 - a) ** 1.5, yl + (top - yl) * a]);
  }
  return o;
}
function superchargerV4() {
  const G = new Group(),
    { mat, add } = toolkit();
  const tx = canvasTexture('sc4', 1024, 2048, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 2048);
    g.addColorStop(0, '#f6f7f8');
    g.addColorStop(1, '#e9ebed');
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 2048);
    const X = (u) => (u / 0.72 + 0.5) * 1024,
      Y = (y) => 2048 * (1 - y / 1.96);
    x.save();
    x.translate(X(0), Y(1.575));
    x.scale(1024 / 0.72, 2048 / 1.96);
    drawWordmark(x, 0, 0, 0.4, '#9c1226');
    x.lineWidth = 0.0045;
    x.strokeStyle = '#1b1c1f';
    x.beginPath();
    x.arc(0, 1.575 - 0.325, 0.036, 0, 7);
    x.stroke();
    x.fillStyle = '#1b1c1f';
    x.font = '600 100px Helvetica,Arial,sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.translate(0, 1.575 - 0.323);
    x.scale(0.00036, 0.00036);
    x.fillText('4A', 0, 0);
    x.restore();
  });
  const white = mat(0xffffff, 0.2, 0, { map: tx }),
    side = mat(0xe9ebed, 0.3),
    black = mat(0x0e0f11, 0.55),
    back = mat(0x08090a, 0.75),
    rib = mat(0x1b1d20, 0.6),
    rubber = mat(0x0c0d0f, 0.62),
    hole = mat(0x020203, 0.95),
    plinth = mat(0x8d8e8c, 0.95);
  add(G, prism(roundedRect(0.44, -0.26, 0.26, 0.02), 0, 0.03, 0.006), plinth).rotation.x = -Math.PI / 2;
  /* slightly crowned front with a chamfered border all around */
  const zf = (x) => 0.153 - 0.026 * (x / 0.34) ** 2,
    outer = resample(outlineV4()),
    st2 = resample(outlineV4(0.006)),
    inner = resample(outlineV4(0.082, 0.01));
  for (const v of [1, -1]) {
    const F = new Group();
    if (v < 0) F.rotation.y = Math.PI;
    G.add(F);
    const uv = (q) => [q[0] / 0.72 + 0.5, q[1] / 1.96];
    const lerpList = (A, B, n, f) =>
      Array.from({ length: n + 1 }, (_, r) =>
        A.map((e, i) => {
          const s = r / n,
            x = e[0] + (B[i][0] - e[0]) * s,
            y = e[1] + (B[i][1] - e[1]) * s;
          return [x, y, zf(x) - f(s)];
        }),
      );
    add(
      F,
      band(
        lerpList(st2, inner, 3, (s) => 0.017 * (1 - s)),
        uv,
      ),
      white,
    );
    add(
      F,
      band(
        lerpList(
          inner,
          inner.map((q) => [q[0] * 1e-4, CY + (q[1] - CY) * 1e-4]),
          10,
          () => 0,
        ),
        uv,
      ),
      white,
    );
    add(
      F,
      band([
        outer.map(([x, y]) => [x, y, 0.07]),
        outer.map(([x, y]) => [x, y, zf(x) - 0.022]),
        st2.map(([x, y]) => [x, y, zf(x) - 0.017]),
      ]),
      side,
    );
    add(F, band([st2.map(([x, y]) => [x, y, 0.07]), outer.map(([x, y]) => [x, y, 0.07])]), side);
    add(
      F,
      band([
        st2.map(([x, y]) => [x * 0.02, CY + (y - CY) * 0.02, 0.071]),
        st2.map(([x, y]) => [x, y, 0.071]),
      ]),
      back,
    );
  }
  /* black body: column between the two shells and the foot below */
  add(G, prism(roundedRect(0.318, 0.03, 1.905, 0.006), -0.071, 0.071, 0.001), black);
  add(G, prism(roundedRect(0.3, 0.028, 0.62, 0.008), -0.1, 0.1, 0.004), black);
  /* sides: panels with vertical ribs */
  const ribs = (s, y0, y1, x0, d) => {
    for (let i = -4; i <= 4; i++)
      add(
        G,
        prism(
          roundedRect(0.0032, y0, y1, 0.002).map(([x, y]) => [x, y]),
          0,
          d,
          0.0015,
        ),
        rib,
      ).position.set(0, 0, 0);
    G.children.slice(-9).forEach((o, i) => {
      o.rotation.y = (s * Math.PI) / 2;
      o.position.set(s * x0, 0, (i - 4) * 0.0105);
    });
  };
  /* left side (as you face it): box the cable comes out of */
  ribs(-1, 0.06, 1.6, 0.318, 0.008);
  add(G, prism(roundedRect(0.052, 1.6, 1.89, 0.004), 0, 0.006, 0.002), rib).rotation.y = -Math.PI / 2;
  G.children[G.children.length - 1].position.x = -0.318;
  add(
    G,
    tube(
      [
        [-0.352, 1.797, 0],
        [-0.352, 1.794, 0],
        [-0.352, 1.64, 0],
        [-0.352, 1.637, 0],
      ],
      (a) => (a < 0.05 || a > 0.95 ? 0.0315 : 0.033),
      26,
    ),
    black,
  );
  add(G, prism(roundedRect(0.0315, 1.638, 1.796, 0.003), -0.03, 0.032, 0.001), black).rotation.y =
    -Math.PI / 2;
  G.children[G.children.length - 1].position.x = -0.318;
  add(
    G,
    tube(
      [
        [-0.352, 1.66, 0],
        [-0.352, 1.58, 0],
      ],
      0.0165,
      14,
    ),
    rubber,
  );
  /* right side: ribs at the top, empty connector niche, shelf and ribs below */
  ribs(1, 1.32, 1.88, 0.318, 0.01);
  ribs(1, 0.06, 1.02, 0.318, 0.016);
  add(G, prism(roundedRect(0.054, 1.045, 1.3, 0.01), 0, 0.003, 0.001), hole).rotation.y = Math.PI / 2;
  G.children[G.children.length - 1].position.x = 0.318;
  add(G, prism(roundedRect(0.04, 1.17, 1.285, 0.018), 0, 0.014, 0.004), black).rotation.y = Math.PI / 2;
  G.children[G.children.length - 1].position.x = 0.318;
  add(
    G,
    prism(
      [
        [0.312, 1.015],
        [0.342, 1.015],
        [0.342, 1.03],
        [0.324, 1.062],
        [0.312, 1.062],
      ],
      -0.05,
      0.05,
      0.004,
    ),
    rib,
  );
  add(G, prism(roundedRect(0.03, 1.186, 1.262, 0.022), 0, 0.002, 0.0005), hole).rotation.y = Math.PI / 2;
  G.children[G.children.length - 1].position.x = 0.3325;
  return {
    group: G,
    cableStart: [
      [-0.352, 1.6, 0],
      [-0.355, 1.12, 0.015],
      [-0.335, 0.62, 0.085],
      [-0.235, 0.36, 0.22],
    ],
  };
}

/* MOBILE CONNECTOR Gen 2 with a Schuko adapter. height = height of the wall socket */
function mobileConnector(color, height = 0.95) {
  const G = new Group(),
    { mat, add } = toolkit(),
    Y = (y) => y;
  const plastic = mat(0xf1f2f3, 0.35),
    rocker = mat(0xe4e6e8, 0.4),
    shade = mat(0xc9ccd0, 0.6),
    black = mat(0x141518, 0.48),
    gloss = mat(0xffffff, 0.24, 0, {
      map: canvasTexture('mc', 512, 1104, (x) => {
        x.fillStyle = '#0e0f12';
        x.fillRect(0, 0, 512, 1104);
        const g = x.createLinearGradient(0, 0, 0, 1104);
        g.addColorStop(0, '#b4b8be');
        g.addColorStop(1, '#8f949b');
        x.fillStyle = g;
        const b = [
            [0, 0.345],
            [0.12, 0.325],
            [0.25, 0.27],
            [0.37, 0.185],
            [0.48, 0.115],
            [0.6, 0.085],
            [1, 0.08],
          ],
          X = (((0.152 / 0.16) * 512) / 2) * 1.02;
        x.beginPath();
        b.forEach(([y, w], i) => x[i ? 'lineTo' : 'moveTo'](256 - w * 2 * X, y * 1104));
        [...b].reverse().forEach(([y, w]) => x.lineTo(256 + w * 2 * X, y * 1104));
        x.closePath();
        x.fill();
        x.save();
        x.translate(256, 300);
        x.rotate(Math.PI / 2);
        drawWordmark(x, 0, 0, 210, '#3c4046');
        x.restore();
      }),
    }),
    rubber = mat(0x0d0e10, 0.58),
    metal = mat(0xb9bdc2, 0.3, 0.9);
  const S = 0.95;
  /* Schuko socket with its plate */
  add(G, prism(roundedRect(0.062, S - 0.043, S + 0.043, 0.009), 0, 0.01, 0.003), plastic);
  add(G, prism(roundedRect(0.034, S - 0.034, S + 0.034, 0.004), 0.009, 0.0125, 0.001), rocker);
  add(
    G,
    tube(
      [
        [0, S, 0.01],
        [0, S, 0.0135],
      ],
      0.0235,
      28,
    ),
    shade,
  );
  /* plug: round body, neck and collar, cable going down */
  add(
    G,
    tube(
      [
        [0, S, 0.011],
        [0, S, 0.03],
        [0, S, 0.046],
        [0, S - 0.001, 0.058],
        [0, S - 0.004, 0.07],
        [0, S - 0.008, 0.08],
      ],
      (a) => (a < 0.42 ? 0.0195 : 0.0195 - 0.0105 * Math.min(1, (a - 0.42) / 0.5)),
      24,
    ),
    black,
  );
  add(
    G,
    tube(
      [
        [0, S - 0.006, 0.0775],
        [0, S - 0.0095, 0.0825],
      ],
      0.0125,
      18,
    ),
    black,
  );
  const boxTop = 0.4975,
    lead = spline(
      [
        [0, S - 0.007, 0.08],
        [0, S - 0.03, 0.101],
        [0.004, S - 0.085, 0.112],
        [0.008, S - 0.19, 0.092],
        [0.006, S - 0.3, 0.06],
        [0.001, boxTop + 0.085, 0.04],
        [0, boxTop + 0.045, 0.034],
      ],
      8,
    );
  add(G, tube(lead, 0.0068, 12), rubber);
  /* adapter head, seated on top of the box */
  add(
    G,
    prism(
      [
        [-0.034, boxTop - 0.006],
        [0.034, boxTop - 0.006],
        [0.034, boxTop + 0.022],
        [0.026, boxTop + 0.036],
        [-0.026, boxTop + 0.036],
        [-0.034, boxTop + 0.022],
      ],
      0.012,
      0.052,
      0.004,
    ),
    black,
  );
  add(
    G,
    tube(
      [
        [0, boxTop + 0.03, 0.033],
        [0, boxTop + 0.056, 0.0345],
      ],
      (a) => 0.0125 - 0.004 * a,
      16,
    ),
    black,
  );
  /* box: same crown as the wall unit, 235 x 108 mm */
  const dot = (g) => {
    g.translate(0, -1.15, 0);
    g.scale(0.71, 0.681, 0.5);
    g.translate(0, 0.38, 0.004);
    return g;
  };
  add(G, dot(frontGlass()), gloss);
  add(G, dot(skirt(0.052, 1)), black);
  add(G, dot(skirt(0, 0.93)), black);
  /* green charging lights along the strip */
  const led = ledMaterial(0x34d17b);
  for (let i = 0; i < 5; i++) {
    const t = 0.4 - 0.062 * i,
      y = 0.38 + (YB + t * H - 1.15) * 0.681,
      z = depth(0, t) * 0.5 + 0.0042;
    add(
      G,
      prism(roundedRect(0.0026, y - 0.0044, y + 0.0044, 0.002), z - 0.002, z + 0.0008, 0.0003),
      led,
    ).castShadow = false;
  }
  add(
    G,
    tube(
      [
        [0, 0.268, 0.026],
        [0, 0.236, 0.027],
      ],
      (a) => 0.0125 - 0.0035 * a,
      16,
    ),
    black,
  );
  const dy = height - S;
  if (dy) G.traverse((o) => o.isMesh && o.geometry.translate(0, dy, 0));
  return {
    group: G,
    cableStart: [
      [0, 0.245 + dy, 0.027],
      [0, 0.15 + dy, 0.035],
      [0.03, 0.05, 0.13],
    ],
  };
}

/* THIRD-PARTY CHARGER: a generic white post with a black head */
function thirdParty() {
  const G = new Group(),
    { mat, add } = toolkit();
  const white = mat(0xf0f1f2, 0.34),
    black = mat(0x17181a, 0.42),
    edge = mat(0x0c0d0e, 0.6),
    skirting = mat(0x5a5d60, 0.7),
    foot = mat(0x16171a, 0.8),
    hole = mat(0x020203, 0.95),
    led = mat(0x0a1a06, 0.4, 0, { emissive: 0x3fd91c, emissiveIntensity: 1.6 });
  /* block with rounded edges: rings that step in towards both faces, closed in the middle */
  const roundedBlock = (w, y0, y1, r, z0, z1, s, rb = r) => {
    const P = (k) =>
      [
        [w - rb, y0 + rb, -90, rb],
        [w - r, y1 - r, 0, r],
        [-w + r, y1 - r, 90, r],
        [-w + rb, y0 + rb, 180, rb],
      ].flatMap(([x, y, a, q]) =>
        steps(8, (i) => {
          const b = ((a + 90 * i) * Math.PI) / 180,
            R = Math.max(0.0005, q - k);
          return [x + Math.sign(x) * Math.max(0, k - q) * -1 + R * Math.cos(b), y + R * Math.sin(b)];
        }),
      );
    const A = [],
      t = steps(6, (a) => (a * Math.PI) / 2);
    t.forEach((a) => A.push([s * (1 - Math.sin(a)), z0 + s * (1 - Math.cos(a))]));
    t.forEach((a) => A.push([s * (1 - Math.cos(a)), z1 - s * (1 - Math.sin(a))]));
    const p = [],
      ix = [],
      n = P(0).length;
    A.forEach(([k, z]) => P(k).forEach((q) => p.push(...q, z)));
    for (let i = 0; i < A.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n);
        ix.push(a, b, a + n, b, b + n, a + n);
      }
    for (const [e, z] of [
      [0, z0],
      [A.length - 1, z1],
    ]) {
      const c = p.length / 3;
      P(s).forEach((q) => p.push(...q, z));
      p.push(0, (y0 + y1) / 2, z);
      for (let j = 0; j < n; j++)
        e ? ix.push(c + j, c + ((j + 1) % n), c + n) : ix.push(c + ((j + 1) % n), c + j, c + n);
    }
    return buildGeometry(p, ix);
  };
  add(G, roundedBlock(0.232, 0, 0.08, 0.012, -0.15, 0.15, 0.006), foot);
  add(G, roundedBlock(0.226, 0.078, 0.18, 0.014, -0.145, 0.145, 0.01), skirting);
  add(G, roundedBlock(0.18, 0.17, 1.65, 0.06, -0.1, 0.1, 0.022, 0.004), white);
  /* black head on the front, with the green line and the round socket */
  add(G, roundedBlock(0.163, 1.18, 1.598, 0.02, 0.09, 0.124, 0.01), edge);
  add(G, roundedBlock(0.158, 1.185, 1.593, 0.018, 0.1, 0.132, 0.008), black);
  add(G, roundedBlock(0.0085, 1.405, 1.578, 0.004, 0.128, 0.1345, 0.0015), led);
  const resample = (r, z) =>
    steps(48, (a) => [r * Math.cos(2 * Math.PI * a), 1.312 + r * Math.sin(2 * Math.PI * a), z]);
  add(
    G,
    band([
      resample(0.072, 0.13),
      resample(0.071, 0.143),
      resample(0.067, 0.147),
      resample(0.054, 0.147),
      resample(0.05, 0.143),
      resample(0.049, 0.1335),
    ]),
    edge,
  );
  add(G, band([resample(0.05, 0.1335), resample(0.0003, 0.1335)]), hole);
  /* cable exit below the head */
  add(G, roundedBlock(0.04, 1.15, 1.19, 0.006, 0.1, 0.128, 0.004), black);
  add(
    G,
    tube(
      [
        [0.0, 1.16, 0.114],
        [0.0, 1.12, 0.114],
        [0.0, 1.085, 0.114],
      ],
      (a) => 0.0225 - 0.0035 * a,
      20,
    ),
    black,
  );
  return {
    group: G,
    cableStart: [
      [0, 1.09, 0.114],
      [-0.004, 0.8, 0.135],
      [-0.02, 0.5, 0.19],
      [-0.05, 0.27, 0.3],
    ],
  };
}

/* charger types the card can draw: builder, connector, flow colour and position details */
export const CHARGERS = {
  supercharger_v4: { build: superchargerV4, connector: 'super4', color: 0xff5a62 },
  supercharger_v3: { build: superchargerV3, connector: 'super3', color: 0xff5a62 },
  supercharger_v2: { build: superchargerV3, connector: 'super2', color: 0xff5a62 },
  wall_connector: { build: () => wallConnector(0x34d17b), connector: 'wall', color: 0x34d17b, wall: true },
  mobile_connector: {
    build: () => mobileConnector(0x4db8ff),
    connector: 'mobile',
    color: 0x4db8ff,
    wall: true,
  },
  third_party: { build: thirdParty, connector: 'super3', color: 0x5fd83c, cable: 0x4cd630 },
};
export { prism, roundedRect };
