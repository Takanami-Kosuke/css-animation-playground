// エントリーポイント：UI の描画とイベントの結線

import {
  TIMING_KEYWORDS, KEYWORD_BEZIER, BEZIER_PRESETS, STEP_POSITIONS, DIRECTIONS, FILL_MODES,
  PLAY_STATES, COMPOSITIONS, KF_PROPS, TIPS,
} from './defs.js';
import { PRESET_NAMES, clonePreset } from './presets.js';
import {
  createDefaultState, createAnimation, sanitizeName, uniqueName,
  saveLocal, loadLocal, clearLocal, buildShareUrl, loadFromHash,
} from './state.js';
import {
  buildDeclarations, buildKeyframes, buildPreviewCss, declsToText, highlight, fmtTime, fmtTiming,
} from './generator.js';
import { el, block, rangeInput, select, choice, copyText, toast } from './ui.js';
import { createBezierEditor } from './bezier.js';
import { initTooltip } from './tooltip.js';

const $ = (id) => document.getElementById(id);
const MAX_ANIMATIONS = 10;
const THEME_KEY = 'cssAnimGen:theme';

let state = createDefaultState();
const output = { css: '', kf: '' };
let previewPaused = false;

const active = () => state.animations[state.activeIndex];

/* ============================================================
   変更の反映
   ============================================================ */

let saveTimer;
let restartTimer;

function commit({ panel = false, restart = true } = {}) {
  if (panel) renderPanel();
  else refreshSummaries();
  renderOutput();
  renderPreview();
  if (restart) {
    clearTimeout(restartTimer);
    restartTimer = setTimeout(restartPreview, 350);
  }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveLocal(state), 300);
}

/* ============================================================
   操作パネル
   ============================================================ */

const PANEL_KEY = 'cssAnimGen:panelTab';
const COLLAPSE_KEY = 'cssAnimGen:collapsed';

let panelTab = 'animation';
let collapsed = new Set();
let summaryUpdaters = [];

try {
  const t = localStorage.getItem(PANEL_KEY);
  if (t === 'animation' || t === 'keyframes') panelTab = t;
  const c = JSON.parse(localStorage.getItem(COLLAPSE_KEY) || '[]');
  if (Array.isArray(c)) collapsed = new Set(c.filter((x) => typeof x === 'string'));
} catch (e) { /* noop */ }

const saveUiPrefs = () => {
  try {
    localStorage.setItem(PANEL_KEY, panelTab);
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify([...collapsed]));
  } catch (e) { /* noop */ }
};

const refreshSummaries = () => summaryUpdaters.forEach((f) => f());

function renderPanel() {
  summaryUpdaters = [];
  renderPanelTabs();
  renderTabs();
  renderProps();
  renderKeyframes();
}

/* ---------- 最上部のタブ（animation / @keyframes） ---------- */

