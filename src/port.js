import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';
/* The charge port bay of each car, in the coordinates of its model: outline of the door, middle of the
   hinge, two points along the hinge (front to rear) and one point below it on the panel */
const BAYS = {
  model_y: {
    outline: [
      [0.6533, -2.5341, 1.0745],
      [0.6704, -2.5289, 1.0789],
      [0.6893, -2.5253, 1.0807],
      [0.7082, -2.5216, 1.0826],
      [0.7271, -2.5177, 1.0844],
      [0.746, -2.5137, 1.0862],
      [0.7649, -2.5094, 1.088],
      [0.7838, -2.5049, 1.0898],
      [0.8027, -2.5, 1.0916],
      [0.8216, -2.4949, 1.0934],
      [0.8405, -2.4901, 1.0945],
      [0.8595, -2.4857, 1.0945],
      [0.8785, -2.4812, 1.0945],
      [0.8863, -2.4898, 1.0807],
      [0.8901, -2.5062, 1.0621],
      [0.8939, -2.5244, 1.0435],
      [0.8977, -2.5389, 1.0249],
      [0.9013, -2.5467, 1.0062],
      [0.9043, -2.5493, 0.9875],
      [0.9065, -2.5498, 0.9687],
      [0.9081, -2.5499, 0.9497],
      [0.8993, -2.5571, 0.9411],
      [0.8805, -2.5703, 0.9436],
      [0.8619, -2.5821, 0.9475],
      [0.8436, -2.5925, 0.9526],
      [0.8258, -2.6009, 0.9592],
      [0.8086, -2.6066, 0.9672],
      [0.7923, -2.6084, 0.9769],
      [0.7767, -2.6058, 0.9876],
      [0.7613, -2.5991, 0.9989],
      [0.746, -2.5897, 1.0101],
      [0.7303, -2.5799, 1.0207],
      [0.7145, -2.5699, 1.0312],
      [0.6986, -2.5599, 1.0417],
      [0.6828, -2.5505, 1.0521],
      [0.6669, -2.5422, 1.0625],
    ],
    origin: [0.7649, -2.5094, 1.088],
    along: [
      [0.6533, -2.5341, 1.0745],
      [0.8785, -2.4812, 1.0945],
    ],
    low: [0.8993, -2.5571, 0.9411],
  },
  model_3: {
    outline: [
      [0.6359, -2.5721, 0.9332],
      [0.6496, -2.5637, 0.9372],
      [0.6657, -2.5628, 0.9372],
      [0.6817, -2.5618, 0.9372],
      [0.6977, -2.5607, 0.9372],
      [0.7137, -2.5595, 0.9372],
      [0.7297, -2.5581, 0.9372],
      [0.7457, -2.5567, 0.9372],
      [0.7618, -2.5551, 0.9372],
      [0.7778, -2.5533, 0.9372],
      [0.7938, -2.5519, 0.9368],
      [0.8098, -2.5505, 0.9362],
      [0.8258, -2.5485, 0.9356],
      [0.8418, -2.5452, 0.935],
      [0.8578, -2.5401, 0.9344],
      [0.8738, -2.533, 0.9338],
      [0.8787, -2.5351, 0.9243],
      [0.8759, -2.5414, 0.9086],
      [0.8731, -2.5476, 0.8928],
      [0.87, -2.5541, 0.8771],
      [0.8665, -2.5599, 0.8615],
      [0.8625, -2.5613, 0.8459],
      [0.8583, -2.5534, 0.8305],
      [0.8539, -2.5449, 0.8151],
      [0.8494, -2.5456, 0.7997],
      [0.8355, -2.5551, 0.8021],
      [0.8202, -2.565, 0.8069],
      [0.8063, -2.575, 0.8148],
      [0.7926, -2.5864, 0.8231],
      [0.7789, -2.5987, 0.8314],
      [0.7653, -2.6097, 0.8397],
      [0.752, -2.617, 0.8488],
      [0.7388, -2.6216, 0.8578],
      [0.7256, -2.624, 0.8669],
      [0.7124, -2.6242, 0.876],
      [0.6992, -2.6224, 0.885],
      [0.6862, -2.6177, 0.8944],
      [0.6733, -2.6103, 0.9039],
      [0.6604, -2.6007, 0.9133],
      [0.6474, -2.5888, 0.9227],
    ],
    origin: [0.7623, -2.5688, 0.9454],
    along: [
      [0.7623, -2.5688, 0.9454],
      [1.708, -2.2448, 0.9194],
    ],
    low: [0.792, -2.7348, -0.0403],
  },
};
const addV = (a, b, k = 1) => a.map((x, i) => x + b[i] * k),
  sub = (a, b) => a.map((x, i) => x - b[i]),
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit = (a) => {
    const l = Math.hypot(...a);
    return a.map((x) => x / l);
  };
