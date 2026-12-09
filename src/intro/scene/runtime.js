// WebGL2 runtime for the Lit Room intro: builds the room and relights it from whatever the monitor shows.
// Adapted from the original Lit Room scene. The demo's orbit controls, test hooks and URL tweaks are gone;
// added are an image source for the monitor (browsers without HTML-in-Canvas) and a camera move into the screen.
import LR from './geometry.js';
import { screenRegion, PAGE_W, PAGE_H } from '../support.js';

const M = LR.math, S = LR.GLSL;
const HOME = [0.40, 0.17, 1.72];          // yaw, pitch, distance of the overview shot
const SKY = 2.6, EXPO = 1.0, DOF_AP = 11, BLOOM = 0.026, ACC_MAX = 15;

const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas  the canvas to draw into (for live mode it must hold `page` and carry layoutsubtree)
 * @param {HTMLElement} [o.page]        1280x720 element shown on the monitor (live mode)
 * @param {'live'|'image'} o.mode
 * @param {{url:string, cssWidth:number, cssHeight:number, background:string}} o.snapshot
 *        picture of the site for the monitor in image mode (and the fallback if live capture fails),
 *        taken at a cssWidth x cssHeight viewport
 * @param {string} o.lightBase          folder holding manifest.json and the baked light layers
 * @param {(f:number)=>void} [o.onProgress]
 * @param {(e:unknown)=>void} [o.onError]
 * @param {()=>void} [o.onScreenClick]  the visitor clicked or tapped the monitor's screen
 * @param {()=>void} [o.onInteract]     the visitor started looking around (drag or wheel)
 */