function renderPanelTabs() {
  document.querySelectorAll('[data-panel]').forEach((b) => {
    const on = b.dataset.panel === panelTab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $('props-section').hidden = panelTab !== 'animation';
  $('keyframes-section').hidden = panelTab !== 'keyframes';
}

/* ---------- アニメーションのタグ ---------- */

function renderTabs() {
  const box = $('anim-tabs');
  box.replaceChildren();
  const many = state.animations.length > 1;
  state.animations.forEach((a, i) => {
    const on = i === state.activeIndex;
    box.append(el('div', { class: `tag${on ? ' is-active' : ''}` }, [
      el('button', {
        type: 'button',
        class: 'tag-main',
        role: 'tab',
        'aria-selected': String(on),
        text: a.name,
        onclick: () => {
          state.activeIndex = i;
          commit({ panel: true, restart: false });
        },
      }),
      many ? el('button', {
        type: 'button',
        class: 'tag-x',
        'aria-label': `Remove ${a.name}`,
        text: '×',
        onclick: () => {
          state.animations.splice(i, 1);
          if (i < state.activeIndex || state.activeIndex >= state.animations.length) {
            state.activeIndex = Math.max(0, state.activeIndex - 1);
          }
          commit({ panel: true });
        },
      }) : null,
    ]));
  });
  if (state.animations.length < MAX_ANIMATIONS) {
    box.append(el('button', {
      type: 'button',
      class: 'tag-add',
      'data-tip': TIPS['anim-add'],
      'aria-label': 'Add animation',
      text: '+ add',
      onclick: () => {
        const preset = ['pulse', 'rotate', 'fadeIn', 'shake', 'colorShift'][state.animations.length % 5];
        const a = createAnimation(preset);
        a.name = uniqueName(a.name, state.animations, a.id);
        a.iteration.infinite = true;
        state.animations.push(a);
        state.activeIndex = state.animations.length - 1;
        commit({ panel: true });
      },
    }));
  }
}

/* ---------- 開閉できるプロパティブロック ---------- */

const DEFAULTS = createAnimation();

// CSS 仕様上の初期値（ツールチップに表示）
const CSS_INITIAL = {
  'animation-name': 'none',
  'animation-duration': '0s',
  'animation-timing-function': 'ease',
  'animation-delay': '0s',
  'animation-iteration-count': '1',
  'animation-direction': 'normal',
  'animation-fill-mode': 'none',
  'animation-play-state': 'running',
  'animation-composition': 'replace',
};

// 開閉状態を覚えるブロック用のオプション
const toggleOpts = (key) => ({
  collapsible: true,
  open: !collapsed.has(key),
  onToggle: (open) => {
    if (open) collapsed.delete(key);
    else collapsed.add(key);
    saveUiPrefs();
  },
});
const clone = (o) => JSON.parse(JSON.stringify(o));

// onReset を渡すと見出しに初期値リセットボタンが付く
function propBlock(prop, body, valueFn, { tip = TIPS[prop], onReset } = {}) {
  const b = block({
    label: prop,
    tip,
    tipInitial: CSS_INITIAL[prop],
    body,
    onReset: onReset ? () => { onReset(); commit({ panel: true }); } : undefined,
    resetTip: onReset ? `リセット（${valueOfDefault(prop)}）` : undefined,
    value: valueFn(),
    collapsible: true,
    open: !collapsed.has(prop),
    onToggle: (open) => {
      if (open) collapsed.delete(prop);
      else collapsed.add(prop);
      saveUiPrefs();
    },
  });
  // 初期値のままなら見出しに値を出さない
  const shown = () => {
    const v = valueFn();
    const d = valueOfDefault(prop);
    return d && isSameValue(prop, v, d) ? '' : v;
  };
  b.setValue(shown());
  summaryUpdaters.push(() => b.setValue(shown()));
  return b.node;
}

/* ---------- 時間（duration / delay） ---------- */

function timeField(prop, time, { minS, maxS }) {
  const isMs = time.unit === 'ms';
  const f = isMs ? 1000 : 1;
  const ri = rangeInput({
    min: minS * f, max: maxS * f, step: isMs ? 10 : 0.05, value: time.value,
    onInput: (v) => { time.value = v; commit(); },
  });
  ri.range.setAttribute('aria-label', prop);
  ri.number.setAttribute('aria-label', prop);
  const unitSel = choice(['s', 'ms'], time.unit, (u) => {
    if (u === time.unit) return;
    time.value = u === 'ms' ? Math.round(time.value * 1000) : time.value / 1000;
    time.unit = u;
    commit({ panel: true });
  }, { 'aria-label': `${prop} unit`, class: 'unit-sel compact' });
  const key = prop === 'animation-duration' ? 'duration' : 'delay';
  return propBlock(prop, [el('div', { class: 'ctl-row' }, [...ri.nodes, unitSel])], () => fmtTime(time), {
    onReset: () => Object.assign(time, clone(DEFAULTS[key])),
  });
}

/* ---------- timing-function ---------- */

function timingField(a) {
  const t = a.timing;
  const typeSel = choice(
    [['keyword', 'keyword'], ['cubic', 'cubic-bezier()'], ['steps', 'steps()']],
    t.type,
    (type) => {
      if (type === 'cubic' && t.type === 'keyword' && KEYWORD_BEZIER[t.keyword]) {
        t.cubic = [...KEYWORD_BEZIER[t.keyword]];
      }
      t.type = type;
      commit({ panel: true });
    },
    { 'aria-label': 'timing-function type', class: 'fill' },
  );

  let detail;
  let tip = TIPS['animation-timing-function'];
  if (t.type === 'keyword') {
    detail = choice(TIMING_KEYWORDS, t.keyword, (k) => { t.keyword = k; commit(); }, { 'aria-label': 'timing keyword' });
  } else if (t.type === 'cubic') {
    tip = `${tip}\n\n${TIPS['cubic-bezier']}`;
    const inputs = t.cubic.map((v, i) => el('input', {
      type: 'number', step: 0.01, value: v,
      min: i % 2 === 0 ? 0 : null, max: i % 2 === 0 ? 1 : null,
      'aria-label': ['x1', 'y1', 'x2', 'y2'][i],
    }));
    const editor = createBezierEditor(t.cubic, (vals) => {
      t.cubic = vals;
      vals.forEach((v, i) => { inputs[i].value = v; });
      presetSel.value = '';
      commit();
    });
    inputs.forEach((inp, i) => inp.addEventListener('input', () => {
      let n = Number(inp.value);
      if (inp.value === '' || !Number.isFinite(n)) return;
      if (i % 2 === 0) n = Math.min(1, Math.max(0, n));
      t.cubic[i] = n;
      editor.set(t.cubic);
      presetSel.value = '';
      commit();
    }));
    const presetSel = select(
      [['', 'プリセットから選択'], ...Object.keys(BEZIER_PRESETS).map((k) => [k, k])],
      Object.keys(BEZIER_PRESETS).find((k) => BEZIER_PRESETS[k].every((v, i) => v === t.cubic[i])) || '',
      (k) => {
        if (!k) return;
        t.cubic = [...BEZIER_PRESETS[k]];
        editor.set(t.cubic);
        t.cubic.forEach((v, i) => { inputs[i].value = v; });
        commit();
      },
      { 'aria-label': 'cubic-bezier preset' },
    );
    detail = el('div', { class: 'bezier-wrap' }, [
      el('div', { class: 'bezier-box' }, editor.node),
      el('div', { class: 'field-stack' }, [
        presetSel,
        el('div', { class: 'bezier-inputs' }, inputs.map((inp, i) => el('label', {}, [
          el('span', { class: 'sub-label', text: ['x1', 'y1', 'x2', 'y2'][i] }), inp,
        ]))),
      ]),
    ]);
  } else {
    tip = `${tip}\n\n${TIPS.steps}`;
    const ri = rangeInput({
      min: 1, max: 30, step: 1, value: t.steps.count,
      onInput: (v) => { t.steps.count = Math.max(1, Math.round(v)); commit(); },
    });
    ri.range.setAttribute('aria-label', 'steps count');
    const pos = choice(STEP_POSITIONS, t.steps.position, (p) => { t.steps.position = p; commit(); }, { 'aria-label': 'steps position' });
    detail = el('div', { class: 'field-stack' }, [el('div', { class: 'ctl-row' }, ri.nodes), pos]);
  }

  return propBlock('animation-timing-function', [el('div', { class: 'field-stack' }, [typeSel, detail])],
    () => fmtTiming(t), { tip, onReset: () => { a.timing = clone(DEFAULTS.timing); } });
}

/* ---------- iteration-count ---------- */

function iterationField(a) {
  const it = a.iteration;
  const ri = rangeInput({
    min: 0, max: 20, step: 0.5, value: it.count,
    onInput: (v) => { it.count = Math.max(0, v); commit(); },
  });
  ri.range.setAttribute('aria-label', 'animation-iteration-count');
  ri.number.setAttribute('aria-label', 'animation-iteration-count');
  ri.range.disabled = it.infinite;
  ri.number.disabled = it.infinite;
  const cb = el('input', { type: 'checkbox', checked: it.infinite });
  cb.addEventListener('change', () => {
    it.infinite = cb.checked;
    ri.range.disabled = cb.checked;
    ri.number.disabled = cb.checked;
    commit();
  });
  return propBlock('animation-iteration-count', [
    el('div', { class: 'ctl-row' }, [...ri.nodes, el('label', { class: 'check' }, [cb, 'infinite'])]),
  ], () => (it.infinite ? 'infinite' : String(Math.round(it.count * 1000) / 1000)), {
    onReset: () => { a.iteration = clone(DEFAULTS.iteration); },
  });
}

function selectField(prop, options, get, set, def) {
  return propBlock(prop, [
    choice(options, get(), (v) => { set(v); commit(); }, { 'aria-label': prop }),
  ], get, { onReset: () => set(def) });
}

const toSeconds = (t) => (/ms$/.test(t) ? parseFloat(t) / 1000 : parseFloat(t));
function isSameValue(prop, v, d) {
  if (prop === 'animation-duration' || prop === 'animation-delay') return toSeconds(v) === toSeconds(d);
  return v === d;
}

function valueOfDefault(prop) {
  const d = DEFAULTS;
  return ({
    'animation-duration': fmtTime(d.duration),
    'animation-timing-function': fmtTiming(d.timing),
    'animation-delay': fmtTime(d.delay),
    'animation-iteration-count': String(d.iteration.count),
    'animation-direction': d.direction,
    'animation-fill-mode': d.fillMode,
    'animation-play-state': d.playState,
    'animation-composition': d.composition,
  })[prop] || '';
}

function renderProps() {
  const sec = $('props-section');
  const a = active();
  sec.replaceChildren();

  const nameInput = el('input', { type: 'text', value: a.name, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'animation-name', class: 'full' });
  nameInput.addEventListener('change', () => {
    a.name = uniqueName(sanitizeName(nameInput.value), state.animations, a.id);
    nameInput.value = a.name;
    commit({ panel: true });
  });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') nameInput.blur(); });

  sec.append(
    propBlock('animation-name', [nameInput], () => a.name),
    timeField('animation-duration', a.duration, { minS: 0, maxS: 10 }),
    timingField(a),
    timeField('animation-delay', a.delay, { minS: -5, maxS: 10 }),
    iterationField(a),
    selectField('animation-direction', DIRECTIONS, () => a.direction, (v) => { a.direction = v; }, DEFAULTS.direction),
    selectField('animation-fill-mode', FILL_MODES, () => a.fillMode, (v) => { a.fillMode = v; }, DEFAULTS.fillMode),
    selectField('animation-play-state', PLAY_STATES, () => a.playState, (v) => { a.playState = v; }, DEFAULTS.playState),
    selectField('animation-composition', COMPOSITIONS, () => a.composition, (v) => { a.composition = v; }, DEFAULTS.composition),
  );
}

/* ============================================================
   キーフレームエディタ
   ============================================================ */

const sortSteps = (a) => {
  const cur = a.keyframes[a.activeStep];
  a.keyframes.sort((x, y) => x.offset - y.offset);
  a.activeStep = Math.max(0, a.keyframes.indexOf(cur));
};

function renderKeyframes() {
  const sec = $('keyframes-section');
  const a = active();
  sortSteps(a);
  if (a.activeStep >= a.keyframes.length) a.activeStep = a.keyframes.length - 1;
  sec.replaceChildren();

  // プリセット
  const presetSel = select(
    [['', 'プリセットから選択'], ...PRESET_NAMES.map((n) => [n, n])],
    '',
    (name) => {
      if (!name) return;
      a.keyframes = clonePreset(name);
      a.name = uniqueName(name, state.animations, a.id);
      a.activeStep = 0;
      commit({ panel: true });
    },
    { 'aria-label': 'keyframes preset', class: 'full' },
  );
  // キーフレーム名（animation-name と同じ値）
  const kfName = el('input', { type: 'text', value: a.name, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'keyframes name', class: 'full' });
  kfName.addEventListener('change', () => {
    a.name = uniqueName(sanitizeName(kfName.value), state.animations, a.id);
    kfName.value = a.name;
    commit({ panel: true });
  });
  kfName.addEventListener('keydown', (e) => { if (e.key === 'Enter') kfName.blur(); });
  sec.append(block({ label: 'name', tip: TIPS['kf-name'], body: [kfName], ...toggleOpts('kf:name') }).node);

  sec.append(block({ label: 'preset', tip: TIPS['kf-preset'], body: [presetSel], ...toggleOpts('kf:preset') }).node);

  // タイムラインとチップ
  const bar = el('div', { class: 'kf-bar' }, el('div', { class: 'kf-track' }));
  const chips = el('div', { class: 'chips kf-tabs', role: 'tablist', 'aria-label': 'keyframe offsets' });

  const renderStops = () => {
    chips.replaceChildren();
    bar.querySelectorAll('.kf-stop').forEach((n) => n.remove());
    a.keyframes.forEach((st, i) => {
      const pick = () => {
        a.activeStep = i;
        renderKeyframes();
      };
      chips.append(el('div', { class: `chip-wrap${i === a.activeStep ? ' is-active' : ''}` }, [
        el('button', {
          type: 'button',
          class: `chip${i === a.activeStep ? ' is-active' : ''}`,
          role: 'tab',
          'aria-selected': String(i === a.activeStep),
          text: `${st.offset}%`,
          onclick: pick,
        }),
        a.keyframes.length > 1 ? el('button', {
          type: 'button',
          class: 'chip-x',
          'aria-label': `Delete ${st.offset}%`,
          text: '×',
          onclick: () => {
            a.keyframes.splice(i, 1);
            if (i < a.activeStep || a.activeStep >= a.keyframes.length) a.activeStep = Math.max(0, a.activeStep - 1);
            commit({ panel: true });
          },
        }) : null,
      ]));
      bar.append(el('button', {
        type: 'button',
        class: `kf-stop${i === a.activeStep ? ' is-active' : ''}`,
        style: `left:${st.offset}%`,
        tabindex: '-1',
        'aria-label': `${st.offset}%`,
        onclick: pick,
      }));
    });
  };
  renderStops();

  const free = () => {
    const used = new Set(a.keyframes.map((s) => s.offset));
    const sorted = [...used].sort((x, y) => x - y);
    let best = 50;
    let gap = -1;
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i + 1] - sorted[i] > gap) {
        gap = sorted[i + 1] - sorted[i];
        best = Math.round((sorted[i] + sorted[i + 1]) / 2);
      }
    }
    return used.has(best) ? (used.has(50) ? 0 : 50) : best;
  };
  const addInput = el('input', { type: 'number', min: 0, max: 100, step: 1, value: free(), 'aria-label': 'new keyframe offset' });
  const addBtn = el('button', {
    type: 'button',
    class: 'btn btn-sm',
    text: '+ Add keyframe',
    onclick: () => {
      const off = Math.min(100, Math.max(0, Math.round(Number(addInput.value) || 0)));
      const prev = [...a.keyframes].reverse().find((s) => s.offset <= off) || a.keyframes[0];
      const st = { offset: off, props: { ...(prev?.props || {}) }, custom: prev?.custom || '' };
      a.keyframes.push(st);
      a.activeStep = a.keyframes.length - 1;
      sortSteps(a);
      commit({ panel: true });
    },
  });

  const kfBlock = block({
    label: `@keyframes ${a.name}`,
    tip: `${TIPS.keyframes}\n\n${TIPS['kf-add']}`,
    body: [bar, el('div', { class: 'ctl-row' }, [addInput, el('span', { class: 'sub-label', text: '%' }), addBtn])],
    ...toggleOpts('kf:keyframes'),
  });
  sec.append(kfBlock.node);

  // 選択中のステップ
  const st = a.keyframes[a.activeStep];
  if (!st) return;
  const box = el('div', { class: 'kf-props' });

  const offRi = rangeInput({
    min: 0, max: 100, step: 1, value: st.offset,
    onInput: (v) => {
      st.offset = Math.min(100, Math.max(0, v));
      sortSteps(a);
      renderStops();
      offBlock.setValue(`${st.offset}%`);
      commit();
    },
  });
  offRi.range.setAttribute('aria-label', 'offset');
  offRi.number.setAttribute('aria-label', 'offset');
  const offBlock = block({
    label: 'offset',
    tip: TIPS['kf-offset'],
    value: `${st.offset}%`,
    body: [el('div', { class: 'ctl-row' }, offRi.nodes)],
    ...toggleOpts('kf:offset'),
  });
  box.append(offBlock.node);

  for (const def of KF_PROPS) {
    box.append(kfPropRow(st, def));
  }

  const ta = el('textarea', { rows: 3, spellcheck: 'false', placeholder: 'box-shadow: 0 0 20px red;', 'aria-label': 'custom declarations' });
  ta.value = st.custom || '';
  ta.addEventListener('input', () => { st.custom = ta.value; commit(); });
  box.append(block({ label: 'custom', tip: TIPS['kf-custom'], body: [ta], ...toggleOpts('kf:custom') }).node);

  kfBlock.body.append(chips, box);
}