/* frame of the port being built: U towards the rear, V up, N outwards */
let O, U, V, N;
function useBay({ origin, along, low }) {
  O = origin;
  U = unit(sub(along[1], along[0]));
  const down = sub(low, O);
  V = unit(addV(down, U, -dot(down, U)).map((x) => -x));
  N = crossV(V, U).map((x) => -x);
  if (N[1] > 0) N = N.map((x) => -x);
}
const P = (u, v, n) => addV(addV(addV(O, U, u), V, v), N, n),
  UV = (q) => {
    const d = sub(q, O);
    return [dot(d, U), dot(d, V), dot(d, N)];
  };
function buildGeometry(p, ix) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
/* rings of (u, v, n) points joined into a skin, with optional caps */
function skin(A, caps = 0) {
  const m = A[0].length,
    p = [],
    ix = [];
  A.forEach((a) => a.forEach((q) => p.push(...P(...q))));
  for (let r = 0; r < A.length - 1; r++)
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m,
        a = r * m + i,
        b = r * m + j;
      ix.push(a, b, a + m, b, b + m, a + m);
    }
  const cap = (r) => {
    const a = A[r],
      c = [0, 1, 2].map((k) => a.reduce((s, q) => s + q[k], 0) / m),
      o = p.length / 3;
    a.forEach((q) => p.push(...P(...q)));
    p.push(...P(...c));
    for (let i = 0; i < m; i++) ix.push(o + i, o + ((i + 1) % m), o + m);
  };
  if (caps & 1) cap(0);
  if (caps & 2) cap(A.length - 1);
  return buildGeometry(p, ix);
}
const circle = (u, v, r, n, k = 28) =>
  Array.from({ length: k }, (_, i) => {
    const a = (2 * Math.PI * i) / k;
    return [u + r * Math.cos(a), v + r * Math.sin(a), n];
  });
/* CCS2 inlet: D-shaped Type 2 with a flat top, the two DC pins below */
const CU = 0.061,
  CV = -0.046,
  DV = -0.0985,
  FP = -0.013,
  NC = 120;
const type2 = (r, e = 0, k = 48) =>
  Array.from({ length: k }, (_, i) => {
    const a = (2 * Math.PI * i) / k,
      x = (r + e) * Math.cos(a),
      y = (r + e) * Math.sin(a),
      h = r * 0.76 + e;
    return [CU + (y > h ? x * (1 - (0.1 * (y - h)) / r) : x), CV + Math.min(y, h)];
  });
const dcPills = (h, R, k = 48) =>
  Array.from({ length: k }, (_, i) => {
    const a = (2 * Math.PI * i) / k;
    return [
      CU + Math.sign(Math.cos(a)) * (Math.abs(Math.cos(a)) < 1e-6 ? 0 : h) + R * Math.cos(a),
      DV + R * Math.sin(a),
    ];
  });
const CX = CU,
  CY = -0.076;
function rayHit(Q, t) {
  const dx = Math.cos(t),
    dy = Math.sin(t);
  let b = 0;
  for (let i = 0; i < Q.length; i++) {
    const [x1, y1] = Q[i],
      [x2, y2] = Q[(i + 1) % Q.length],
      ex = x2 - x1,
      ey = y2 - y1,
      D = dx * ey - dy * ex;
    if (Math.abs(D) < 1e-12) continue;
    const l = ((x1 - CX) * ey - (y1 - CY) * ex) / D,
      m = ((x1 - CX) * dy - (y1 - CY) * dx) / D;
    if (l > 0 && m >= -1e-6 && m <= 1.000001) b = Math.max(b, l);
  }
  return b;
}
/* single outline of several shapes, seen from the centre of the inlet */
const union = (L, n) =>
  Array.from({ length: NC }, (_, i) => {
    const t = (2 * Math.PI * (i + 0.5)) / NC,
      l = Math.max(...L.map((q) => rayHit(q, t)));
    return [CX + l * Math.cos(t), CY + l * Math.sin(t), n];
  });