export function createScene({ canvas, page, mode, snapshot, lightBase, onProgress, onError, onScreenClick, onInteract }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 unavailable');
  const extF = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  const extAniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const HDR = extF ? gl.RGBA16F : gl.RGBA8;
  let disposed = false;
  const cleanups = [];
  const on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };

  // ------------------------------------------------------------ helpers
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader link failed: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function tex2d(w, h, ifmt, levels, filter, wrap) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels || 1, ifmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, (filter === gl.NEAREST) ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
    t.w = w; t.h = h; return t;
  }
  function fbo(t, level) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, level || 0); return f;
  }
  let unit = 0;
  function bind(loc, t, target) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); unit++; }
  function fsq() { gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const mips = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1;

  // ------------------------------------------------------------ scene
  const ATLAS = { atlasW: 2048, atlasH: 1024, texelsPerMetre: 600 };
  const scene = LR.buildScene(ATLAS);
  const mesh = scene.mesh, scr = scene.screen;
  const scrN = M.nrm(M.cross(scr.u, M.mulS(scr.v, -1)));
  const scrC = M.add(scr.o, M.add(M.mulS(scr.u, 0.5), M.mulS(scr.v, 0.5)));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  [[mesh.pos, 3], [mesh.nor, 3], [mesh.uv, 2], [mesh.tex, 3], [mesh.col, 4], [mesh.key, 2]].forEach(([a, n], i) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
  });
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const emptyVao = gl.createVertexArray();

  const P = {
    lin: prog(S.FSQ, S.LIN), coef: prog(S.FSQ, S.COEF), combine: prog(S.FSQ, S.COMBINE),
    scene: prog(S.SCENE_VS, S.SCENE_FS), down: prog(S.FSQ, S.DOWN), up: prog(S.FSQ, S.UP), dof: prog(S.FSQ, S.DOF), expand: prog(S.FSQ, S.EXPAND), post: prog(S.FSQ, S.POST)
  };

  // noise texture: four independent smooth value-noise fields, tiling
  const noiseTex = (() => {
    const n = 256, d = new Uint8Array(n * n * 4), r = LR.rng(777);
    for (let c = 0; c < 4; c++) {
      const g = 32, lat = new Float32Array(g * g); for (let i = 0; i < g * g; i++) lat[i] = r();
      const lat2 = new Float32Array(n * n); for (let i = 0; i < n * n; i++) lat2[i] = r();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = x / n * g, fy = y / n * g, x0 = Math.floor(fx), y0 = Math.floor(fy);
        let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const a = lat[y0 * g + x0], b = lat[y0 * g + (x0 + 1) % g], cc = lat[((y0 + 1) % g) * g + x0], e = lat[((y0 + 1) % g) * g + (x0 + 1) % g];
        const v = (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + e * tx) * ty;
        d[(y * n + x) * 4 + c] = Math.round(255 * (v * 0.8 + lat2[y * n + x] * 0.2));
      }
    }
    const t = tex2d(n, n, gl.RGBA8, 9, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  })();

  // wood grain: noise that is already drawn out along one axis, so it can be sampled without smearing
  const grainTex = (() => {
    const n = 512, d = new Uint8Array(n * n * 4), r = LR.rng(4242), f = new Float32Array(n * n), t = new Float32Array(n * n);
    const blurU = (L) => { for (let y = 0; y < n; y++) { let acc = 0; for (let k = 0; k < L; k++) acc += f[y * n + k]; for (let x = 0; x < n; x++) { t[y * n + x] = acc / L; acc += f[y * n + (x + L) % n] - f[y * n + x]; } } f.set(t); };
    const blurV = (L) => { for (let x = 0; x < n; x++) { let acc = 0; for (let k = 0; k < L; k++) acc += f[k * n + x]; for (let y = 0; y < n; y++) { t[y * n + x] = acc / L; acc += f[((y + L) % n) * n + x] - f[y * n + x]; } } f.set(t); };
    [[44, 1], [130, 3], [300, 22], [14, 2]].forEach(([lu, lv], c) => {
      for (let i = 0; i < n * n; i++) f[i] = r();
      blurU(lu); blurU(Math.max(1, lu >> 1)); if (lv > 1) { blurV(lv); blurV(Math.max(1, lv >> 1)); }
      let mn = 1e9, mx = -1e9; for (let i = 0; i < n * n; i++) { if (f[i] < mn) mn = f[i]; if (f[i] > mx) mx = f[i]; }
      for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.round(255 * (f[i] - mn) / (mx - mn));
    });
    const tx = tex2d(n, n, gl.RGBA8, 10, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return tx;
  })();

  // wall art, painted at load time
  const artTex = (() => {
    const c = LR.paintArt ? LR.paintArt() : null;
    const t = tex2d(c ? c.width : 2, c ? c.height : 2, gl.RGBA8, c ? mips(c.width, c.height) : 1, gl.LINEAR_MIPMAP_LINEAR);
    if (c) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
    return t;
  })();

  // key legends, drawn once into a mask laid out like the keyboard seen from above
  const LEGEND = { Escape: 'esc', Backquote: '`', Minus: '-', Equal: '=', Backspace: 'back', Tab: 'tab', BracketLeft: '[', BracketRight: ']', Backslash: '\\', CapsLock: 'caps', Semicolon: ';', Quote: "'", Enter: 'enter', ShiftLeft: 'shift', ShiftRight: 'shift', Comma: ',', Period: '.', Slash: '/', ControlLeft: 'ctrl', ControlRight: 'ctrl', AltLeft: 'alt', AltRight: 'alt', MetaLeft: 'os', MetaRight: 'os', Space: '', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', ArrowRight: '→', Delete: 'del', Insert: 'ins', Home: 'home', End: 'end', PageUp: 'pg up', PageDown: 'pg dn', PrintScreen: 'prt' };
  let kb = [0, 0, 1, 1];
  const legendTex = (() => {
    const ks = (scene.keys || []).filter(k => k.tx !== undefined);
    if (!ks.length) return tex2d(2, 2, gl.R8, 1, gl.LINEAR);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const dz = 0.0095;
    for (const k of ks) { x0 = Math.min(x0, k.tx - k.w / 2); x1 = Math.max(x1, k.tx + k.w / 2); z0 = Math.min(z0, k.tz - dz); z1 = Math.max(z1, k.tz + dz); }
    const Wp = 2048, s = Wp / (x1 - x0), Hp = Math.ceil((z1 - z0) * s);
    const c = document.createElement('canvas'); c.width = Wp; c.height = Hp; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, Wp, Hp); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const face = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    for (const k of ks) {
      let t = LEGEND[k.code]; if (t === undefined) t = k.code.replace(/^Key|^Digit/, '');
      const px = (t.length > 1 && !/^F\d+$/.test(t) ? 0.0042 : 0.0070) * s;
      g.font = '700 ' + px.toFixed(1) + 'px ' + face;
      g.fillText(t, (k.tx - x0) * s, (k.tz - z0) * s - 0.0012 * s);
    }
    const t = tex2d(Wp, Hp, gl.R8, mips(Wp, Wp), gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    kb = [x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)];
    return t;
  })();

  const occN = Math.min(12, (scene.occluders || []).length), occMin = new Float32Array(36), occMax = new Float32Array(36);
  (scene.occluders || []).slice(0, 12).forEach((o, i) => { occMin.set(o[0], i * 3); occMax.set(o[1], i * 3); });
  // key press amounts: the desk keyboard echoes the visitor's own key presses
  const NKEY = 128, keyAmt = new Float32Array(NKEY), keyGoal = new Float32Array(NKEY), keyBytes = new Uint8Array(NKEY);
  const keyTex = tex2d(NKEY, 1, gl.R8, 1, gl.NEAREST);
  const keyIndex = {}; (scene.keys || []).forEach(k => { keyIndex[k.code] = k.id; });

  // page textures
  let pageTex = null, pageSeen = false;
  const LIN_W = 512, LIN_H = 256, LIN_LV = 9;
  const linTex = tex2d(LIN_W, LIN_H, HDR, LIN_LV + 1, gl.LINEAR_MIPMAP_LINEAR);
  const linFbo = fbo(linTex);

  // light data
  let D = null, light = null;
  const lightTex = tex2d(ATLAS.atlasW, ATLAS.atlasH, HDR, 1, gl.LINEAR);
  const lightFbo = fbo(lightTex);

  async function loadLight() {
    D = await (await fetch(lightBase + 'manifest.json')).json();
    const W = D.atlasW, Hh = D.atlasH, nD = D.dir.length, nI = D.ind.length;
    const mk = (n, ifmt) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, ifmt, W, Hh, Math.max(1, n)); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
    const dir = mk(nD, gl.R8), ind = mk(nI, gl.RGBA8);
    const scale = tex2d(W, Hh, gl.R8, 1, gl.NEAREST), amb = tex2d(W, Hh, gl.RGBA8, 1, gl.NEAREST);
    const total = nD + nI + 2; let done = 0;
    const bmp = async (file) => {
      const res = await fetch(lightBase + file);
      if (!res.ok) throw new Error('light layer ' + file + ': ' + res.status);
      const im = await createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      done++; if (onProgress) onProgress(done / total);
      if (disposed) { im.close(); throw new Error('disposed'); }
      return im;
    };
    const upload = () => {
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    };
    const jobs = [];
    D.dir.forEach((f, k) => jobs.push(bmp(f).then(im => { upload(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dir); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, W, Hh, 1, gl.RED, gl.UNSIGNED_BYTE, im); im.close(); })));
    D.ind.forEach((f, k) => jobs.push(bmp(f).then(im => { upload(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, ind); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, W, Hh, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); })));
    jobs.push(bmp(D.scale).then(im => { upload(); gl.bindTexture(gl.TEXTURE_2D, scale); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RED, gl.UNSIGNED_BYTE, im); im.close(); }));
    jobs.push(bmp(D.amb).then(im => { upload(); gl.bindTexture(gl.TEXTURE_2D, amb); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close(); }));
    await Promise.all(jobs);
    // weights: one row per layer, already multiplied by the layer's decode range
    const nodes = Math.max(D.dirNodes[0] * D.dirNodes[1], D.indNodes[0] * D.indNodes[1]);
    const wd = new Float32Array(nodes * (nD + nI));
    for (let k = 0; k < nD; k++) for (let i = 0; i < D.dirNodes[0] * D.dirNodes[1]; i++) wd[k * nodes + i] = D.dirW[k][i] * D.dirRange[k];
    for (let k = 0; k < nI; k++) for (let i = 0; i < D.indNodes[0] * D.indNodes[1]; i++) wd[(nD + k) * nodes + i] = D.indW[k][i] * D.indRange[k];
    const wTex = tex2d(nodes, nD + nI, gl.R32F, 1, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nodes, nD + nI, gl.RED, gl.FLOAT, wd);
    const coefTex = tex2d(nD + nI, 1, HDR, 1, gl.NEAREST);
    light = { dir, ind, scale, amb, wTex, coefTex, coefFbo: fbo(coefTex), nD, nI };
    lightDirty = true; dirty = true; kick();
  }

  // ------------------------------------------------------------ camera
  const cam = { yaw: HOME[0] - 0.12, pitch: HOME[1], dist: HOME[2] + 0.28, tyaw: HOME[0], tpitch: HOME[1], tdist: HOME[2], fov: 38, pos: [0, 0, 0], vp: null, eye: null, look: null, up: null, basis: null };
  const target = [scrC[0], scrC[1] - 0.10, scrC[2]];
  function perspective(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
  function lookAt(e, c, up) {
    const z = M.nrm(M.sub(e, c)), x = M.nrm(M.cross(up, z)), y = M.cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -M.dot(x, e), -M.dot(y, e), -M.dot(z, e), 1];
  }
  function fovy() {
    const asp = canvas.width / canvas.height;
    // keep the horizontal field of view sensible on tall windows
    let f = cam.fov * Math.PI / 180; if (asp < 1.5) f = 2 * Math.atan(Math.tan(f / 2) * 1.5 / asp);
    return f;
  }
  function orbitEye() {
    const R = LR.layout.room;
    const cp = Math.cos(cam.pitch), e = [target[0] + Math.sin(cam.yaw) * cp * cam.dist, target[1] + Math.sin(cam.pitch) * cam.dist, target[2] + Math.cos(cam.yaw) * cp * cam.dist];
    e[0] = M.clamp(e[0], R.x0 + 0.25, R.x1 - 0.25); e[1] = M.clamp(e[1], 0.35, R.h - 0.25); e[2] = M.clamp(e[2], 0.5, R.z1 - 0.25);
    return e;
  }
  function updateCamera() {
    let e = orbitEye(), tg = target, up = [0, 1, 0];
    if (cam.eye) { e = cam.eye; tg = cam.look; up = cam.up; }
    cam.pos = e;
    const asp = canvas.width / canvas.height, f = fovy();
    cam.vp = M.mul(perspective(f, asp, 0.02, 30), lookAt(e, tg, up));
    const fwd = M.nrm(M.sub(tg, e)), right = M.nrm(M.cross(fwd, up)), camUp = M.cross(right, fwd);
    cam.basis = { eye: e, fwd, right, up: camUp, ty: Math.tan(f / 2), tx: Math.tan(f / 2) * asp };
  }
  // where the camera ends: square on to the screen, just close enough that the screen covers the view
  // (the monitor's page is laid out so that the part left visible matches the real page; see screenRegion)
  function screenPose() {
    const t = Math.tan(fovy() / 2), asp = canvas.width / canvas.height;
    const sw = M.len(scr.u), sh = M.len(scr.v);
    const d = Math.min(sh / (2 * t), sw / (2 * t * asp));
    return { eye: M.add(scrC, M.mulS(scrN, d)), look: scrC, up: M.nrm(M.mulS(scr.v, -1)) };
  }

  // ------------------------------------------------------------ targets
  let rt = null;
  function makeTargets() {
    const w = canvas.width, h = canvas.height;
    if (rt) { for (const k of rt.kill) k(); }
    const kill = [];
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    const msFbo = gl.createFramebuffer(), msCol = gl.createRenderbuffer(), msDep = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, msFbo);
    gl.bindRenderbuffer(gl.RENDERBUFFER, msCol); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, HDR, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msCol);
    gl.bindRenderbuffer(gl.RENDERBUFFER, msDep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDep);
    const hdr = tex2d(w, h, HDR, 1, gl.LINEAR), hdrFbo = fbo(hdr);
    const res = tex2d(w, h, HDR, 1, gl.NEAREST), resFbo = fbo(res);
    const dofT = tex2d(Math.max(1, w >> 1), Math.max(1, h >> 1), HDR, 1, gl.LINEAR), dofF = fbo(dofT);
    const bloom = []; let bw = w >> 1, bh = h >> 1;
    for (let i = 0; i < 7 && bw > 4 && bh > 4; i++) { const t = tex2d(bw, bh, HDR, 1, gl.LINEAR); bloom.push({ t, f: fbo(t), w: bw, h: bh }); bw >>= 1; bh >>= 1; }
    kill.push(() => { gl.deleteFramebuffer(msFbo); gl.deleteRenderbuffer(msCol); gl.deleteRenderbuffer(msDep); gl.deleteTexture(hdr); gl.deleteFramebuffer(hdrFbo); bloom.forEach(b => { gl.deleteTexture(b.t); gl.deleteFramebuffer(b.f); }); gl.deleteTexture(dofT); gl.deleteFramebuffer(dofF); gl.deleteTexture(res); gl.deleteFramebuffer(resFbo); });
    rt = { w, h, msFbo, hdr, hdrFbo, res, resFbo, bloom, dofT, dofF, kill };
  }
  let renderScale = 1;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    let w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    // cap the pixel count: beyond this nobody sees the difference, but laptops feel it
    const cap = (coarse ? 1400 * 900 : 2600 * 1500) * renderScale, s = Math.min(1, Math.sqrt(cap / (w * h)));
    w = Math.max(16, Math.round(w * s)); h = Math.max(16, Math.round(h * s));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (!rt || rt.w !== w || rt.h !== h) makeTargets();
    dirty = true;
  }

  // ------------------------------------------------------------ page capture
  let pageDirty = false, lightDirty = true, dirty = true;
  let resolvePage; const pageReady = new Promise((r) => { resolvePage = r; });
  function pageArrived() { pageSeen = true; pageDirty = true; dirty = true; resolvePage(); kick(); }

  // image source: a picture of the portfolio, placed where the live page would be, uploaded once
  let imageStarted = false;
  async function loadSnapshot() {
    if (imageStarted) return; imageStarted = true;
    const res = await fetch(snapshot.url);
    if (!res.ok) throw new Error('snapshot ' + res.status);
    const bmp = await createImageBitmap(await res.blob());
    if (disposed) { bmp.close(); return; }
    // compose: page background, then the picture at the scale and place the real page will have
    const R = 2, im = document.createElement('canvas'); im.width = PAGE_W * R; im.height = PAGE_H * R;
    const g = im.getContext('2d');
    g.fillStyle = snapshot.background; g.fillRect(0, 0, im.width, im.height);
    const reg = screenRegion(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
    const w = snapshot.cssWidth * reg.k, h = snapshot.cssHeight * reg.k;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, (reg.rx + (reg.rw - w) / 2) * R, reg.ry * R, w * R, h * R);
    bmp.close();
    if (pageTex) gl.deleteTexture(pageTex);
    pageTex = tex2d(im.width, im.height, gl.RGBA8, mips(im.width, im.height), gl.LINEAR_MIPMAP_LINEAR);
    if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    pageArrived();
  }

  // live source: the browser's own picture of the page element, refreshed whenever it repaints
  let liveFailed = false;
  if (mode === 'live') {
    const PREFIX = gl.texElementSubImage2D ? 'sub' : 'old';
    const noErr = () => { while (gl.getError() !== gl.NO_ERROR) { /* drain */ } };
    const pageGrid = () => {
      if (canvas.getElementImageDefaultSize) { try { const z = canvas.getElementImageDefaultSize(page); if (z && z.width > 0) return [Math.round(z.width), Math.round(z.height)]; } catch { /* older builds */ } }
      const k = canvas.width / Math.max(1, canvas.clientWidth);
      return [Math.max(1, Math.round(PAGE_W * k)), Math.max(1, Math.round(PAGE_H * k))];
    };
    // the copy is refused unless our texture exactly matches the browser's picture; find that size
    const exactly = (w, h) => {
      const t = tex2d(w, h, gl.RGBA8, 1, gl.NEAREST);
      const fits = (x, y) => { noErr(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texElementSubImage2D(gl.TEXTURE_2D, 0, x, y, page); return gl.getError() === gl.NO_ERROR; };
      let ok = false; try { ok = fits(0, 0) && !fits(1, 0) && !fits(0, 1); } catch { /* refused */ }
      gl.deleteTexture(t); return ok;
    };
    const measurePage = () => {
      const Sz = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      const t = tex2d(Sz, Sz, gl.RGBA8, 1, gl.NEAREST);
      const fits = (x, y) => { noErr(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texElementSubImage2D(gl.TEXTURE_2D, 0, x, y, page); return gl.getError() === gl.NO_ERROR; };
      let out = null;
      try {
        if (fits(0, 0)) {
          const edge = (f) => { let lo = 0, hi = Sz; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (f(mid)) lo = mid; else hi = mid; } return Sz - lo; };
          const w = edge((x) => fits(x, 0)), h = edge((y) => fits(0, y));
          if (w > 0 && h > 0 && w < Sz && h < Sz) out = [w, h];
        }
      } catch { /* refused */ }
      gl.deleteTexture(t);
      return out;
    };
    const sizePage = () => {
      const d = window.devicePixelRatio || 1, tries = [pageGrid(), [Math.round(PAGE_W * d), Math.round(PAGE_H * d)], [Math.ceil(PAGE_W * d), Math.ceil(PAGE_H * d)]];
      for (let i = 0; i < tries.length; i++) {
        const g = tries[i]; if (i && tries.slice(0, i).some(q => q[0] === g[0] && q[1] === g[1])) continue;
        if (exactly(g[0], g[1])) return g;
      }
      return measurePage() || tries[2];
    };
    let pageSize = null, pageKey = '', resize1 = false, copyErrors = 0;
    const fail = () => {
      if (liveFailed || pageSeen) return;
      liveFailed = true;
      loadSnapshot().catch((e) => onError && onError(e));
    };
    on(canvas, 'paint', () => {
      if (liveFailed || disposed) return;
      try {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (PREFIX === 'sub') {
          const key = (window.devicePixelRatio || 1) + '|' + canvas.width + 'x' + canvas.height + '|' + canvas.clientWidth + 'x' + canvas.clientHeight;
          if (!pageSize || pageKey !== key || resize1) { pageSize = sizePage(); pageKey = key; resize1 = false; }
          const [w, h] = pageSize;
          if (!pageTex || pageTex.w !== w || pageTex.h !== h) {
            if (pageTex) gl.deleteTexture(pageTex);
            pageTex = tex2d(w, h, gl.RGBA8, mips(w, h), gl.LINEAR_MIPMAP_LINEAR);
            if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          }
          noErr(); gl.bindTexture(gl.TEXTURE_2D, pageTex);
          gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, page);
          if (gl.getError() !== gl.NO_ERROR) {
            copyErrors++; resize1 = true;
            if (copyErrors < 12) setTimeout(() => { if (!disposed && canvas.requestPaint) canvas.requestPaint(); }, 60);
            else fail();
            return;
          }
        } else {
          if (!pageTex) {
            pageTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, pageTex);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            if (extAniso) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          }
          gl.bindTexture(gl.TEXTURE_2D, pageTex);
          gl.texElementImage2D(gl.TEXTURE_2D, gl.RGBA8, page);
        }
        gl.generateMipmap(gl.TEXTURE_2D);
        pageArrived();
      } catch (e) {
        console.warn('[intro] live page capture failed', e);
        fail();
      }
    });
    // ask for pictures as the page settles (fonts, images, entrance animations); give up on live after a while
    const repaint = () => { if (!disposed && canvas.requestPaint) canvas.requestPaint(); };
    [0, 250, 700, 1500, 3000].forEach((ms) => { const id = setTimeout(repaint, ms); cleanups.push(() => clearTimeout(id)); });
    if (document.fonts) document.fonts.ready.then(repaint);
    const giveUp = setTimeout(fail, 3500); cleanups.push(() => clearTimeout(giveUp));
  } else {
    loadSnapshot().catch((e) => onError && onError(e));
  }

  let exposure = 1, expGoal = 1;
  const lumPx = new Float32Array(4), lumPxB = new Uint8Array(4);
  function relight() {
    if (!pageTex) return;
    // 1. page -> linear, with mips (the mip levels are the node colours)
    gl.bindFramebuffer(gl.FRAMEBUFFER, linFbo); gl.viewport(0, 0, LIN_W, LIN_H); gl.useProgram(P.lin.p); unit = 0;
    bind(P.lin.u.uPage, pageTex); fsq();
    gl.bindTexture(gl.TEXTURE_2D, linTex); gl.generateMipmap(gl.TEXTURE_2D);
    if (!light) return;
    // 2. coefficients
    gl.bindFramebuffer(gl.FRAMEBUFFER, light.coefFbo); gl.viewport(0, 0, light.nD + light.nI, 1); gl.useProgram(P.coef.p); unit = 0;
    bind(P.coef.u.uLin, linTex); bind(P.coef.u.uW, light.wTex);
    gl.uniform4i(P.coef.u.uInfo, light.nD, D.dirNodes[0], D.dirNodes[1], Math.round(Math.log2(LIN_W / D.dirNodes[0])));
    gl.uniform4i(P.coef.u.uInfo2, light.nI, D.indNodes[0], D.indNodes[1], Math.round(Math.log2(LIN_W / D.indNodes[0])));
    gl.uniform1f(P.coef.u.uGain, 2.0);
    fsq();
    // 3. light map
    gl.bindFramebuffer(gl.FRAMEBUFFER, lightFbo); gl.viewport(0, 0, D.atlasW, D.atlasH); gl.useProgram(P.combine.p); unit = 0;
    bind(P.combine.u.uDir, light.dir, gl.TEXTURE_2D_ARRAY); bind(P.combine.u.uInd, light.ind, gl.TEXTURE_2D_ARRAY);
    bind(P.combine.u.uScale, light.scale); bind(P.combine.u.uAmb, light.amb); bind(P.combine.u.uCoef, light.coefTex);
    gl.uniform2i(P.combine.u.uN, light.nD, light.nI);
    gl.uniform4f(P.combine.u.uDec, D.scaleLo, D.scaleRange, D.ambMax, SKY);
    fsq();
  }

  // average page luminance drives the exposure, like an eye getting used to the dark
  let lumFbo = null;
  function measure() {
    if (!lumFbo) lumFbo = fbo(linTex, LIN_LV);
    gl.bindFramebuffer(gl.FRAMEBUFFER, lumFbo);
    let l;
    if (extF) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, lumPx); l = 0.2126 * lumPx[0] + 0.7152 * lumPx[1] + 0.0722 * lumPx[2]; }
    else { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, lumPxB); l = (0.2126 * lumPxB[0] + 0.7152 * lumPxB[1] + 0.0722 * lumPxB[2]) / 255; }
    expGoal = EXPO * 150.0 / Math.pow(l + 0.035, 0.85);
  }

  // ------------------------------------------------------------ motion
  // overview: settle in from a little further back with a slow sway until the visitor takes over;
  // zoom: glide square onto the screen
  let clock = 0, zoom = null, user = false;
  const SETTLE_S = 4.5;

  // ------------------------------------------------------------ frame
  let tPrev = performance.now(), needMeasure = false, frameCount = 0;
  let pace = 0, paceN = 0, relightEvery = 1;
  let accumN = 0, grainT = 0;
  function frame(now) {
    raf = 0;
    if (disposed) return;
    try { drawFrame(now); } catch (e) { onError && onError(e); }
  }
  function drawFrame(now) {
    const dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now;
    let moving = false;
    if (zoom) {
      zoom.t += dt;
      const k = Math.min(1, zoom.t / zoom.dur), e = easeInOut(k), end = screenPose();
      // the gaze turns onto the screen a little ahead of the body, which reads as leaning in
      const eLook = easeInOut(Math.min(1, k * 1.35));
      cam.eye = lerp3(zoom.eye, end.eye, e); cam.look = lerp3(zoom.look, end.look, eLook); cam.up = M.nrm(lerp3([0, 1, 0], end.up, e));
      moving = k < 1;
      if (k >= 1 && zoom.done) { const d = zoom.done; zoom.done = null; d(); }
    } else {
      if (!user) {
        clock += dt;
        const s = easeInOut(Math.min(1, clock / SETTLE_S));
        cam.dist = cam.tdist = HOME[2] + 0.28 * (1 - s);
        cam.yaw = cam.tyaw = HOME[0] + 0.06 * Math.sin(clock * 0.35) - 0.12 * (1 - s);
        cam.pitch = cam.tpitch = HOME[1] + 0.015 * Math.sin(clock * 0.27);
        moving = true;
      }
      // ease toward where the visitor is steering
      for (const [a, b, r] of [['yaw', 'tyaw', 9], ['pitch', 'tpitch', 9], ['dist', 'tdist', 7]]) {
        const d = cam[b] - cam[a]; if (Math.abs(d) > 1e-4) { cam[a] += d * (1 - Math.exp(-dt * r)); moving = true; } else cam[a] = cam[b];
      }
    }
    // keys
    let keysMoving = false;
    for (let i = 1; i < NKEY; i++) { const d = keyGoal[i] - keyAmt[i]; if (Math.abs(d) > 0.004) { keyAmt[i] += d * (1 - Math.exp(-dt * 38)); keysMoving = true; } else keyAmt[i] = keyGoal[i]; keyBytes[i] = Math.round(keyAmt[i] * 255); }
    if (keysMoving || frameCount === 0) { gl.bindTexture(gl.TEXTURE_2D, keyTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NKEY, 1, gl.RED, gl.UNSIGNED_BYTE, keyBytes); }

    gl.bindVertexArray(emptyVao);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    let changed = dirty || moving || keysMoving;
    // on a slow machine the light map is refreshed every second frame while the page keeps changing
    if ((pageDirty || lightDirty) && (lightDirty || relightEvery < 2 || frameCount % relightEvery === 0)) { relight(); changed = true; if (pageTex) { pageDirty = false; if (light) lightDirty = false; needMeasure = true; } }
    else if (pageDirty) changed = true;
    if (needMeasure && pageTex) { measure(); needMeasure = false; }
    const de = expGoal - exposure; let adapting = false;
    if (frameCount < 2) exposure = expGoal; else if (Math.abs(de) > 1e-3 * expGoal) { exposure += de * (1 - Math.exp(-dt * 3.2)); adapting = true; }
    if (adapting) changed = true;
    // while nothing moves, keep drawing with sub-pixel offsets and average: a still frame converges to a supersampled one
    if (changed) accumN = 0;
    let jx = 0, jy = 0;
    if (accumN > 0) { const h = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }; jx = h(accumN, 2) - 0.5; jy = h(accumN, 3) - 0.5; }
    else grainT = now / 1000;
    updateCamera();

    // scene
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.msFbo); gl.viewport(0, 0, rt.w, rt.h);
    gl.clearColor(0, 0, 0, 30); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(P.scene.p); unit = 0; const u = P.scene.u;
    gl.uniformMatrix4fv(u.uVP, false, cam.vp); gl.uniform2f(u.uJit, 2 * jx / rt.w, 2 * jy / rt.h);
    bind(u.uLight, lightTex); bind(u.uNoise, noiseTex); bind(u.uLin, linTex); bind(u.uPage, pageTex || noiseTex); bind(u.uArt, artTex); bind(u.uKeys, keyTex); bind(u.uLegend, legendTex); gl.uniform4fv(u.uKb, kb); bind(u.uGrain, grainTex); gl.uniform3fv(u.uOccMin, occMin); gl.uniform3fv(u.uOccMax, occMax); gl.uniform1i(u.uOccN, occN);
    gl.uniform3fv(u.uCam, cam.pos); gl.uniform3fv(u.uSO, scr.o); gl.uniform3fv(u.uSU, scr.u); gl.uniform3fv(u.uSV, scr.v); gl.uniform3fv(u.uSN, scrN);
    gl.uniform1f(u.uExposure, exposure); gl.uniform1f(u.uPreview, 0); gl.uniform1f(u.uTime, now / 1000); gl.uniform1f(u.uDbg, 0); gl.uniform4f(u.uSky, SKY, 0, 0, 0);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, mesh.idx.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(emptyVao);
    // resolve
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.msFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.resFbo);
    gl.blitFramebuffer(0, 0, rt.w, rt.h, 0, 0, rt.w, rt.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.hdrFbo); gl.viewport(0, 0, rt.w, rt.h); gl.useProgram(P.expand.p); unit = 0; bind(P.expand.u.uTex, rt.res); gl.uniform1f(P.expand.u.uExposure, exposure); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (accumN + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); fsq(); gl.disable(gl.BLEND);
    // lens blur: focus on the monitor
    const fd = M.len(M.sub(scrC, cam.pos));
    gl.bindFramebuffer(gl.FRAMEBUFFER, rt.dofF); gl.viewport(0, 0, rt.w >> 1, rt.h >> 1); gl.useProgram(P.dof.p); unit = 0;
    bind(P.dof.u.uTex, rt.hdr); gl.uniform2f(P.dof.u.uPx, 1 / rt.w, 1 / rt.h);
    const ap = DOF_AP * (0.22 + 0.78 * M.clamp((fd - 0.9) / 1.5, 0, 1));   // close in, keep the desk sharp
    gl.uniform3f(P.dof.u.uDof, fd, ap * rt.h / 1080, 15 * rt.h / 1080); fsq();
    // bloom
    gl.useProgram(P.down.p); let src = rt.hdr, sw = rt.w, sh = rt.h;
    rt.bloom.forEach((b, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); unit = 0; bind(P.down.u.uTex, src); gl.uniform2f(P.down.u.uPx, 1 / sw, 1 / sh); gl.uniform1f(P.down.u.uFirst, i === 0 ? 1 : 0); fsq(); src = b.t; sw = b.w; sh = b.h; });
    gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = rt.bloom.length - 1; i > 0; i--) { const s = rt.bloom[i], d = rt.bloom[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h); unit = 0; bind(P.up.u.uTex, s.t); gl.uniform2f(P.up.u.uPx, 1 / s.w, 1 / s.h); fsq(); }
    gl.disable(gl.BLEND);
    // to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(P.post.p); unit = 0;
    bind(P.post.u.uTex, rt.hdr); bind(P.post.u.uBloom, rt.bloom.length ? rt.bloom[0].t : rt.hdr);
    bind(P.post.u.uDofTex, rt.dofT); gl.uniform1f(P.post.u.uDofOn, 1);
    gl.uniform1f(P.post.u.uExposure, exposure); gl.uniform1f(P.post.u.uTime, grainT);
    gl.uniform1f(P.post.u.uBloomK, BLOOM); gl.uniform1f(P.post.u.uPreview, 0);
    gl.uniform2f(P.post.u.uRes, canvas.width, canvas.height);
    fsq();
    frameCount++;
    // keep it smooth: while frames follow each other closely, watch their pace and trade pixels for speed
    if (dt > 0 && dt < 0.09) {
      pace = pace ? pace * 0.9 + dt * 0.1 : dt; paceN++;
      if (paceN > 40) {
        if (pace > 0.024 && renderScale > 0.4) { renderScale = Math.max(0.4, renderScale * 0.82); paceN = 0; pace = 0; resize(); }
        else if (pace > 0.024 && relightEvery < 2) { relightEvery = 2; paceN = 0; pace = 0; }
        else if (pace < 0.0125 && renderScale < 1) { renderScale = Math.min(1, renderScale * 1.1); paceN = -80; pace = 0; resize(); }
      }
    }
    dirty = false;
    if (moving || keysMoving || adapting || pageDirty) kick();
    else if (accumN < ACC_MAX) { accumN++; kick(); }
  }
  let raf = 0;
  function kick() { if (!raf && !disposed) raf = requestAnimationFrame(frame); }

  // ------------------------------------------------------------ input
  on(window, 'keydown', (e) => { const id = keyIndex[e.code]; if (id) { keyGoal[id] = 1; dirty = true; kick(); } }, true);
  on(window, 'keyup', (e) => { const id = keyIndex[e.code]; if (id) { keyGoal[id] = 0; dirty = true; kick(); } }, true);
  on(window, 'blur', () => { keyGoal.fill(0); dirty = true; kick(); });

  // look around: drag to turn, wheel to move closer or further; a click or tap on the screen goes in
  function hitsScreen(clientX, clientY) {
    const b = cam.basis; if (!b) return false;
    const r = canvas.getBoundingClientRect();
    const x = 2 * (clientX - r.left) / r.width - 1, y = 1 - 2 * (clientY - r.top) / r.height;
    const dir = M.nrm(M.add(b.fwd, M.add(M.mulS(b.right, x * b.tx), M.mulS(b.up, y * b.ty))));
    const den = M.dot(dir, scrN); if (den >= -1e-6) return false;            // looking at its back or edge on
    const t = M.dot(M.sub(scr.o, b.eye), scrN) / den; if (t <= 0) return false;
    const q = M.sub(M.add(b.eye, M.mulS(dir, t)), scr.o);
    const a = M.dot(q, scr.u) / M.dot(scr.u, scr.u), c = M.dot(q, scr.v) / M.dot(scr.v, scr.v);
    return a >= 0 && a <= 1 && c >= 0 && c <= 1;
  }
  const takeOver = () => { if (!user) { user = true; if (onInteract) onInteract(); } };
  let drag = null;
  canvas.style.cursor = 'grab';
  on(canvas, 'pointerdown', (e) => {
    if (zoom || (e.pointerType === 'mouse' && e.button !== 0)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: cam.tyaw, pitch: cam.tpitch, t: performance.now(), moved: false };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  });
  on(canvas, 'pointermove', (e) => {
    if (zoom) return;
    if (!drag || e.pointerId !== drag.id) { canvas.style.cursor = hitsScreen(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; takeOver(); drag.yaw = cam.tyaw; drag.pitch = cam.tpitch; canvas.style.cursor = 'grabbing'; }
    cam.tyaw = M.clamp(drag.yaw - dx * 0.004, -1.15, 1.15);
    cam.tpitch = M.clamp(drag.pitch + dy * 0.003, -0.22, 0.62);
    dirty = true; kick();
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasClick = !drag.moved && performance.now() - drag.t < 600;
    drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    canvas.style.cursor = hitsScreen(e.clientX, e.clientY) ? 'pointer' : 'grab';
    if (wasClick && e.type === 'pointerup' && !zoom && hitsScreen(e.clientX, e.clientY) && onScreenClick) onScreenClick();
  };
  on(canvas, 'pointerup', endDrag); on(canvas, 'pointercancel', endDrag);
  on(canvas, 'wheel', (e) => {
    e.preventDefault();
    if (zoom) return;
    takeOver();
    cam.tdist = M.clamp(cam.tdist * Math.exp(e.deltaY * 0.0012), 0.62, 2.8); dirty = true; kick();
  }, { passive: false });
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); if (!disposed && onError) onError(new Error('WebGL context lost')); });
  const ro = new ResizeObserver(() => { if (!disposed) { resize(); kick(); } });
  ro.observe(canvas); cleanups.push(() => ro.disconnect());

  // ------------------------------------------------------------ go
  resize();
  kick();
  const ready = Promise.all([loadLight(), pageReady]).then(() => {
    // wait for the first fully lit frame
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  return {
    ready,
    /** true when the monitor is showing the live page (false: snapshot picture) */
    get live() { return mode === 'live' && !liveFailed; },
    /** is this client point on the monitor's screen? */
    hitsScreen,
    /** glide into the screen; resolves when the screen fills the view */
    zoomIn(durationMs = 2200) {
      if (zoom) return zoom.promise;
      updateCamera();
      drag = null; canvas.style.cursor = '';
      zoom = { t: 0, dur: durationMs / 1000, eye: cam.pos.slice(), look: target.slice() };
      zoom.promise = new Promise((r) => { zoom.done = r; });
      dirty = true; kick();
      return zoom.promise;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf); raf = 0;
      cleanups.forEach((f) => f());
      if (zoom && zoom.done) zoom.done();
    },
  };
}