// チェックを入れたプロパティだけ操作を表示する
function kfPropRow(st, def) {
  const on = st.props[def.key] !== undefined;
  const cb = el('input', { type: 'checkbox', checked: on, 'aria-label': `enable ${def.label}` });
  cb.addEventListener('click', (e) => e.stopPropagation());
  let controls;
  let getValue;
  const fmt = () => {
    const v = st.props[def.key];
    if (v === undefined) return '';
    return def.type === 'color' ? v : `${Math.round(v * 1000) / 1000}${def.unit || ''}`;
  };

  if (def.type === 'color') {
    const color = el('input', { type: 'color', value: on ? st.props[def.key] : def.def, 'aria-label': def.label });
    const text = el('input', { type: 'text', value: color.value, size: 8, 'aria-label': `${def.label} hex`, class: 'hex' });
    color.addEventListener('input', () => {
      text.value = color.value;
      st.props[def.key] = color.value;
      b.setValue(fmt());
      commit();
    });
    text.addEventListener('change', () => {
      if (/^#[0-9a-fA-F]{6}$/.test(text.value)) {
        color.value = text.value.toLowerCase();
        st.props[def.key] = color.value;
        b.setValue(fmt());
        commit();
      } else {
        text.value = color.value;
      }
    });
    controls = [color, text];
    getValue = () => color.value;
  } else {
    const ri = rangeInput({
      min: def.min, max: def.max, step: def.step,
      value: on ? st.props[def.key] : def.def,
      unit: def.unit,
      onInput: (v) => { st.props[def.key] = v; b.setValue(fmt()); commit(); },
    });
    ri.range.setAttribute('aria-label', def.label);
    ri.number.setAttribute('aria-label', def.label);
    controls = ri.nodes;
    getValue = () => Number(ri.number.value);
  }

  const b = block({
    label: def.label,
    tip: def.tip,
    tipInitial: def.initial,
    lead: cb,
    value: fmt(),
    body: [el('div', { class: 'ctl-row' }, controls)],
    className: 'kf-row',
    ...toggleOpts(`kf:${def.key}`),
    onReset: () => {
      if (st.props[def.key] === undefined) return;
      st.props[def.key] = def.def;
      commit({ panel: true });
    },
    resetTip: `リセット（${def.def}${def.unit || ''}）`,
  });

  const setEnabled = (en) => {
    b.body.hidden = !en;
    b.node.classList.toggle('is-off', !en);
  };
  cb.addEventListener('change', () => {
    if (cb.checked) st.props[def.key] = getValue();
    else delete st.props[def.key];
    setEnabled(cb.checked);
    b.setValue(fmt());
    commit();
  });
  setEnabled(on);
  return b.node;
}

