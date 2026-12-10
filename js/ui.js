// DOM 生成ヘルパー

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v !== 'string') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

// ラベル＋コントロールの 1 行
export function field(label, tip, control, { forId, wide } = {}) {
  return el('div', { class: wide ? 'field field-wide' : 'field' }, [
    el(forId ? 'label' : 'span', { class: 'field-label', 'data-tip': tip, tabindex: tip ? '0' : null, for: forId }, label),
    el('div', { class: 'field-control' }, control),
  ]);
}

// ツールチップを出す ? ボタン
export function tipIcon(tip, initial) {
  return el('button', {
    type: 'button',
    class: 'tip-btn',
    'data-tip': tip,
    'data-tip-initial': initial,
    'aria-label': initial ? `初期値：${initial}。${tip}` : tip,
    text: '?',
    // <summary> の中にあっても開閉させない
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); },
  });
}

// プロパティ名を見出しにして、その下に操作を並べるブロック
// collapsible のときは <details> で開閉できる
const RESET_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';

export function resetButton(onReset, tip = '初期値に戻す') {
  const b = el('button', {
    type: 'button',
    class: 'reset-btn',
    'aria-label': tip,
    'data-tip': tip,
    onclick: (e) => { e.preventDefault(); e.stopPropagation(); onReset(); },
  });
  b.innerHTML = RESET_ICON;
  return b;
}

export function block({ label, tip, tipInitial, body = [], value, lead, collapsible = false, open = true, onToggle, onReset, resetTip, className = '' }) {
  const valueEl = el('span', { class: 'prop-val' });
  if (value !== undefined) valueEl.textContent = value;
  const headChildren = [
    collapsible ? el('span', { class: 'chev', 'aria-hidden': 'true' }) : null,
    lead || null,
    el('span', { class: 'prop-name' }, [label, tip ? tipIcon(tip, tipInitial) : null]),
    valueEl,
    onReset ? resetButton(onReset, resetTip) : null,
  ];
  const bodyEl = el('div', { class: 'prop-body' }, body);
  let node;
  let head;
  if (collapsible) {
    head = el('summary', { class: 'prop-head' }, headChildren);
    node = el('details', { class: `prop-block ${className}`.trim() }, [head, bodyEl]);
    node.open = open;
    if (onToggle) node.addEventListener('toggle', () => onToggle(node.open));
  } else {
    head = el('div', { class: 'prop-head' }, headChildren);
    node = el('div', { class: `prop-block ${className}`.trim() }, [head, bodyEl]);
  }
  return { node, head, body: bodyEl, nameEl: head.querySelector('.prop-name'), setValue: (t) => { valueEl.textContent = t; } };
}

let uid = 0;
export const nextId = (p = 'f') => `${p}-${++uid}`;

// スライダーと数値入力を連動させる
export function rangeInput({ min, max, step, value, unit = null, id, onInput }) {
  const range = el('input', { type: 'range', min, max, step, value, 'aria-label': id ? null : 'value' });
  const number = el('input', { type: 'number', min: null, max: null, step, value, id });
  // スライダーの塗り（つまみより左側）を CSS 変数で描く
  const fill = () => {
    const lo = Number(range.min);
    const hi = Number(range.max);
    const p = hi > lo ? ((Number(range.value) - lo) / (hi - lo)) * 100 : 0;
    range.style.setProperty('--fill', `${Math.min(100, Math.max(0, p))}%`);
  };
  fill();
  range.addEventListener('input', () => {
    number.value = range.value;
    fill();
    onInput(Number(range.value));
  });
  number.addEventListener('input', () => {
    if (number.value === '' || !Number.isFinite(Number(number.value))) return;
    range.value = number.value;
    fill();
    onInput(Number(number.value));
  });
  const nodes = [range, number];
  if (unit !== null) nodes.push(el('span', { class: 'sub-label', text: unit }));
  return { nodes, range, number };
}

export function select(options, value, onChange, attrs = {}) {
  const s = el('select', attrs, options.map((o) => {
    const [val, label] = Array.isArray(o) ? o : [o, o];
    return el('option', { value: val, selected: val === value }, label);
  }));
  s.value = value;
  s.addEventListener('change', () => onChange(s.value));
  return s;
}

// ボタン選択式（ラジオボタンの代わり）
export function choice(options, value, onChange, attrs = {}) {
  const box = el('div', { class: `choice ${attrs.class || ''}`.trim(), role: 'radiogroup', 'aria-label': attrs['aria-label'] });
  const btns = options.map((o) => {
    const [val, label] = Array.isArray(o) ? o : [o, o];
    const b = el('button', {
      type: 'button',
      class: 'choice-btn',
      role: 'radio',
      text: label,
      onclick: () => {
        if (val === box.dataset.value) return;
        box.dataset.value = val;
        paint();
        onChange(val);
      },
    });
    b.dataset.value = val;
    return b;
  });
  const paint = () => btns.forEach((b) => {
    const on = b.dataset.value === box.dataset.value;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-checked', String(on));
  });
  box.dataset.value = value;
  box.append(...btns);
  paint();
  return box;
}

// クリップボードコピー（http 環境向けのフォールバック付き）
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) { /* フォールバックへ */ }
  const ta = el('textarea', { readonly: true, style: 'position:fixed;top:-1000px;opacity:0' });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2000);
}