const ccs = (e, n) => union([type2(0.0295, e), dcPills(0.0105, 0.0185 + e)], n);
const atDepth = (q, n) => q.map((a) => [a[0], a[1], n]);
/* tube along (u, v, n) points with an oval section */
function tube(Q, r, k = 18, square = 1) {
  const p = [],
    ix = [],
    c = [];
  const g = (j) => Q[Math.max(0, Math.min(Q.length - 1, j))];
  for (let i = 0; i < Q.length - 1; i++)
    for (let j = 0; j < 8; j++) {
      const s = j / 8,
        a = g(i - 1),
        b = g(i),
        d = g(i + 1),
        e = g(i + 2);
      c.push(
        [0, 1, 2].map(
          (x) =>
            0.5 *
            (2 * b[x] +
              (d[x] - a[x]) * s +
              (2 * a[x] - 5 * b[x] + 4 * d[x] - e[x]) * s * s +
              (3 * b[x] - a[x] - 3 * d[x] + e[x]) * s ** 3),
        ),
      );
    }
  c.push(Q[Q.length - 1]);
  const m = c.length;
  c.forEach((q, i) => {
    const t = unit(sub(c[Math.min(m - 1, i + 1)], c[Math.max(0, i - 1)])),
      w = unit(crossV(t, [1, 0, 0])),
      [a, b] = r(i / (m - 1));
    for (let j = 0; j < k; j++) {
      const f = (2 * Math.PI * j) / k;
      const z = (x) => Math.sign(x) * Math.abs(x) ** square;
      p.push(...P(...addV(addV(q, [1, 0, 0], z(Math.cos(f)) * a), w, z(Math.sin(f)) * b)));
    }
  });
  for (let i = 0; i < m - 1; i++)
    for (let j = 0; j < k; j++) {
      const a = i * k + j,
        b = i * k + ((j + 1) % k);
      ix.push(a, b, a + k, b, b + k, a + k);
    }
  for (const e of [0, m - 1]) {
    const o = p.length / 3;
    p.push(...P(...c[e]));
    for (let j = 0; j < k; j++) ix.push(e * k + j, e * k + ((j + 1) % k), o);
  }
  return buildGeometry(p, ix);
}
/* strip on the back of the handle: follows the tube from a0 to a1, half opening fi(a) */
function inlayStrip(Q, r, a0, a1, fi) {
  const c = [],
    g = (j) => Q[Math.max(0, Math.min(Q.length - 1, j))],
    p = [],
    uv = [],
    ix = [],
    A = 36,
    J = 12;
  const pt = (x) => {
    const y = Math.min(Q.length - 1.0001, x * (Q.length - 1)),
      i = y | 0,
      s = y - i,
      a = g(i - 1),
      b = g(i),
      d = g(i + 1),
      e = g(i + 2);
    return [0, 1, 2].map(
      (k) =>
        0.5 *
        (2 * b[k] +
          (d[k] - a[k]) * s +
          (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * s * s +
          (3 * b[k] - a[k] - 3 * d[k] + e[k]) * s ** 3),
    );
  };
  for (let i = 0; i <= A; i++) {
    const h = i / A,
      a = a0 + (a1 - a0) * h,
      q = pt(a),
      t = unit(sub(pt(Math.min(1, a + 0.01)), pt(Math.max(0, a - 0.01)))),
      w = unit(crossV(t, [1, 0, 0])),
      [x, y] = r(a),
      f = fi(h);
    for (let j = 0; j <= J; j++) {
      const o = Math.PI / 2 + ((j / J) * 2 - 1) * f;
      p.push(...P(...addV(addV(q, [1, 0, 0], Math.cos(o) * (x + 0.0006)), w, Math.sin(o) * (y + 0.0006))));
      uv.push(h, 1 - j / J);
      if (i < A && j < J) {
        const m = i * (J + 1) + j;
        ix.push(m, m + 1, m + J + 1, m + 1, m + J + 2, m + J + 1);
      }
    }
  }
  const o = buildGeometry(p, ix);
  o.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  return o;
}
let silverTex;
function silverBack() {
  if (silverTex) return silverTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#a4a8ad';
  x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#33363b';
  const L = 30,
    A = 24,
    s = 5,
    y = 52,
    f = (...a) => x.fillRect(...a),
    X = (i) => 150 + i * 50;
  f(X(0), y, L, s);
  f(X(0) + L / 2 - s / 2, y + 8, s, A - 8);
  for (const i of [1, 2]) [0, 0.5, 1].forEach((k) => f(X(i), y + k * (A - s), L, s));
  f(X(2), y, s, A / 2);
  f(X(2) + L - s, y + A / 2, s, A / 2);
  f(X(3), y, s, A);
  f(X(3), y + A - s, L, s);
  f(X(4), y, L, s);
  f(X(4), y + 9, s, A - 9);
  f(X(4) + L - s, y + 9, s, A - 9);
  f(X(4), y + 9, L, s);
  silverTex = new CanvasTexture(c);
  silverTex.colorSpace = SRGBColorSpace;
  silverTex.anisotropy = 8;
  silverTex.needsUpdate = true;
  return silverTex;
}
let glossTex;
/* glossy black back of the V4 connector: round button and small wordmark */
function glossBackV4() {
  if (glossTex) return glossTex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#07080a';
  x.fillRect(0, 0, 1024, 256);
  x.fillStyle = x.strokeStyle = '#d9dcdf';
  x.lineWidth = 4;
  x.beginPath();
  x.arc(430, 128, 13, 0, 7);
  x.stroke();
  const L = 20,
    A = 18,
    s = 4,
    y = 119,
    f = (...a) => x.fillRect(...a),
    X = (i) => 560 + i * 42;
  f(X(0), y, L, s);
  f(X(0) + L / 2 - s / 2, y + 6, s, A - 6);
  for (const i of [1, 2]) [0, 0.5, 1].forEach((k) => f(X(i), y + k * (A - s), L, s));
  f(X(2), y, s, A / 2);
  f(X(2) + L - s, y + A / 2, s, A / 2);
  f(X(3), y, s, A);
  f(X(3), y + A - s, L, s);
  f(X(4), y, L, s);
  f(X(4), y + 7, s, A - 7);
  f(X(4) + L - s, y + 7, s, A - 7);
  f(X(4), y + 7, L, s);
  glossTex = new CanvasTexture(c);
  glossTex.colorSpace = SRGBColorSpace;
  glossTex.anisotropy = 8;
  glossTex.needsUpdate = true;
  return glossTex;
}
/* handles: a line that leaves the inlet straight and drops slightly.
   drop = offset below the centre, n0 = start, length, ang = total bend */
const handleLine = (drop, n0, length, swing) => {
  const o = [[CU, CV + drop, n0]];
  let v = CV + drop,
    n = n0;
  for (let i = 0; i < 48; i++) {
    const h = (i + 0.5) / 48,
      a = swing * (h * h * (3 - 2 * h) * 0.6 + h * 0.4),
      d = length / 48;
    v -= Math.sin(a) * d;
    n += Math.cos(a) * d;
    if (i % 6 === 5) o.push([CU, v, n]);
  }
  return o;
};
const beyond = (Q, x) => {
  const m = Q.length - 1,
    t = unit(sub(Q[m], Q[m - 1]));
  return addV(Q[m], t, x);
};
const HANDLES = {
  wall: handleLine(0, 0.03, 0.18, 0.56),
  super4: handleLine(-0.016, 0.012, 0.262, 0.64),
  super3: [
    [CU, CV - 0.068, 0.11],
    [CU, CV - 0.092, 0.151],
    [CU, CV - 0.105, 0.172],
  ],
  super2: handleLine(-0.016, 0.028, 0.19, 0.64),
};
HANDLES.mobile = HANDLES.wall;
const ENDS = {};
for (const k in HANDLES) ENDS[k] = [beyond(HANDLES[k], 0.022), beyond(HANDLES[k], 1.022)];
/* open door: how far it swings and lifts on its gooseneck arm */
const SWING = 1.76,
  LIFT = [0.024, 0.03],
  toClosed = ([u, v, n]) => {
    const y = v - LIFT[0],
      z = n - LIFT[1],
      c = Math.cos(SWING),
      k = Math.sin(SWING);
    return [u, y * c - z * k, y * k + z * c];
  };
const mat = (c, r, m = 0, al = {}) =>
  new MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: 2, ...al });