/* ============================================================
   プレビュー
   ============================================================ */

function renderPreview() {
  $('preview-style').textContent = buildPreviewCss(state);
  const stage = $('stage');
  stage.classList.remove('shape-box', 'shape-circle', 'shape-text', 'shape-image');
  if (state.shape === 'image' && !imageUrl) state.shape = 'box';
  stage.classList.add(`shape-${state.shape}`);
  document.querySelectorAll('[data-shape]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.shape === state.shape);
    b.setAttribute('aria-pressed', String(b.dataset.shape === state.shape));
  });
}

const ICON_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>';
const ICON_PAUSE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

// アップロード画像はこのページを開いている間だけ保持する（保存や共有URLには含めない）
let imageUrl = '';

function loadImage(file) {
  if (!file) return;
  const ok = /^image\/(png|jpeg|gif|webp|svg\+xml|avif)$/.test(file.type) || /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(file.name);
  if (!ok) {
    toast('PNG / JPG / GIF / WebP / SVG / AVIF の画像を選んでください');
    return;
  }
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = URL.createObjectURL(file);
  document.querySelectorAll('.pv-img').forEach((img) => { img.src = imageUrl; });
  state.shape = 'image';
  commit();
}

function applyPause() {
  const target = $('pv-target');
  target.style.animationPlayState = previewPaused ? 'paused' : '';
  $('pause-btn').innerHTML = previewPaused ? ICON_PLAY : ICON_PAUSE;
  $('pause-btn').setAttribute('aria-label', previewPaused ? 'Play' : 'Pause');
  $('pause-btn').setAttribute('aria-pressed', String(previewPaused));
}

