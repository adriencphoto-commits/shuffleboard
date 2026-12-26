/* ============================================================
   DÉCOR : la longue table de shuffleboard d'un bistrot, ses palets
   chromés, le café et la sonnette. Tout est fabriqué par le code.
   Unités en mètres. y = 0 sur la planche ; le lanceur est du côté
   +z, la planche part de z = 0 et file vers -z.
   ============================================================ */
const H_TABLE = 0.78, RIGOLE = 0.085, CADRE = 0.042, FOND = -0.058, REBORD = 0.010; // rigole où tombent les palets, épaisseur du cadre
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const COL = { mint: '#f2c75c', rose: '#ff8579' };
/*@ENV@*/
const lisse = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/* ---------- textures ---------- */
function veines(w, h, A, B, o) { // bois : fibres le long de x
  return makeCanvas(w, h, g => {
    const im = g.createImageData(w, h), d = im.data, n = noiseGrid(256), F = o.fil || 200;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, onde = n(u * 3, v * 5, 3, 5) * o.onde + n(u * 9, v * 11, 9, 11) * 0.28;
      let t = 0.5 + 0.5 * Math.sin((v * o.cernes + onde) * 6.2832); t = 0.34 + 0.30 * t * t * o.force; t += (n(u * 14, v * F, 14, F) - 0.5) * 0.46 + (n(u * 2, v * 3, 2, 3) - 0.5) * 0.3; if (n(u * 30, v * 250, 30, 250) > 0.88) t -= 0.18 * o.pores;
      t = clamp(t, 0, 1); const q = (y * w + x) * 4; for (let k = 0; k < 3; k++) d[q + k] = A[k] + (B[k] - A[k]) * t; d[q + 3] = 255;
    } g.putImageData(im, 0, 0);
  });
}
const texBois = (scene, nom, c) => { const t = texFrom(scene, nom, c.width, c.height, g => g.drawImage(c, 0, 0)); t.wrapU = t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE; return t; };

/* ---------- formes ---------- */
// oriente chaque triangle d'après les normales données
function maille(scene, nom, pos, ind, nor, uv, col) {
  for (let i = 0; i < ind.length; i += 3) {
    const a = ind[i] * 3, b = ind[i + 1] * 3, c = ind[i + 2] * 3, ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[b], vy = pos[c + 1] - pos[b + 1], vz = pos[c + 2] - pos[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * (nor[a] + nor[b] + nor[c]) + y * (nor[a + 1] + nor[b + 1] + nor[c + 1]) + z * (nor[a + 2] + nor[b + 2] + nor[c + 2]) < 0) { const t = ind[i]; ind[i] = ind[i + 2]; ind[i + 2] = t; }
  }
  const m = new BABYLON.Mesh(nom, scene), v = new BABYLON.VertexData(); v.positions = pos; v.indices = ind; v.normals = nor; v.uvs = uv || new Array(pos.length / 3 * 2).fill(0); if (col) v.colors = col; v.applyToMesh(m); m.isPickable = false; return m;
}
const lin = h => { const c = BABYLON.Color3.FromHexString(h).toLinearSpace(); return [c.r, c.g, c.b]; };
/* Tournage : sections lissées [rayon, hauteur], arête vive entre deux sections.
   Les creux du profil sont assombris, comme la patine d'une vraie pièce. */
