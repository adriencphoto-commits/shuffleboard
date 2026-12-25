function makeCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function texFrom(scene, name, w, h, draw) {
  const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, true);
  draw(t.getContext(), w, h); t.update(); t.anisotropicFilteringLevel = 8; return t;
}
/* Salle de bistrot simplifiée : fond sombre, rampes et fenêtre très claires.
   C'est ce contraste qui fait briller le chrome et le vernis. */
function makeEnv(scene) {
  const S = 128, faces = [], sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const dirs = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  for (const f of dirs) {
    const d = new Uint8Array(S * S * 4);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      let [x, y, z] = f((i + 0.5) / S * 2 - 1, (j + 0.5) / S * 2 - 1);
      const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      let r, g, b;
      if (y > 0) { const k = 0.40 + 0.20 * y; r = k; g = k * 0.95; b = k * 0.88; } else { const k = 0.34 + 0.16 * y; r = k; g = k * 0.95; b = k * 0.89; }
      const add = (a, R, G, B) => { r += (R - r) * a; g += (G - g) * a; b += (B - b) * a; };
      add(sm(0.10, 0.0, Math.abs(y + 0.03)) * 0.6, 0.12, 0.10, 0.09);                                             // ligne d'horizon sombre
      if (y > 0.2) for (const q of [-0.62, 0.05, 0.7]) add(sm(0.13, 0.08, Math.abs(z / y - q)) * sm(1.25, 1.05, Math.abs(x / y)), 1, 0.97, 0.9); // rampes
      const w = Math.max(Math.abs(x / z) / 0.55, Math.abs(y / z - 0.42) / 0.36);                                      // fenêtre au fond, comptoir derrière soi
      if (z < 0) add(sm(1.06, 0.98, w) * (Math.abs(x / z) < 0.02 ? 0.2 : 1), 0.88, 0.95, 1); else add(sm(1.5, 0.5, w) * 0.35, 0.80, 0.76, 0.70);
      const o = (j * S + i) * 4; d[o] = 255 * r; d[o + 1] = 255 * g; d[o + 2] = 255 * b; d[o + 3] = 255;
    }
    faces.push(d);
  }
  const K = BABYLON.Constants, t = new BABYLON.RawCubeTexture(scene, faces, S, K.TEXTUREFORMAT_RGBA, K.TEXTURETYPE_UNSIGNED_BYTE, true, false, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
  t.gammaSpace = true;
  t.sphericalPolynomial = BABYLON.CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({
    size: S, right: faces[0], left: faces[1], up: faces[2], down: faces[3], front: faces[4], back: faces[5],
    format: K.TEXTUREFORMAT_RGBA, type: K.TEXTURETYPE_UNSIGNED_BYTE, gammaSpace: true });
  scene.environmentTexture = t; scene.environmentIntensity = 2.1;
  const ip = scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = 1; ip.exposure = 1.12; ip.contrast = 1.12;
  return t;
}
/* Bruit lissé et raccordable, pour le bois. */
function noiseGrid(n) { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = Math.random(); return (x, y, px, py) => { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (i, j) => g[(j % py + py) % py * n + (i % px + px) % px]; return (q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b; }; } // périodes px, py