/* builds the whole port on a car model and returns its controls; null when the door is missing */
export function mountPort(model, car) {
  const panelNode = model.getObjectByName('car_port_door');
  if (!panelNode) return null;
  const doorParts = panelNode.children.slice().map((part) => {
    part.updateMatrix();
    const source = part.geometry;
    const geometry = new BufferGeometry();
    geometry.setIndex(source.index);
    for (const name of ['position', 'normal']) {
      const from = source.attributes[name];
      const to = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i++)
        for (let j = 0; j < 3; j++) to[i * 3 + j] = from.getComponent(i, j);
      geometry.setAttribute(name, new BufferAttribute(to, 3));
    }
    geometry.applyMatrix4(part.matrix);
    part.visible = false;
    return { source: part, geometry };
  });
  if (!doorParts.length) return null;
  const bayOf = BAYS[car] ?? BAYS.model_y;
  useBay(bayOf);
  // the door keeps moving after another car may have been built: hold on to this one's frame
  const [origin, axis, up, outward] = [O, U, V, N];
  const ends = Object.fromEntries(
    Object.entries(ENDS).map(([type, points]) => [type, points.map((p) => P(...p))]),
  );
  const G = new Group();
  G.name = 'charge port';
  model.add(G);
  const label = mat(0xffffff, 0.12, 0, { map: glossBackV4() }),
    matte = mat(0x17181b, 0.62);
  const add = (p, g, m, om = true) => {
    const o = new Mesh(g, m);
    o.castShadow = om;
    o.receiveShadow = true;
    p.add(o);
    return o;
  };
  const black = mat(0x131417, 0.5),
    panel = mat(0x3b3d41, 0.62),
    insert = mat(0x55585d, 0.55),
    hole = mat(0x020203, 0.95),
    edge = mat(0x1d1f23, 0.45),
    gloss = mat(0x0b0c0e, 0.24),
    rubber = mat(0x111215, 0.42),
    brass = mat(0x8f9296, 0.35, 0.9),
    silver = mat(0xffffff, 0.42, 0.15, { map: silverBack() }),
    chrome = mat(0xb4b8bd, 0.28, 0.75),
    lamp = mat(0x000000, 0.4, 0, { emissive: 0x34d17b, emissiveIntensity: 2.2 });
  /* door: the real panel plus its inner face, on a hinge along the top edge */
  const hinge = new Group(),
    door = new Group();
  hinge.add(door);
  G.add(hinge);
  hinge.position.set(...O);
  door.position.set(...O.map((x) => -x));
  doorParts.forEach(({ source, geometry }) => {
    add(door, geometry, source.material).renderOrder = source.renderOrder;
  });
  const rim = bayOf.outline.map(UV),
    centre = [rim.reduce((s, q) => s + q[0], 0) / rim.length, rim.reduce((s, q) => s + q[1], 0) / rim.length],
    shrink = (q, k, n) => [centre[0] + (q[0] - centre[0]) * k, centre[1] + (q[1] - centre[1]) * k, q[2] + n];
  add(
    door,
    skin([rim.map((q) => shrink(q, 0.985, -0.0015)), rim.map((q) => shrink(q, 0.97, -0.008))], 2),
    edge,
  );
  add(
    door,
    skin([rim.map((q) => shrink(q, 0.8, -0.0082)), rim.map((q) => shrink(q, 0.76, -0.0105))], 2),
    black,
  );
  /* bay and panel */
  const bay = new Group();
  G.add(bay);
  const plugged = rim.map((q) => shrink(q, 0.955, 0).slice(0, 2));
  add(
    bay,
    skin(
      [
        rim.map((q) => shrink(q, 1.004, -0.001)),
        rim.map((q) => shrink(q, 0.985, -0.007)),
        atDepth(plugged, FP),
      ],
      0,
    ),
    edge,
    false,
  );
  add(bay, skin([union([plugged], FP), ccs(0.0012, FP), ccs(0, FP - 0.0012)], 0), panel, false);
  add(bay, skin([ccs(0, FP - 0.0012), ccs(0, FP - 0.017)], 2), hole, false);
  /* grey inserts with the contacts: 2 small on top, 3 in the middle, 2 below, then the two large DC ones */
  const insertPart = (q) => {
    const k = q.map(([u, v]) => [u, v]),
      m = [k.reduce((s, x) => s + x[0], 0) / k.length, k.reduce((s, x) => s + x[1], 0) / k.length],
      z = (f, n) => k.map(([u, v]) => [m[0] + (u - m[0]) * f, m[1] + (v - m[1]) * f, n]);
    add(bay, skin([z(1, FP - 0.017), z(1, FP - 0.0045), z(0.96, FP - 0.0035)], 2), insert, false);
  };
  insertPart(type2(0.0242));
  insertPart(dcPills(0.0112, 0.014));
  const opening = (u, v, r, b) => {
    add(bay, skin([circle(u, v, r, FP - 0.0032, 22)], 1), hole, false);
    add(
      bay,
      skin([circle(u, v, b, FP - 0.0034, 10), circle(u, v, b * 0.7, FP - 0.0026, 10)], 2),
      brass,
      false,
    );
  };
  [
    [-0.007, 0.0118, 0.0044],
    [0.007, 0.0118, 0.0044],
    [-0.0144, 0.0005, 0.0062],
    [0, 0.0005, 0.0062],
    [0.0144, 0.0005, 0.0062],
    [-0.0074, -0.0132, 0.0062],
    [0.0074, -0.0132, 0.0062],
  ].forEach(([x, y, r]) => opening(CU + x, CV + y, r, 0.001));
  for (const s of [-1, 1]) opening(CU + s * 0.0122, DV, 0.0104, 0.0018);
  /* status light on the panel */
  const TT = [
    [-0.0062, 0.005],
    [0, 0.0064],
    [0.0062, 0.005],
    [0.0054, 0.003],
    [0.0018, 0.0036],
    [0, -0.007],
    [-0.0018, 0.0036],
    [-0.0054, 0.003],
  ];
  add(
    bay,
    buildGeometry(
      TT.flatMap(([u, v]) => P(u + 0.004, v - 0.024, FP + 0.0004)),
      [0, 7, 6, 0, 6, 1, 1, 6, 4, 1, 4, 2, 2, 4, 3, 6, 5, 4],
    ),
    lamp,
    false,
  );
  /* gooseneck arm: turns with the door */
  const arm = add(
    hinge,
    tube(
      [
        [-0.04, -0.036, -0.016],
        [-0.04, -0.033, 0.01],
        [-0.04, -0.018, 0.032],
        [-0.04, 0.003, 0.047],
        [-0.04, 0.017, 0.061],
      ].map(toClosed),
      () => [0.0095, 0.0024],
      24,
      0.4,
    ),
    black,
  );
  arm.position.set(...O.map((x) => -x));
  /* connectors: only the one of the charger in use is visible */
  const connectors = new Group();
  G.add(connectors);
  const ac = new Group(),
    dc = new Group(),
    d3 = new Group(),
    d4 = new Group();
  [ac, dc, d3, d4].forEach((g) => connectors.add(g));
  const smooth = (a, x, y) => {
    const e = Math.min(1, Math.max(0, (a - x) / (y - x)));
    return e * e * (3 - 2 * e);
  };
  /* Type 2 of the Wall Connector and the Mobile Connector */
  add(
    ac,
    skin(
      [
        atDepth(type2(0.0262), -0.024),
        atDepth(type2(0.0262), 0.001),
        atDepth(type2(0.0325), 0.001),
        atDepth(type2(0.033), 0.004),
        atDepth(type2(0.0325), 0.036),
        atDepth(type2(0.03), 0.044),
        atDepth(type2(0.023), 0.052),
      ],
      2,
    ),
    gloss,
  );
  const QA = HANDLES.wall,
    RA = (a) => {
      const e = smooth(a, 0, 1);
      return [0.0236 - 0.0102 * (e * 0.6 + a * 0.4), 0.025 - 0.0116 * (e * 0.4 + a * 0.6)];
    };
  add(ac, tube(QA, RA, 32), rubber);
  const inlay = add(
      ac,
      inlayStrip(QA, RA, 0.07, 0.8, (h) => 0.98 * Math.sqrt(Math.max(0, 1 - h ** 3)) + 0.02),
      silver,
    ),
    darkInlay = add(
      ac,
      inlayStrip(QA, RA, 0.07, 0.8, (h) => 0.98 * Math.sqrt(Math.max(0, 1 - h ** 3)) + 0.02),
      label,
    );
  add(
    ac,
    tube([QA[7], QA[8], beyond(QA, 0.004)], (a) => [0.0158 - 0.0022 * a, 0.0166 - 0.0028 * a], 28),
    black,
  );
  /* European Supercharger V3 CCS2: black, arched handle with a triangular opening */
  const head = (g, m, f = 0) =>
    add(
      g,
      skin(
        [
          ccs(-0.0025, -0.026),
          ccs(-0.0025, 0.001),
          ccs(0.003, 0.001),
          ccs(0.0036, 0.004),
          ccs(0.0036, 0.016),
          ccs(0.001, 0.022),
          ccs(-0.006, 0.026),
        ],
        2,
      ),
      m,
    );
  head(d3, matte);
  /* solid body behind the two inlets, narrowing into the handle */
  const body = (v1, ru, rv, n1) =>
    skin(
      Array.from({ length: 13 }, (_, j) => {
        const h = j / 12,
          e = 1 - (1 - h) ** 1.45,
          x = 0.72 + 0.28 * h,
          m = (a, b) => a + (b - a) * e,
          z = (q) => Math.sign(q) * Math.abs(q) ** x;
        return Array.from({ length: 40 }, (_, i) => {
          const t = (2 * Math.PI * i) / 40;
          return [
            CU + m(0.0268, ru) * z(Math.cos(t)),
            m(-0.069, v1) + m(0.0475, rv) * z(Math.sin(t)),
            0.012 + (n1 - 0.012) * h,
          ];
        });
      }),
    );
  const Pv = (d, n) => [CU, CV + 0.03 - d, n],
    lerpList = (L, a) => {
      const y = Math.min(L.length - 1.0001, a * (L.length - 1)),
        i = y | 0;
      return L[i] + (L[i + 1] - L[i]) * (y - i);
    };
  add(
    d3,
    tube(
      [
        Pv(0.013, 0.01),
        Pv(0.012, 0.036),
        Pv(0.019, 0.062),
        Pv(0.036, 0.084),
        Pv(0.066, 0.11),
        Pv(0.096, 0.132),
        Pv(0.122, 0.15),
      ],
      (a) => [
        lerpList([0.0165, 0.015, 0.014, 0.014, 0.0142, 0.0152, 0.016], a),
        lerpList([0.013, 0.0112, 0.0108, 0.011, 0.0115, 0.014, 0.016], a),
      ],
      24,
      0.8,
    ),
    gloss,
  );
  add(d3, body(CV - 0.053, 0.0146, 0.014, 0.086), matte);
  add(
    d3,
    tube(
      [Pv(0.08, 0.074), Pv(0.085, 0.086), Pv(0.101, 0.108), Pv(0.115, 0.132), Pv(0.124, 0.151)],
      (a) => [
        lerpList([0.0145, 0.0142, 0.014, 0.0148, 0.0155], a),
        lerpList([0.013, 0.0132, 0.013, 0.014, 0.015], a),
      ],
      24,
    ),
    matte,
  );
  add(
    d3,
    tube([Pv(0.112, 0.138), Pv(0.122, 0.151), Pv(0.137, 0.175)], () => [0.0186, 0.0186], 24),
    matte,
  );
  /* Supercharger V4 CCS2: long slim body, glossy black back, matte collar */
  head(d4, matte);
  add(d4, body(CV - 0.026, 0.0255, 0.0265, 0.08), matte);
  const Q4 = HANDLES.super4,
    R4 = (a) => {
      const e = smooth(a, 0, 0.45);
      return [0.029 - 0.004 * e, 0.033 - 0.0085 * e];
    };
  add(d4, tube(Q4, R4, 36), matte);
  add(
    d4,
    inlayStrip(Q4, R4, 0.12, 0.9, (h) => 1.38 - 0.18 * (1 - smooth(h, 0, 0.12))),
    label,
  );
  add(
    d4,
    tube([addV(Q4[7], sub(Q4[8], Q4[7]), 0.3), Q4[8], beyond(Q4, 0.004)], () => [0.0262, 0.0258], 32),
    black,
  );
  /* first Superchargers (V2): single head with the two DC pins below, silver sides, ring at the end */
  add(
    dc,
    skin(
      [
        ccs(-0.0025, -0.026),
        ccs(-0.0025, 0.001),
        ccs(0.0035, 0.001),
        ccs(0.004, 0.004),
        ccs(0.0035, 0.034),
        ccs(0.0015, 0.04),
        ...[0.25, 0.5, 0.75, 1].map((h) => {
          const e = h * h * (3 - 2 * h);
          return ccs(0.0015, 0).map(([u, v], i) => {
            const t = (2 * Math.PI * (i + 0.5)) / NC;
            return [
              u + (CU + 0.024 * Math.cos(t) - u) * e,
              v + (CV - 0.02 + 0.026 * Math.sin(t) - v) * e,
              0.04 + 0.046 * h,
            ];
          });
        }),
      ],
      2,
    ),
    gloss,
  );
  const QD = HANDLES.super2,
    RD = (a) => {
      const e = smooth(a, 0, 0.85);
      return [0.029 - 0.0115 * e, 0.032 - 0.0145 * e];
    };
  add(dc, tube(QD, RD, 28), rubber);
  add(
    dc,
    inlayStrip(QD, RD, 0.36, 0.97, (h) => 0.35 + 0.95 * Math.sin(Math.PI * Math.min(1, 0.18 + h * 0.7))),
    chrome,
  );
  add(
    dc,
    tube([QD[8], beyond(QD, 0.014)], () => [0.019, 0.019], 24),
    chrome,
  );
  /* strain relief: from the tip of the handle the cable falls to the ground */
  for (const [g, k, x, y] of [
    [ac, 'wall', 0.0134, 0.0118],
    [dc, 'super2', 0.0178, 0.0184],
    [d3, 'super3', 0.018, 0.0184],
    [d4, 'super4', 0.02, 0.0184],
  ])
    add(
      g,
      tube(
        [HANDLES[k][HANDLES[k].length - 1], ENDS[k][0], beyond(HANDLES[k], 0.03)],
        (a) => {
          const h = x + (y - x) * a;
          return [h, h];
        },
        20,
      ),
      black,
    );
  /* door position: 0 closed, 1 open */
  const Q = hinge.quaternion,
    ax = hinge.position.clone().set(...axis);
  let q = 0,
    goal = 0,
    swing = 0;
  const pose = () => {
    const e = q * q * (3 - 2 * q);
    swing = e * SWING;
    Q.setFromAxisAngle(ax, swing * controls.direction);
    hinge.position.set(
      ...addV(
        origin,
        addV(
          outward.map((x) => x * LIFT[1]),
          up,
          LIFT[0],
        ),
        smooth(e, 0, 0.6),
      ),
    );
    bay.visible = arm.visible = e > 0.02;
    connectors.visible = controls.plugged && e > 0.55;
    controls.cables.forEach((c) => (c.visible = connectors.visible));
  };
  const controls = {
    group: G,
    /* where the cable starts behind each handle: [position, point further along its direction] */
    cableEnd: (type) => ends[type],
    direction: -1,
    plugged: false,
    /* cable meshes that appear together with the connector */
    cables: [],
    setState(open, { type = 'wall', color, instant = false } = {}) {
      controls.plugged = open;
      dc.visible = type === 'super2';
      d3.visible = type === 'super3';
      d4.visible = type === 'super4';
      ac.visible = !type.startsWith('super');
      inlay.visible = type === 'mobile';
      darkInlay.visible = !inlay.visible;
      if (color != null) lamp.emissive.set(color);
      goal = open ? 1 : 0;
      if (instant) q = goal;
      pose();
    },
    /* moves the door by dt seconds; false when it has arrived */
    step(dt) {
      if (q === goal) return false;
      q = goal > q ? Math.min(goal, q + dt / 0.9) : Math.max(goal, q - dt / 0.9);
      pose();
      return true;
    },
  };
  pose();
  return controls;
}