const alleger = (L, e) => { if (L.length < 3) return L; const a = L[0], b = L[L.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; let m = 0, k = 0; for (let i = 1; i + 1 < L.length; i++) { const d = Math.abs((L[i][0] - a[0]) * dy - (L[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m > e ? [...alleger(L.slice(0, k + 1), e).slice(0, -1), ...alleger(L.slice(k), e)] : [a, b]; };
function tourner(scene, nom, sections, o = {}) {
  const N = o.tour || 30, pas = o.pas || 4, pos = [], nor = [], uv = [], col = [], ind = [], pts = [], k = o.k || 0.001; let haut = 0;
  for (const s of sections) { const L = [], P = s.map(q => [q[0] * k, q[1] * k]), c = s.find(q => q[2]), teinte = c && c[2]; if (s.length < 3 || o.droit) L.push(...P); else for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < pas; t++) { const x = t / pas; L.push([0, 1].map(q => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } if (i + 2 === P.length) L.push(d); }
    const V = o.plie ? L : alleger(L, 0.000035), av = pts.length && pts[pts.length - 1].L; if (av && !o.troue) { const f = av[av.length - 1], g = V[0]; if (Math.hypot(f[0] - g[0], f[1] - g[1]) > 2e-5) pts.push({ L: [f, g], teinte: pts[pts.length - 1].teinte }); } pts.push({ L: V, teinte }); }
  const plat = pts.flatMap(q => q.L), creux = (r, y) => { let m = 0; for (const q of plat) { const d = Math.abs(q[1] - y); if (d < 0.004) m = Math.max(m, (q[0] - r) * (1 - d / 0.004)); } return 1 - clamp(m * 190, 0, 0.55); };
  for (const { L, teinte } of pts) {
    const o0 = pos.length / 3, T = teinte ? lin(teinte) : [1, 1, 1];
    L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; haut += Math.hypot(b[0] - a[0], b[1] - a[1]) / 2; const A = o.patine === 0 ? 1 : creux(q[0], q[1]);
      for (let j = 0; j <= N; j++) { const t = j / N * 6.283185, c = Math.cos(t), s = Math.sin(t); let r = Math.max(0, q[0]), y = q[1]; if (o.plie) [r, y] = o.plie(r, y, t); pos.push(c * r, y, s * r); nor.push(c * nx, ny, s * nx); uv.push(haut * 5.5, j / N); col.push(T[0] * A, T[1] * A, T[2] * A, 1); } });
    for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < N; j++) { const a = o0 + i * (N + 1) + j, b = a + N + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  return maille(scene, nom, pos, ind, nor, uv, col);
}
/* Sculpture : surface d'un champ de distances (négatif dedans). */
function sculpter(scene, nom, f, A, Z, pas, o = {}) {
  const n = [0, 1, 2].map(i => Math.ceil((Z[i] - A[i]) / pas) + 1), [X, Y, W] = n, V = new Float32Array(X * Y * W), id = new Int32Array(X * Y * W).fill(-1), at = (i, j, k) => (k * Y + j) * X + i, pos = [], nor = [], col = [], uv = [], ind = [];
  for (let k = 0; k < W; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) V[at(i, j, k)] = f(A[0] + i * pas, A[1] + j * pas, A[2] + k * pas);
  const e = pas * 0.35, G = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k + 1 < W; k++) for (let j = 0; j + 1 < Y; j++) for (let i = 0; i + 1 < X; i++) {
    let m = 0; const v = C.map((c, q) => { const t = V[at(i + c[0], j + c[1], k + c[2])]; if (t < 0) m |= 1 << q; return t; }); if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; c++; }
    x = A[0] + (i + x / c) * pas; y = A[1] + (j + y / c) * pas; z = A[2] + (k + z / c) * pas; let g; for (let t = 0; t < 2; t++) { g = G(x, y, z); const d = clamp(f(x, y, z) / Math.max(0.5, g[3]), -pas * 0.6, pas * 0.6); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } g = G(x, y, z);
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(g[0], g[1], g[2]); const q = o.creux || 0.0025, a = o.patine === 0 ? 1 : clamp(0.45 + 0.55 * f(x + g[0] * q, y + g[1] * q, z + g[2] * q) / q, 0.42, 1), T = o.teinte ? o.teinte(x, y, z) : [1, 1, 1]; col.push(T[0] * a, T[1] * a, T[2] * a, 1); uv.push(y * 5.5, (x + z) * 9);
  }
  for (let k = 1; k + 1 < W; k++) for (let j = 1; j + 1 < Y; j++) for (let i = 1; i + 1 < X; i++) { const v = V[at(i, j, k)] < 0; for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { if (v === V[at(i + a, j + b, k + c)] < 0) continue; const q = a ? [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]] : b ? [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] : [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], p = q.map(t => id[at(i - t[0], j - t[1], k - t[2])]); if (p.some(t => t < 0)) continue; ind.push(p[0], p[1], p[2], p[0], p[2], p[3]); } }
  return maille(scene, nom, pos, ind, nor, uv, col);
}
const sUnion = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const capsule = (x, y, z, a, b, r0, r1) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], p = [x - a[0], y - a[1], z - a[2]], t = clamp((p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]), 0, 1); return Math.hypot(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t) - (r0 + (r1 - r0) * t); };
const oeuf = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], l = Math.hypot(a, b, d); return (l - 1) * Math.min(r[0], r[1], r[2]); };
/* Plaque à coins ronds : profil [retrait, hauteur] par sections, dessus plat. */
function plaque(scene, nom, w, d, rc, sections, o = {}) {
  const pos = [], nor = [], uv = [], ind = [], C = [], n = 8, U = o.uv || ((x, y, z, nx, ny) => Math.abs(ny) > 0.7 ? [x / 0.6, z / 0.6] : [(x + z) / 0.6, y / 0.6]);
  for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1; C.push([sx * (w / 2 - rc), sz * (d / 2 - rc), Math.cos(a), Math.sin(a)]); }
  const R = C.length, pt = (c, e, y) => [c[0] + c[2] * (rc - e), y, c[1] + c[3] * (rc - e)];
  for (const s of sections) { const o0 = pos.length / 3; s.forEach((q, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; let nx = b[1] - a[1], ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(c[2] * nx, ny, c[3] * nx); uv.push(...U(p[0], p[1], p[2], nx, ny)); } }); for (let i = 0; i + 1 < s.length; i++) for (let j = 0; j < R; j++) { const a = o0 + i * (R + 1) + j, b = a + R + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } }
  const cap = (q, ny) => { const o0 = pos.length / 3; pos.push(0, q[1], 0); nor.push(0, ny, 0); uv.push(...U(0, q[1], 0, 0, ny)); for (const c of [...C, C[0]]) { const p = pt(c, q[0], q[1]); pos.push(...p); nor.push(0, ny, 0); uv.push(...U(p[0], p[1], p[2], 0, ny)); } for (let j = 0; j < R; j++) ind.push(o0, o0 + 1 + j, o0 + 2 + j); };
  const L = sections[sections.length - 1]; if (!o.sansDessus) cap(L[L.length - 1], 1); if (o.dessous) cap(sections[0][0], -1); return maille(scene, nom, pos, ind, nor, uv);
}
// tige à section ovale le long d'une courbe : [x, y, z, rayon, aplati]
function tige(scene, nom, P, tour = 12) {
  const L = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let t = 0; t < 6; t++) { const x = t / 6; L.push(b.map((_, q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * x + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * x * x + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * x * x * x))); } } L.push(P[P.length - 1]);
  const pos = [], nor = [], ind = [], B = BABYLON.Vector3; L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], T = new B(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), S = B.Cross(T, Math.abs(T.x) > 0.9 ? B.Up() : B.Right()).normalize(), U = B.Cross(S, T); for (let j = 0; j <= tour; j++) { const t = j / tour * 6.283185, c = Math.cos(t), s = Math.sin(t) * (q[4] || 1), n = S.scale(c).add(U.scale(s)); pos.push(q[0] + n.x * q[3], q[1] + n.y * q[3], q[2] + n.z * q[3]); const m = n.normalize(); nor.push(m.x, m.y, m.z); } });
  for (let i = 0; i + 1 < L.length; i++) for (let j = 0; j < tour; j++) { const a = i * (tour + 1) + j, b = a + tour + 1; ind.push(a, b, a + 1, a + 1, b, b + 1); } return maille(scene, nom, pos, ind, nor);
}

