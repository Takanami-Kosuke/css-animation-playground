// 状態の生成・検証・保存・URL共有

import {
  TIMING_KEYWORDS, STEP_POSITIONS, DIRECTIONS, FILL_MODES, PLAY_STATES, COMPOSITIONS,
  RESERVED_NAMES, KF_PROPS,
} from './defs.js';
import { clonePreset, PRESET_NAMES } from './presets.js';

const STORAGE_KEY = 'cssAnimGen:state:v1';
const VERSION = 1;

let idSeq = 0;
export const newId = () => `a${Date.now().toString(36)}${(idSeq++).toString(36)}`;

export function createAnimation(presetName = 'fadeIn', name = presetName) {
  return {
    id: newId(),
    name,
    duration: { value: 1, unit: 's' },
    timing: { type: 'keyword', keyword: 'ease', cubic: [0.25, 0.1, 0.25, 1], steps: { count: 4, position: 'jump-end' } },
    delay: { value: 0, unit: 's' },
    iteration: { infinite: false, count: 1 },
    direction: 'normal',
    fillMode: 'none',
    playState: 'running',
    composition: 'replace',
    keyframes: clonePreset(presetName),
    activeStep: 0,
  };
}

export function createDefaultState() {
  const a = createAnimation('bounce');
  a.iteration.infinite = true;
  return {
    v: VERSION,
    animations: [a],
    activeIndex: 0,
    shape: 'box',
    format: 'shorthand',
    kfFormat: 'shorthand',
    omitDefaults: true,
  };
}

/* ---------- 名前 ---------- */

const IDENT_RE = /^-?[_a-zA-Z][_a-zA-Z0-9-]*$/;

export function sanitizeName(raw) {
  let n = String(raw ?? '').trim().replace(/\s+/g, '-').replace(/[^_a-zA-Z0-9-]/g, '');
  n = n.replace(/^[^_a-zA-Z]+/, '').slice(0, 64);
  if (!n || !IDENT_RE.test(n)) n = 'anim';
  if (RESERVED_NAMES.has(n.toLowerCase())) n = `${n}-anim`;
  return n;
}

export function uniqueName(base, animations, selfId) {
  const taken = new Set(animations.filter((a) => a.id !== selfId).map((a) => a.name));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

/* ---------- 検証（URLや保存データから読み込むとき用） ---------- */

const num = (v, def, min = -Infinity, max = Infinity) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
};
const pick = (v, list, def) => (list.includes(v) ? v : def);
const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

function normalizeTime(t, def) {
  return {
    value: num(t?.value, def, -1e6, 1e6),
    unit: t?.unit === 'ms' ? 'ms' : 's',
  };
}

function normalizeStep(st) {
  const props = {};
  const src = st?.props && typeof st.props === 'object' ? st.props : {};
  for (const def of KF_PROPS) {
    if (!(def.key in src)) continue;
    if (def.type === 'color') {
      if (isHex(src[def.key])) props[def.key] = src[def.key];
    } else {
      props[def.key] = num(src[def.key], def.def, -1e5, 1e5);
    }
  }
  return {
    offset: num(st?.offset, 0, 0, 100),
    props,
    custom: typeof st?.custom === 'string' ? st.custom.slice(0, 2000) : '',
  };
}

function normalizeAnimation(a) {
  const base = createAnimation(PRESET_NAMES.includes(a?.name) ? a.name : 'fadeIn');
  const t = a?.timing || {};
  const cubic = Array.isArray(t.cubic) && t.cubic.length === 4
    ? [num(t.cubic[0], 0.25, 0, 1), num(t.cubic[1], 0.1, -5, 5), num(t.cubic[2], 0.25, 0, 1), num(t.cubic[3], 1, -5, 5)]
    : base.timing.cubic;
  const steps = Array.isArray(a?.keyframes) && a.keyframes.length
    ? a.keyframes.slice(0, 100).map(normalizeStep)
    : base.keyframes;
  return {
    id: newId(),
    name: sanitizeName(a?.name ?? base.name),
    duration: normalizeTime(a?.duration, 1),
    timing: {
      type: pick(t.type, ['keyword', 'cubic', 'steps'], 'keyword'),
      keyword: pick(t.keyword, TIMING_KEYWORDS, 'ease'),
      cubic,
      steps: {
        count: Math.round(num(t.steps?.count, 4, 1, 1000)),
        position: pick(t.steps?.position, STEP_POSITIONS, 'jump-end'),
      },
    },
    delay: normalizeTime(a?.delay, 0),
    iteration: {
      infinite: Boolean(a?.iteration?.infinite),
      count: num(a?.iteration?.count, 1, 0, 1e6),
    },
    direction: pick(a?.direction, DIRECTIONS, 'normal'),
    fillMode: pick(a?.fillMode, FILL_MODES, 'none'),
    playState: pick(a?.playState, PLAY_STATES, 'running'),
    composition: pick(a?.composition, COMPOSITIONS, 'replace'),
    keyframes: steps,
    activeStep: 0,
  };
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.animations) || !raw.animations.length) {
    return createDefaultState();
  }
  const animations = [];
  for (const a of raw.animations.slice(0, 20)) {
    const n = normalizeAnimation(a);
    n.name = uniqueName(n.name, animations, n.id);
    animations.push(n);
  }
  return {
    v: VERSION,
    animations,
    activeIndex: Math.round(num(raw.activeIndex, 0, 0, animations.length - 1)),
    shape: pick(raw.shape, ['box', 'circle', 'text', 'image'], 'box'),
    format: pick(raw.format, ['shorthand', 'longhand'], 'shorthand'),
    kfFormat: pick(raw.kfFormat, ['shorthand', 'longhand'], 'shorthand'),
    omitDefaults: true, // 初期値は常に省略して出力する
  };
}

// 保存・共有用に UI 専用の値を除く
function serializable(state) {
  return {
    v: VERSION,
    animations: state.animations.map(({ id, activeStep, ...rest }) => rest),
    activeIndex: state.activeIndex,
    shape: state.shape,
    format: state.format,
    kfFormat: state.kfFormat,
    omitDefaults: state.omitDefaults,
  };
}

/* ---------- localStorage ---------- */

export function saveLocal(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable(state)));
  } catch (e) { /* 容量超過やプライベートモードは無視 */ }
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeState(JSON.parse(raw)) : null;
  } catch (e) {
    return null;
  }
}

export function clearLocal() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
}

/* ---------- URL 共有（deflate 圧縮 + base64url） ---------- */

const toB64Url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (str) => {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

async function pipeThrough(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodeState(state) {
  const json = new TextEncoder().encode(JSON.stringify(serializable(state)));
  if (typeof CompressionStream === 'function') {
    return `z${toB64Url(await pipeThrough(json, new CompressionStream('deflate-raw')))}`;
  }
  return `j${toB64Url(json)}`;
}

export async function decodeState(str) {
  try {
    const kind = str[0];
    let bytes = fromB64Url(str.slice(1));
    if (kind === 'z') bytes = await pipeThrough(bytes, new DecompressionStream('deflate-raw'));
    else if (kind !== 'j') return null;
    return normalizeState(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (e) {
    return null;
  }
}

export async function buildShareUrl(state) {
  const url = new URL(location.href);
  url.hash = `s=${await encodeState(state)}`;
  return url.toString();
}

export async function loadFromHash() {
  const m = location.hash.match(/^#s=(.+)$/);
  if (!m) return null;
  return decodeState(m[1]);
}