function restartPreview() {
  const target = $('pv-target');
  target.style.animation = 'none';
  void target.offsetWidth; // リフローさせて再生を最初からにする
  target.style.animation = '';
  applyPause();
}

/* ============================================================
   CSS 出力
   ============================================================ */

function renderOutput() {
  output.css = declsToText(buildDeclarations(state));
  output.kf = buildKeyframes(state, { short: state.kfFormat === 'shorthand' });
  $('css-out').innerHTML = highlight(output.css);
  $('kf-out').innerHTML = highlight(output.kf);
  const sh = state.format === 'shorthand';
  $('shorthand-btn').classList.toggle('is-active', sh);
  $('shorthand-btn').setAttribute('aria-pressed', String(sh));
  const ksh = state.kfFormat === 'shorthand';
  $('kf-shorthand-btn').classList.toggle('is-active', ksh);
  $('kf-shorthand-btn').setAttribute('aria-pressed', String(ksh));
}

/* ============================================================
   テーマ
   ============================================================ */

function initTheme() {
  let current = 'os';
  try { current = localStorage.getItem(THEME_KEY) || 'os'; } catch (e) { /* noop */ }
  if (!['light', 'dark'].includes(current)) current = 'os';
  const btns = document.querySelectorAll('[data-theme-opt]');
  const paint = () => btns.forEach((b) => {
    const on = b.dataset.themeOpt === current;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-checked', String(on));
  });
  btns.forEach((b) => b.addEventListener('click', () => {
    current = b.dataset.themeOpt;
    if (current === 'os') {
      delete document.documentElement.dataset.appTheme;
      try { localStorage.removeItem(THEME_KEY); } catch (e) { /* noop */ }
    } else {
      document.documentElement.dataset.appTheme = current;
      try { localStorage.setItem(THEME_KEY, current); } catch (e) { /* noop */ }
    }
    paint();
  }));
  paint();
}