/* ---------- le palet : corps chromé, capuchon rouge à étoile ou bleu à cercle ---------- */
const EQUIPE = [{ hex: '#b3262e', nom: 'Rouge' }, { hex: '#1f57b8', nom: 'Bleu' }];
function fabriquerPalet(scene, pbr, chrome) {
  const corps = tourner(scene, 'palet', [[[0, 0], [25.2, 0]], [[25.2, 0], [27.6, 0.5], [29.0, 2.2]], [[29.0, 2.2], [29.4, 3.2], [29.4, 8.4], [29.0, 9.4]], [[28.2, 9.8], [28.2, 11.2]], [[29.0, 11.6], [29.4, 12.6], [29.0, 14.4], [27.2, 16.6], [24.6, 17.6]], [[24.6, 17.6], [23.4, 17.6], [22.8, 16.8]]], { tour: 56, patine: 0 });
  corps.material = chrome; corps.isVisible = false; corps.receiveShadows = true;
  const caps = EQUIPE.map((e, k) => {
    const t = texFrom(scene, 'cap' + k, 256, 256, (g, w) => {
      g.fillStyle = e.hex; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.strokeStyle = g.fillStyle = '#f4ecd8'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 100, 0, 7); g.stroke();
      if (k) { g.lineWidth = 17; g.beginPath(); g.arc(0, 0, 48, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill(); } else { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28318 - Math.PI / 2, r = i % 2 ? 28 : 70; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
    });
    const m = tourner(scene, 'capuchon' + k, [[[22.8, 16.6], [22.8, 19.2]], [[22.8, 19.2], [21.8, 21.0], [19.6, 21.5]], [[19.6, 21.5], [15, 20.9], [8, 20.3], [0, 20.1]]], { tour: 48, patine: 0 }), p = m.getVerticesData('position'), u = m.getVerticesData('uv');
    for (let i = 0; i < p.length / 3; i++) { u[i * 2] = 0.5 + p[i * 3] / 0.050; u[i * 2 + 1] = 0.5 - p[i * 3 + 2] / 0.050; } m.setVerticesData('uv', u); m.material = pbr('capuchon' + k, '#ffffff', 0, 0.24, t); m.isVisible = false; m.receiveShadows = true; return m;
  });
  return { corps, caps };
}

/* ---------- le décor complet ---------- */
function buildTable(scene) {
  const B = BABYLON, MB = B.MeshBuilder, C3 = B.Color3, root = new B.TransformNode('shuffleboard', scene), top = new B.TransformNode('plateau', scene); top.parent = root; top.position.y = H_TABLE;
  const pbr = (n, col, metal, rough, tex) => { const m = new B.PBRMaterial(n, scene); m.albedoColor = C3.FromHexString(col).toLinearSpace(); m.metallic = metal; m.roughness = rough; if (tex) m.albedoTexture = tex; m.maxSimultaneousLights = 2; return m; };
  const poser = (m, mat, par, x = 0, y = 0, z = 0) => { m.material = mat; m.parent = par; m.position.set(x, y, z); m.isPickable = false; return m; };
  const uni = m => { m.setVerticesData('color', new Array(m.getTotalVertices() * 4).fill(1)); return m; }, fondre = L => { L.forEach(uni); const m = B.Mesh.MergeMeshes(L, true, true); m.isPickable = false; return m; };
  // bois : érable lamellé pour la planche, acajou pour le meuble
  const acajou = veines(512, 512, [58, 22, 12], [128, 58, 32], { onde: 1.4, cernes: 11, force: 1, pores: 1 }), erable = veines(512, 512, [206, 160, 100], [240, 204, 148], { onde: 1.0, cernes: 7, force: 0.7, pores: 0.35 });
  const mAcajou = pbr('acajou', '#ffffff', 0, 0.26, texBois(scene, 'acajou', acajou));
  const tPlanche = texFrom(scene, 'planche', 1024, 1024, (g, w) => { // lattes de 32 mm au fil décalé, u dans le sens de la longueur ; un voile de poudre de cire
    const n = 14, h = w / n; for (let i = 0; i < n; i++) { const a = Math.random() * w, k = 0.55 + Math.random() * 0.35; for (const x of [a - w, a]) g.drawImage(erable, 0, Math.random() * 380, 512, 60, x, i * h, w, h); g.fillStyle = Math.random() < 0.5 ? `rgba(90,44,10,${(1 - k) * 0.38})` : `rgba(255,236,190,${(1 - k) * 0.30})`; g.fillRect(0, i * h, w, h); g.fillStyle = 'rgba(70,34,10,.42)'; g.fillRect(0, i * h, w, 1.3); }
    for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(255,250,236,${0.10 + Math.random() * 0.25})`; const r = 0.6 + Math.random() * 1.1; g.fillRect(Math.random() * w, Math.random() * w, r, r); }
  }); tPlanche.wrapU = tPlanche.wrapV = B.Texture.WRAP_ADDRESSMODE; tPlanche.anisotropicFilteringLevel = 16;
  const mPlanche = pbr('planche', '#ffffff', 0, 0.20, tPlanche), tFeutre = texFrom(scene, 'feutre', 256, 256, (g, w) => { g.fillStyle = '#17442f'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(150,200,165,.10)'; g.fillRect(Math.random() * w, Math.random() * w, 2, 1); } }); tFeutre.wrapU = tFeutre.wrapV = B.Texture.WRAP_ADDRESSMODE;
  const mFeutre = pbr('feutre', '#ffffff', 0, 0.95, tFeutre), mLaiton = pbr('laiton', '#d9a441', 1, 0.22), mChrome = pbr('chrome', '#f2f3f5', 1, 0.10), mFonte = pbr('fonte', '#191b1c', 0.35, 0.46), mNoir = pbr('noir', '#141416', 0, 0.4), mPorc = pbr('porcelaine', '#f4f1ea', 0, 0.12), mCafe = pbr('cafe', '#ffffff', 0, 0.16), mEmail = pbr('email', '#133a2b', 0, 0.2), mBlanc = pbr('blanc', '#f4ecd8', 0, 0.35);
  for (const m of [mLaiton, mChrome, mPorc]) m.enableSpecularAntiAliasing = true;
  const lum = (n, hex, a, tex) => { const m = new B.StandardMaterial(n, scene); m.disableLighting = true; m.emissiveColor = C3.FromHexString(hex); m.alpha = a; m.zOffset = -3; m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); if (tex) { m.opacityTexture = tex; tex.hasAlpha = true; } return m; };
  const radial = (name, r0, a) => texFrom(scene, name, 128, 128, (g, w) => { g.clearRect(0, 0, w, w); const q = g.createRadialGradient(64, 64, r0, 64, 64, 63); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); });
  const soft = (name, tex) => { const m = new B.StandardMaterial(name, scene); m.diffuseTexture = tex; tex.hasAlpha = true; m.useAlphaFromDiffuseTexture = true; m.disableLighting = true; m.emissiveColor = C3.Black(); m.diffuseColor = C3.Black(); m.specularColor = C3.Black(); m.zOffset = -2; m.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); return m; };

  /* Le marquage : filets, zones 1 2 3 et 4 au bord, dessinés pour chaque longueur. */
  const encre = 'rgba(44,20,8,.92)', vert = '#16452f';
  const marquage = (nom, w, l, dessin) => { const k = Math.min(2048 / l, 2048 / w, 2200), t = new B.DynamicTexture(nom, { width: Math.round(w * k), height: Math.round(l * k) }, scene, true); t.hasAlpha = true; t.anisotropicFilteringLevel = 16; const g = t.getContext(); g.clearRect(0, 0, w * k, l * k); g.translate(0, l * k); g.scale(k, -k); dessin(g, w, l); g.setTransform(1, 0, 0, 1, 0, 0); t.update(); const m = pbr(nom, '#ffffff', 0, 0.20, t); m.redessiner = () => { g.clearRect(0, 0, w * k, l * k); g.translate(0, l * k); g.scale(k, -k); dessin(g, w, l); g.setTransform(1, 0, 0, 1, 0, 0); t.update(); }; m.useAlphaFromAlbedoTexture = true; m.transparencyMode = 2; m.zOffset = -1; return m; };
  const chiffre = (g, s, x, y, h, c = encre) => { g.save(); g.translate(x, y); g.scale(h / 100, h / 100); g.font = '400 100px "Abril Fatface", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, 0, 4); g.restore(); };
  function dessineBout(g, w, l, F) { // y = 0 : le bord du bout
    const Z = 0.152; g.fillStyle = 'rgba(22,69,47,.13)'; g.fillRect(0, 0, w, Z); g.fillStyle = 'rgba(179,38,46,.10)'; g.fillRect(0, Z, w, Z);
    g.fillStyle = encre; for (const y of [Z, 2 * Z]) g.fillRect(0, y - 0.0015, w, 0.003); g.fillStyle = 'rgba(179,38,46,.95)'; g.fillRect(0, F.ligne - 0.0025, w, 0.005); g.fillStyle = 'rgba(44,20,8,.5)'; g.fillRect(0, F.ligne + 0.006, w, 0.0012);
    chiffre(g, '3', w / 2, Z / 2 + 0.004, 0.105); chiffre(g, '2', w / 2, Z * 1.5, 0.105); chiffre(g, '1', w / 2, (2 * Z + F.ligne) / 2, Math.min(0.105 + (F.ligne - 0.8) * 0.08, 0.17));
    g.strokeStyle = 'rgba(44,20,8,.55)'; g.lineWidth = 0.0014; for (const s of [-1, 1]) for (const y of [Z / 2, Z * 1.5]) { g.beginPath(); g.moveTo(w / 2 + s * 0.055, y); g.lineTo(w / 2 + s * (w / 2 - 0.03), y); g.stroke(); g.save(); g.translate(w / 2 + s * (w / 4 + 0.012), y); g.rotate(Math.PI / 4); g.fillStyle = encre; g.fillRect(-0.005, -0.005, 0.01, 0.01); g.restore(); }
  }
  function dessineDepart(g, w, l) { // y = 0 : la ligne de lancer
    g.fillStyle = encre; g.fillRect(0, 0.004, w, 0.0035); g.fillRect(0, 0.011, w, 0.0012); g.save(); g.translate(w / 2, l * 0.60); g.strokeStyle = vert; g.lineWidth = 0.0022; g.beginPath(); g.ellipse(0, 0, 0.118, 0.058, 0, 0, 7); g.stroke(); g.lineWidth = 0.0009; g.beginPath(); g.ellipse(0, 0, 0.112, 0.052, 0, 0, 7); g.stroke(); g.restore(); chiffre(g, 'Ludaro', w / 2, l * 0.60 - 0.009, 0.040, vert);
    g.save(); g.translate(w / 2, l * 0.60 + 0.025); g.scale(0.0002, 0.0002); g.font = '500 78px Jost, Georgia, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = vert; g.fillText('LAB', 0, 0); g.restore();
  }

  /* La table, refaite quand on change de longueur. */
  let corps = null, F = null, fixes = []; const meuble = new B.TransformNode('meuble', scene); meuble.parent = top;
  const boiteUV = (x, y, z, nx, ny) => Math.abs(ny) > 0.7 ? [z / 0.9, x / 0.5] : Math.abs(nx) > 0.7 ? [z / 0.9, y / 0.5] : [x / 0.9, y / 0.5];
  const poutre = (nom, w, d, y0, y1, e = 0.004, uv = boiteUV) => plaque(scene, nom, w, d, Math.min(0.007, w / 3, d / 3), [[[e, y0], [0, y0 + e]], [[0, y0 + e], [0, y1 - e]], [[0, y1 - e], [e * 0.3, y1 - e * 0.3], [e, y1]]], { uv, dessous: true });
  function construire(f) {
    F = f; if (corps) { corps.getChildMeshes(false).forEach(m => { if (m.material && m.material.jetable) { m.material.albedoTexture && m.material.albedoTexture.dispose(); m.material.dispose(); } m.dispose(); }); corps.dispose(); }
    corps = new B.TransformNode('corps', scene); corps.parent = meuble; const { L, W } = F, zc = -L / 2, wi = W + 2 * RIGOLE, li = L + 2 * RIGOLE, we = wi + 2 * CADRE, le = li + 2 * CADRE, bas = -0.215;
    const uvP = (x, y, z, nx, ny) => Math.abs(ny) > 0.7 ? [z / 0.62, x / 0.45] : Math.abs(nx) > 0.7 ? [z / 0.62, y / 0.45] : [x / 0.45, y / 0.45];
    const planche = poser(plaque(scene, 'planche', W, L, 0.004, [[[0, FOND - 0.01], [0, -0.0022]], [[0, -0.0022], [0.0007, -0.0007], [0.0022, 0]]], { uv: uvP }), mPlanche, corps, 0, 0, zc); planche.receiveShadows = true;
    const fond = poser(MB.CreateGround('rigole', { width: wi, height: li }, scene), mFeutre, corps, 0, FOND, zc); fond.receiveShadows = true; { const p = fond.getVerticesData('position'), u = []; for (let i = 0; i < p.length; i += 3) u.push(p[i] / 0.2, p[i + 2] / 0.2); fond.setVerticesData('uv', u); }
    const M = []; for (const s of [-1, 1]) { const a = poutre('long', CADRE, le, bas, REBORD); a.position.set(s * (wi + CADRE) / 2, 0, zc); M.push(a); const b = poutre('bout', wi + 0.004, CADRE, bas, REBORD); b.position.set(0, 0, zc + s * (li + CADRE) / 2); M.push(b); }
    { const d = plaque(scene, 'dessous', wi, li, 0.004, [[[0, FOND - 0.03], [0, FOND - 0.012]]], { uv: boiteUV, dessous: true }); d.position.set(0, 0, zc); M.push(d); } const bois = poser(fondre(M), mAcajou, corps); bois.receiveShadows = true;
    // joncs de laiton et coins
    { const J = []; for (const y of [-0.045, -0.178]) for (const s of [-1, 1]) { const a = MB.CreateBox('j', { width: 0.004, height: 0.005, depth: le - 0.02 }, scene); a.position.set(s * (we / 2), y, zc); J.push(a); const b = MB.CreateBox('j', { width: we - 0.02, height: 0.005, depth: 0.004 }, scene); b.position.set(0, y, zc + s * le / 2); J.push(b); }
      for (const s of [-1, 1]) for (const q of [-1, 1]) { const c = plaque(scene, 'coin', 0.052, 0.052, 0.009, [[[0.004, bas + 0.002], [0, bas + 0.006], [0, REBORD + 0.0012], [0.003, REBORD + 0.0035]]]); c.position.set(s * (we / 2 - 0.0245), 0, zc + q * (le / 2 - 0.0245)); J.push(c); } poser(fondre(J), mLaiton, corps); }
    // marquage
    const jet = m => { m.jetable = true; return m; }, lb = F.ligne + 0.02, bout = poser(MB.CreateGround('bout', { width: W - 0.004, height: lb }, scene), jet(marquage('mBout', W - 0.004, lb, (g, w, l) => dessineBout(g, w, l, F))), corps, 0, 0.0003, -L + lb / 2), dep = poser(MB.CreateGround('depart', { width: W - 0.004, height: 0.70 }, scene), jet(marquage('mDepart', W - 0.004, 0.70, dessineDepart)), corps, 0, 0.0003, -0.70 / 2); bout.receiveShadows = dep.receiveShadows = true;
    // piètements de fonte : deux colonnes et leurs pieds galbés
    { const n = L > 5 ? 4 : L > 3 ? 3 : 2, fz = [], G = []; for (let i = 0; i < n; i++) fz.push(-L * (0.14 + 0.72 * i / (n - 1)));
      for (const z of fz) { for (const s of [-1, 1]) {
          const c = tourner(scene, 'colonne', [[[22, 60], [30, 80], [34, 107], [24, 143], [17, 175]], [[25, 177], [27, 183], [25, 189]], [[16, 191], [15, 255], [18, 345], [20, 395]], [[29, 397], [32, 405], [29, 413]], [[21, 415], [23, 450], [40, 500], [62, 545]], [[62, 545], [64, 556], [60, 566]]], { tour: 22, patine: 0 }); c.position.set(s * 0.15, -H_TABLE, z); G.push(c);
          G.push(tige(scene, 'pied', [[s * 0.15, -H_TABLE + 0.095, z, 0.021, 0.8], [s * 0.205, -H_TABLE + 0.112, z, 0.020, 0.75], [s * 0.262, -H_TABLE + 0.085, z, 0.018, 0.75], [s * 0.300, -H_TABLE + 0.040, z, 0.016, 0.8], [s * 0.345, -H_TABLE + 0.022, z, 0.015, 0.8]], 12)); const p = tourner(scene, 'patin', [[[0, 0], [20, 0]], [[20, 0], [22, 5], [18, 13]], [[18, 13], [0, 14]]], { tour: 18, patine: 0 }); p.position.set(s * 0.345, -H_TABLE, z); G.push(p); }
        G.push(tige(scene, 'entre', [[-0.15, -0.60, z, 0.010], [-0.07, -0.575, z, 0.011], [0, -0.60, z, 0.013], [0.07, -0.575, z, 0.011], [0.15, -0.60, z, 0.010]])); const b = MB.CreateBox('traverse', { width: we - 0.10, height: 0.022, depth: 0.085 }, scene); b.position.set(0, bas - 0.010, z); G.push(b); }
      poser(fondre(G), mFonte, corps); }
    const solT = texFrom(scene, 'ombreSol', 128, 512, (g, w, h) => { g.clearRect(0, 0, w, h); g.shadowColor = 'rgba(0,0,0,.62)'; g.shadowBlur = 30; g.shadowOffsetX = 1000; g.fillStyle = '#000'; g.fillRect(-1000 + 34, 34, w - 68, h - 68); }); { const m = soft('ombreSol', solT); m.jetable = true; m.albedoTexture = solT; poser(MB.CreateGround('ombreSol', { width: we + 0.5, height: le + 0.5 }, scene), m, corps, 0, -H_TABLE + 0.004, zc); }
    for (const [n, x, z] of [[tabG, -(we / 2 + 0.058), 0.02], [tabD, we / 2 + 0.066, 0.02]]) n.position.set(x, -0.030, z);
    decorer(); fixes = [...meuble.getChildMeshes(false), ...tabG.getChildMeshes(false), ...tabD.getChildMeshes(false)].filter(m => m !== bouton);
  }

  // deux tablettes près du lanceur : la sonnette à gauche, le café à droite
  const tablette = (nom, r, s) => { const n = new B.TransformNode(nom, scene); n.parent = top; const d = poser(tourner(scene, 'rond', [[[0, -14], [r - 6, -14]], [[r - 6, -14], [r, -10], [r, -4], [r - 3, 0]], [[r - 3, 0], [0, 0]]], { tour: 40, patine: 0 }), mAcajou, n); d.receiveShadows = true; poser(tige(scene, 'console', [[-s * r / 1000 * 0.95, -0.085, 0, 0.005], [-s * r / 1000 * 0.75, -0.05, 0, 0.005], [-s * r / 1000 * 0.2, -0.020, 0, 0.005], [s * r / 1000 * 0.3, -0.016, 0, 0.004]]), mLaiton, n); return n; };
  const tabG = tablette('tabG', 60, -1), tabD = tablette('tabD', 68, 1), casters = [];
  { const V = '#1b5a38', L = [tourner(scene, 'soucoupe', [[[0, 1], [22, 1], [24, 0], [28, 2], [44, 7], [57, 11.5]], [[57, 11.5], [57.6, 12.4], [56.6, 13]], [[56.6, 13, V], [53.5, 12, V]], [[53.5, 12], [42, 8.5], [28, 4.6], [0, 4.2]]], { tour: 40, patine: 0 }), tourner(scene, 'tasse', [[[17, 4.4], [18, 4], [19, 6]], [[19, 6], [25, 13], [29, 26], [31, 40], [31.8, 47.5]], [[31.8, 47.5, V], [32.4, 53, V]], [[32.4, 53], [32, 54.4], [30.9, 53.8]], [[30.9, 53.8], [30, 42], [28.4, 34]]], { tour: 40, patine: 0 }), uni(tige(scene, 'anse', [[0.0285, 0.046, 0, 0.0034], [0.041, 0.0485, 0, 0.0036], [0.0475, 0.039, 0, 0.0036], [0.0415, 0.028, 0, 0.0036], [0.0275, 0.0225, 0, 0.0034]], 10))];
    const m = B.Mesh.MergeMeshes(L, true, true); poser(m, mPorc, tabD); m.rotation.y = 0.7; poser(tourner(scene, 'creme', [[[30.4, 46, '#3a1a08'], [27, 45.5]], [[27, 45.5, '#8a5222'], [16, 45.4]], [[16, 45.4, '#6b3a14'], [0, 45.4]]], { tour: 32, patine: 0 }), mCafe, tabD); poser(tige(scene, 'cuillere', [[-0.047, 0.0135, 0.004, 0.0016, 1.6], [-0.030, 0.0118, 0.022, 0.0014], [-0.004, 0.0128, 0.040, 0.0014], [0.018, 0.0135, 0.046, 0.0020, 2.2], [0.030, 0.0138, 0.046, 0.0056, 0.5], [0.040, 0.0140, 0.043, 0.0016]], 10), mChrome, tabD); }
  { poser(tourner(scene, 'base', [[[0, 0], [37, 0]], [[37, 0], [38, 2], [37, 6], [33, 9]], [[33, 9], [0, 11]]], { tour: 36, patine: 0 }), mNoir, tabG); poser(tourner(scene, 'timbre', [[[31, 11], [32, 11.6], [31.4, 16], [27, 26], [17, 33.6], [6, 36], [0, 36.4]]], { tour: 40, patine: 0, pas: 6 }), mLaiton, tabG); }
  const bouton = poser(tourner(scene, 'bouton', [[[2.2, 0], [2.2, 6]], [[2.2, 6], [5.6, 6.6], [6, 8.4], [4.8, 10], [0, 10.6]]], { tour: 20, patine: 0 }), mLaiton, tabG, 0, 0.0362, 0);

  /* La salle, hors AR : carrelage de ciment, suspensions, tabourets. */
  const floor = new B.TransformNode('salle', scene); floor.parent = root; let salle = null;
  const carT = texFrom(scene, 'carrelage', 512, 512, (g, w) => { const n = 4, c = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.save(); g.translate(i * c + c / 2, j * c + c / 2); const k = Math.random() * 10 - 5, r = (a, b, d) => `rgb(${a + k},${b + k},${d + k})`; g.fillStyle = r(112, 101, 83); g.fillRect(-c / 2, -c / 2, c, c);
    for (let q = 0; q < 4; q++) { g.rotate(Math.PI / 2); g.fillStyle = r(27, 53, 44); g.beginPath(); g.moveTo(-c / 2, -c / 2); g.lineTo(-c / 2 + c * 0.40, -c / 2); g.arc(-c / 2, -c / 2, c * 0.40, 0, Math.PI / 2); g.closePath(); g.fill(); g.fillStyle = r(122, 112, 94); g.beginPath(); g.moveTo(-c / 2, -c / 2); g.arc(-c / 2, -c / 2, c * 0.27, 0, Math.PI / 2); g.closePath(); g.fill(); g.fillStyle = r(96, 42, 30); g.beginPath(); g.moveTo(-c / 2, -c / 2); g.arc(-c / 2, -c / 2, c * 0.15, 0, Math.PI / 2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(c * 0.10, -c * 0.12, 0, -c * 0.27); g.quadraticCurveTo(-c * 0.10, -c * 0.12, 0, 0); g.fill(); }
    g.fillStyle = r(27, 53, 44); g.beginPath(); g.arc(0, 0, c * 0.06, 0, 7); g.fill(); g.strokeStyle = 'rgba(16,12,8,.7)'; g.lineWidth = 1.6; g.strokeRect(-c / 2, -c / 2, c, c); g.restore(); } }); carT.wrapU = carT.wrapV = B.Texture.WRAP_ADDRESSMODE; carT.anisotropicFilteringLevel = 16;
  const mCar = new B.StandardMaterial('carrelage', scene); mCar.disableLighting = true; mCar.emissiveTexture = carT; mCar.diffuseColor = C3.Black(); mCar.specularColor = C3.Black(); mCar.imageProcessingConfiguration = new B.ImageProcessingConfiguration();
  const mAmpoule = lum('ampoule', '#fff0c8', 1), tHalo = texFrom(scene, 'halo', 128, 128, (g, w) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,224,160,.55)'); q.addColorStop(0.35, 'rgba(255,214,140,.16)'); q.addColorStop(1, 'rgba(255,205,130,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }), mHalo = lum('halo', '#ffdc9a', 1, tHalo); mHalo.zOffset = 0; mHalo.disableDepthWrite = true;
  let lampes = null;
  function decorer() {
    if (salle) { salle.getChildMeshes(false).forEach(m => m.dispose()); salle.dispose(); } salle = new B.TransformNode('decor', scene); salle.parent = floor; const { L, W } = F, X = 2.7, z0 = 2.0, z1 = -L - 2.2, nx = 14, nz = Math.round((z0 - z1) * 3), pos = [], nor = [], uv = [], col = [], ind = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx * 2 - 1) * X, z = z0 + (z1 - z0) * j / nz, d = Math.hypot(x / X, z > 0 ? z / z0 : z < -L ? (z + L) / 2.2 : 0), a = Math.pow(clamp(1 - d, 0, 1), 0.8), sous = Math.abs(x) < W / 2 + 0.2 && z < 0.1 && z > -L - 0.1 ? 0.45 : 1; pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / 0.88, z / 0.88); const v = a * sous; col.push(0.082 + v * 0.95, 0.071 + v * 0.93, 0.059 + v * 0.86, a); if (i < nx && j < nz) { const o = j * (nx + 1) + i; ind.push(o, o + 1, o + nx + 1, o + 1, o + nx + 2, o + nx + 1); } }
    const s = maille(scene, 'carrelage', pos, ind, nor, uv, col); s.hasVertexAlpha = true; poser(s, mCar, salle, 0, 0.001, 0); s.alphaIndex = 0;
    lampes = new B.TransformNode('lampes', scene); lampes.parent = salle; const n = L > 5 ? 4 : L > 3 ? 3 : 2, E = [], I = [], C = [];
    for (let i = 0; i < n; i++) { const z = -L * ((i + 0.5) / n) - 0.12, y = H_TABLE + 0.80; const a = tourner(scene, 'abat', [[[17, 128], [24, 118], [30, 100]], [[30, 100], [62, 78], [118, 44], [158, 0]], [[158, 0], [160, -4], [157, -4]]], { tour: 40, patine: 0 }), b = tourner(scene, 'dedans', [[[156, -3], [116, 41], [60, 75], [20, 92]]], { tour: 40, patine: 0 }); a.position.set(0, y, z); b.position.set(0, y - 0.001, z); E.push(a); I.push(b);
      const f = MB.CreateCylinder('fil', { height: 1.6, diameter: 0.007, tessellation: 8 }, scene); f.position.set(0, y + 0.92, z); C.push(f); const o = poser(MB.CreateSphere('ampoule', { diameter: 0.074, segments: 12 }, scene), mAmpoule, lampes, 0, y + 0.018, z); o.isPickable = false; const h = poser(MB.CreatePlane('halo', { size: 0.62 }, scene), mHalo, lampes, 0, y - 0.02, z); h.billboardMode = 7; }
    poser(fondre(E), mEmail, lampes).material.backFaceCulling = false; const m = poser(fondre(I), mBlanc, lampes); mBlanc.emissiveColor = new C3(0.55, 0.42, 0.22); mBlanc.backFaceCulling = false; poser(fondre(C), mNoir, lampes);
    const T = [], P = []; for (const [x, z] of [[-W / 2 - 0.62, -L * 0.30], [-W / 2 - 0.70, -L * 0.62], [W / 2 + 0.66, -L * 0.78], ...(L > 5 ? [[W / 2 + 0.70, -L * 0.42], [-W / 2 - 0.66, -L * 0.88]] : [])]) { // tabourets
      const p = tourner(scene, 'pied', [[[0, 0], [175, 0]], [[175, 0], [178, 6], [150, 14], [40, 24], [24, 40]], [[24, 40], [21, 300], [21, 610], [42, 640]]], { tour: 30, patine: 0 }); p.position.set(x, 0, z); T.push(p); const c = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.28318; c.push([x + Math.cos(a) * 0.15, 0.24, z + Math.sin(a) * 0.15, 0.008]); } T.push(tige(scene, 'repose', c, 8)); for (const a of [0.4, 2.5, 4.6]) T.push(tige(scene, 'rayon', [[x, 0.24, z, 0.006], [x + Math.cos(a) * 0.15, 0.24, z + Math.sin(a) * 0.15, 0.006]], 6)); const q = tourner(scene, 'assise', [[[0, 640], [150, 640]], [[150, 640], [172, 652], [176, 672], [166, 690]], [[166, 690], [90, 698], [0, 700]]], { tour: 40, patine: 0 }); q.position.set(x, 0, z); P.push(q); }
    poser(fondre(T), mFonte, salle); poser(fondre(P), mCuir, salle);
  }
  const mCuir = pbr('cuir', '#7a1f22', 0, 0.42);

  // palets et ombre de contact
  const mod = fabriquerPalet(scene, pbr, mChrome), ombre0 = MB.CreateGround('contact', { width: 0.084, height: 0.084 }, scene); ombre0.material = soft('contact', radial('r1', 34, 0.70)); ombre0.isVisible = false; ombre0.isPickable = false;
  const palets = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const n = new B.TransformNode('p' + i, scene); n.parent = top; n.rotationQuaternion = new B.Quaternion(); const m = mod.corps.createInstance('c' + i); m.parent = n; const caps = mod.caps.map((c, k) => { const q = c.createInstance('k' + i); q.parent = n; q.isPickable = false; return q; }), o = ombre0.createInstance('o' + i); o.parent = top; o.isPickable = m.isPickable = false; casters.push(m); return { n, m, caps, o }; });
  const equiper = (i, eq) => palets[i].caps.forEach((c, k) => c.setEnabled(k === eq));

  // ligne de visée, traces des arrêts et points au-dessus des palets
  const tVisee = texFrom(scene, 'tVisee', 8, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(1, 'rgba(255,255,255,.10)'); g.fillStyle = q; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 9); });
  const visee = poser(MB.CreateGround('visee', { width: 0.007, height: 1 }, scene), lum('visee', '#7a1f22', 0.62, tVisee), top, 0, 0.0009, 0); visee.isVisible = false;
  const cible = poser(MB.CreateTorus('cible', { diameter: 2 * 0.0294 + 0.006, thickness: 0.006, tessellation: 40 }, scene), lum('cible', '#7a1f22', 0.95), top, 0, 0.002, 0); cible.scaling.y = 0.3; cible.isVisible = false;
  const pts = [1, 2, 3, 4].map(v => { const des = (g, w) => { g.clearRect(0, 0, w, w); g.fillStyle = '#133a2b'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = '#f2c75c'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.fillStyle = '#f4ecd8'; g.font = '400 86px "Abril Fatface", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 64, 68); }, t = texFrom(scene, 'pt' + v, 128, 128, des), m = lum('pt' + v, '#ffffff', 1, null); m.diffuseTexture = t; m.opacityTexture = t; t.hasAlpha = true; m.emissiveColor = C3.White(); m.diffuseColor = C3.Black(); m.zOffset = -8; m.redessiner = () => { des(t.getContext(), 128); t.update(); }; return m; });
  const jetons = Array.from({ length: 8 }, () => { const m = poser(MB.CreatePlane('jeton', { size: 0.062 }, scene), pts[0], top); m.billboardMode = 7; m.isVisible = false; return m; }), marquerJeton = (k, v, x, y, z, e) => { const j = jetons[k]; j.material = pts[v - 1]; j.isVisible = true; j.position.set(x, y, z); j.scaling.setAll(e); };

  // lumière
  const sun = new B.DirectionalLight('lampe', new B.Vector3(0.34, -1, -0.30), scene); sun.intensity = 3.4; sun.diffuse = new C3(1, 0.94, 0.84); sun.position.set(-0.6, 3, 0.8); sun.autoCalcShadowZBounds = true;
  const sg = new B.ShadowGenerator(1024, sun); sg.usePercentageCloserFiltering = true; sg.filteringQuality = B.ShadowGenerator.QUALITY_MEDIUM; sg.bias = 0.002; sg.normalBias = 0.002; sg.setDarkness(0.10); scene.environmentIntensity = 1.6; casters.forEach(m => sg.addShadowCaster(m, false));
  const freeze = on => { root.computeWorldMatrix(true); top.computeWorldMatrix(true); for (const n of [meuble, corps, tabG, tabD]) n.computeWorldMatrix(true); for (const m of fixes) { if (on) { m.computeWorldMatrix(true); m.freezeWorldMatrix(); } else m.unfreezeWorldMatrix(); } };
  const quality = q => { sg.filteringQuality = q ? B.ShadowGenerator.QUALITY_LOW : B.ShadowGenerator.QUALITY_MEDIUM; sun.shadowEnabled = q < 2; };
  let fige = 0; const ombrer = bouge => { fige = bouge ? 4 : fige - 1; const v = fige > 0 ? 1 : 0, m = sg.getShadowMap(); if (m.refreshRate !== v) m.refreshRate = v; };
  return { root, top, floor, sun, sg, tabG, bouton, palets, equiper, visee, cible, jetons, marquerJeton, construire, freeze, quality, ombrer, lum, pbr, mats: { mPorc, mNoir }, suspensions: on => { if (lampes.isEnabled(false) !== on) lampes.setEnabled(on); }, lettres: () => { for (const m of corps.getChildMeshes(false)) if (m.material && m.material.redessiner) m.material.redessiner(); pts.forEach(m => m.redessiner()); }, get F() { return F; } };
}