/* ============================================================
   固定 UI のイベント
   ============================================================ */

function bindStaticUi() {
  document.querySelectorAll('[data-panel]').forEach((b) => b.addEventListener('click', () => {
    panelTab = b.dataset.panel;
    saveUiPrefs();
    renderPanelTabs();
    $('panel').scrollTop = 0;
  }));

  document.querySelectorAll('[data-shape]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.shape === 'image' && (!imageUrl || state.shape === 'image')) {
      $('image-input').click();
      return;
    }
    state.shape = b.dataset.shape;
    commit({ restart: false });
  }));

  // 画像アップロード（ファイル選択／プレビュー枠へのドロップ）
  $('image-input').addEventListener('change', (e) => {
    loadImage(e.target.files && e.target.files[0]);
    e.target.value = '';
  });
  const stage = $('stage');
  stage.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer?.items || [])].some((i) => i.kind === 'file')) return;
    e.preventDefault();
    stage.classList.add('is-drop');
  });
  stage.addEventListener('dragleave', () => stage.classList.remove('is-drop'));
  stage.addEventListener('drop', (e) => {
    e.preventDefault();
    stage.classList.remove('is-drop');
    loadImage(e.dataTransfer?.files && e.dataTransfer.files[0]);
  });

  $('shorthand-btn').addEventListener('click', () => {
    state.format = state.format === 'shorthand' ? 'longhand' : 'shorthand';
    commit({ restart: false });
  });

  $('kf-shorthand-btn').addEventListener('click', () => {
    state.kfFormat = state.kfFormat === 'shorthand' ? 'longhand' : 'shorthand';
    commit({ restart: false });
  });

  $('pause-btn').addEventListener('click', () => {
    previewPaused = !previewPaused;
    applyPause();
  });
  $('restart-btn').addEventListener('click', restartPreview);

  document.querySelectorAll('.copy-btn').forEach((b) => b.addEventListener('click', async () => {
    const text = b.dataset.copy === 'css-out' ? output.css : output.kf;
    const ok = await copyText(text);
    if (!ok) {
      toast('コピーできませんでした');
      return;
    }
    b.textContent = 'Copied!';
    b.classList.add('is-done');
    setTimeout(() => {
      b.textContent = 'Copy';
      b.classList.remove('is-done');
    }, 1500);
  }));

  // 他ページに埋め込まれているとき（Artifact など）は共有URLが使えないので隠す
  let framed = true;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed) $('share-btn').hidden = true;

  $('share-btn').addEventListener('click', async () => {
    const url = await buildShareUrl(state);
    const ok = await copyText(url);
    toast(ok ? '共有URLをコピーしました' : 'URLをコピーできませんでした');
  });

  // Reset は誤操作防止のため 2 回クリックで実行
  const reset = $('reset-btn');
  let armed = false;
  let armTimer;
  reset.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      reset.textContent = 'Click again';
      reset.classList.add('btn-danger');
      armTimer = setTimeout(() => {
        armed = false;
        reset.textContent = 'Reset';
        reset.classList.remove('btn-danger');
      }, 3000);
      return;
    }
    clearTimeout(armTimer);
    armed = false;
    reset.textContent = 'Reset';
    reset.classList.remove('btn-danger');
    clearLocal();
    state = createDefaultState();
    commit({ panel: true });
    toast('初期状態に戻しました');
  });
}

/* ============================================================
   起動
   ============================================================ */

async function init() {
  initTheme();
  initTooltip();
  bindStaticUi();

  const fromHash = await loadFromHash();
  if (fromHash) {
    state = fromHash;
    history.replaceState(null, '', location.pathname + location.search);
    toast('共有URLから設定を読み込みました');
  } else {
    state = loadLocal() || createDefaultState();
  }
  commit({ panel: true });
}

init();
