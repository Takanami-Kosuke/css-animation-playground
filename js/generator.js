// 状態から CSS テキストを生成する

import { KF_PROPS } from './defs.js';

const INDENT = '  ';

const fmtNum = (n) => {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? '0' : String(r);
};

export const fmtTime = (t) => `${fmtNum(t.value)}${t.unit}`;
const isZeroTime = (t) => Number(t.value) === 0;

export function fmtTiming(timing, omitDefaults = true) {
  if (timing.type === 'cubic') {
    return `cubic-bezier(${timing.cubic.map((v) => fmtNum(Math.round(v * 100) / 100)).join(', ')})`;
  }
  if (timing.type === 'steps') {
    const { count, position } = timing.steps;
    if (omitDefaults && (position === 'jump-end' || position === 'end')) return `steps(${count})`;
    return `steps(${count}, ${position})`;
  }
  return timing.keyword;
}

const isDefaultTiming = (timing) => timing.type === 'keyword' && timing.keyword === 'ease';
const fmtIteration = (it) => (it.infinite ? 'infinite' : fmtNum(it.count));
const isDefaultIteration = (it) => !it.infinite && Number(it.count) === 1;

/* ---------- animation 宣言 ---------- */

// [[prop, value], ...] を返す
export function buildDeclarations(state, { format = state.format, omitDefaults = state.omitDefaults } = {}) {
  const anims = state.animations;
  const decls = [];
  const anyNon = (fn) => anims.some(fn);

  if (format === 'shorthand') {
    const parts = anims.map((a) => {
      const p = [a.name];
      const needDelay = !omitDefaults || !isZeroTime(a.delay);
      const needTiming = !omitDefaults || !isDefaultTiming(a.timing);
      // 最初の時間値は duration と解釈されるので、delay を書くときは duration も必須
      if (!omitDefaults || !isZeroTime(a.duration) || needDelay) p.push(fmtTime(a.duration));
      if (needTiming) p.push(fmtTiming(a.timing, omitDefaults));
      if (needDelay) p.push(fmtTime(a.delay));
      if (!omitDefaults || !isDefaultIteration(a.iteration)) p.push(fmtIteration(a.iteration));
      if (!omitDefaults || a.direction !== 'normal') p.push(a.direction);
      if (!omitDefaults || a.fillMode !== 'none') p.push(a.fillMode);
      if (!omitDefaults || a.playState !== 'running') p.push(a.playState);
      return p.join(' ');
    });
    decls.push(['animation', parts.join(', ')]);
  } else {
    const join = (fn) => anims.map(fn).join(', ');
    decls.push(['animation-name', join((a) => a.name)]);
    decls.push(['animation-duration', join((a) => fmtTime(a.duration))]);
    if (!omitDefaults || anyNon((a) => !isDefaultTiming(a.timing))) {
      decls.push(['animation-timing-function', join((a) => fmtTiming(a.timing, omitDefaults))]);
    }
    if (!omitDefaults || anyNon((a) => !isZeroTime(a.delay))) {
      decls.push(['animation-delay', join((a) => fmtTime(a.delay))]);
    }
    if (!omitDefaults || anyNon((a) => !isDefaultIteration(a.iteration))) {
      decls.push(['animation-iteration-count', join((a) => fmtIteration(a.iteration))]);
    }
    if (!omitDefaults || anyNon((a) => a.direction !== 'normal')) {
      decls.push(['animation-direction', join((a) => a.direction)]);
    }
    if (!omitDefaults || anyNon((a) => a.fillMode !== 'none')) {
      decls.push(['animation-fill-mode', join((a) => a.fillMode)]);
    }
    if (!omitDefaults || anyNon((a) => a.playState !== 'running')) {
      decls.push(['animation-play-state', join((a) => a.playState)]);
    }
  }

  // animation-composition はショートハンドに含められないので常に個別指定
  if (!omitDefaults || anyNon((a) => a.composition !== 'replace')) {
    decls.push(['animation-composition', anims.map((a) => a.composition).join(', ')]);
  }
  return decls;
}

export const declsToText = (decls, indent = '') =>
  decls.map(([p, v]) => `${indent}${p}: ${v};`).join('\n');

/* ---------- @keyframes ---------- */

const KF_DEF = Object.fromEntries(KF_PROPS.map((d) => [d.key, d]));

export function parseCustom(text) {
  return String(text || '')
    .replace(/[{}<>]/g, '')
    .split(/[;\n]/)
    .map((l) => l.trim())
    .filter((l) => /^[-a-zA-Z]+\s*:\s*\S/.test(l))
    .map((l) => {
      const i = l.indexOf(':');
      return [l.slice(0, i).trim().toLowerCase(), l.slice(i + 1).trim()];
    });
}

export function stepDeclarations(step) {
  const p = step.props || {};
  const out = [];
  const tf = [];
  const has = (k) => p[k] !== undefined && p[k] !== null && p[k] !== '';
  const unit = (k) => KF_DEF[k].unit;

  if (has('perspective')) tf.push(`perspective(${fmtNum(p.perspective)}px)`);
  if (has('translateX')) tf.push(`translateX(${fmtNum(p.translateX)}${unit('translateX')})`);
  if (has('translateY')) tf.push(`translateY(${fmtNum(p.translateY)}${unit('translateY')})`);
  if (has('scale')) tf.push(`scale(${fmtNum(p.scale)})`);
  if (has('rotate')) tf.push(`rotate(${fmtNum(p.rotate)}deg)`);
  if (has('rotateY')) tf.push(`rotateY(${fmtNum(p.rotateY)}deg)`);
  if (has('skewX')) tf.push(`skewX(${fmtNum(p.skewX)}deg)`);
  if (has('skewY')) tf.push(`skewY(${fmtNum(p.skewY)}deg)`);
  if (tf.length) out.push(['transform', tf.join(' ')]);

  if (has('opacity')) out.push(['opacity', fmtNum(p.opacity)]);
  if (has('backgroundColor')) out.push(['background-color', p.backgroundColor]);
  if (has('borderRadius')) out.push(['border-radius', `${fmtNum(p.borderRadius)}%`]);
  if (has('blur')) out.push(['filter', `blur(${fmtNum(p.blur)}px)`]);

  out.push(...parseCustom(step.custom));
  return out;
}

// short: 同じ内容のキーフレームをカンマでまとめ、0%/100% だけなら from/to にし、
//        宣言が1つだけのブロックは1行で書く
export function buildKeyframes(state, { short = false } = {}) {
  return state.animations.map((a) => {
    const steps = [...a.keyframes].sort((x, y) => x.offset - y.offset);
    let groups = steps.map((st) => ({ offsets: [st.offset], decls: stepDeclarations(st) }));
    if (short) {
      const merged = [];
      const byKey = new Map();
      for (const g of groups) {
        const key = JSON.stringify(g.decls);
        if (byKey.has(key)) {
          const m = byKey.get(key);
          if (!m.offsets.includes(g.offsets[0])) m.offsets.push(g.offsets[0]);
        } else {
          const m = { offsets: [...g.offsets], decls: g.decls };
          byKey.set(key, m);
          merged.push(m);
        }
      }
      groups = merged;
    }
    // from / to は 0% と 100% だけでできているときに限って使う
    const onlyEnds = steps.every((st) => st.offset === 0 || st.offset === 100);
    const selOf = (off) => {
      if (short && onlyEnds && off === 0) return 'from';
      if (short && onlyEnds && off === 100) return 'to';
      return `${fmtNum(off)}%`;
    };
    const body = groups.map((g) => {
      const sel = g.offsets.map(selOf).join(', ');
      if (!g.decls.length) return `${INDENT}${sel} {}`;
      if (short && g.decls.length === 1) {
        const [p, v] = g.decls[0];
        return `${INDENT}${sel} { ${p}: ${v}; }`;
      }
      return `${INDENT}${sel} {\n${declsToText(g.decls, INDENT + INDENT)}\n${INDENT}}`;
    }).join('\n');
    return `@keyframes ${a.name} {\n${body}\n}`;
  }).join('\n\n');
}

/* ---------- プレビュー用 CSS ---------- */

export function buildPreviewCss(state) {
  const decls = buildDeclarations(state, { format: 'longhand', omitDefaults: false });
  return `#stage .pv-target {\n${declsToText(decls, INDENT)}\n}\n\n${buildKeyframes(state)}`;
}

/* ---------- 簡易シンタックスハイライト ---------- */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function highlight(text) {
  return text.split('\n').map((line) => {
    let m = line.match(/^(\s*)(@keyframes)(\s+)(\S+)(\s*)(\{)$/);
    if (m) {
      return `${m[1]}<span class="tok-at">${m[2]}</span>${m[3]}<span class="tok-value">${esc(m[4])}</span>${m[5]}<span class="tok-punct">{</span>`;
    }
    m = line.match(/^(\s*)([-a-zA-Z]+)(\s*:\s*)(.*?)(;)$/);
    if (m) {
      return `${m[1]}<span class="tok-prop">${esc(m[2])}</span><span class="tok-punct">${esc(m[3])}</span><span class="tok-value">${esc(m[4])}</span><span class="tok-punct">;</span>`;
    }
    const SEL = '(?:from|to|[\\d.]+%)(?:,\\s*(?:from|to|[\\d.]+%))*';
    m = line.match(new RegExp(`^(\\s*)(${SEL})(\\s*\\{\\s*)([-a-zA-Z]+)(\\s*:\\s*)(.*?)(;)(\\s*\\})$`));
    if (m) {
      return `${m[1]}${esc(m[2])}<span class="tok-punct">${m[3]}</span><span class="tok-prop">${esc(m[4])}</span><span class="tok-punct">${esc(m[5])}</span><span class="tok-value">${esc(m[6])}</span><span class="tok-punct">;${m[8]}</span>`;
    }
    m = line.match(new RegExp(`^(\\s*)(${SEL})(\\s*)(\\{\\}?|\\})$`));
    if (m) return `${m[1]}${esc(m[2])}${m[3]}<span class="tok-punct">${m[4]}</span>`;
    return esc(line).replace(/([{}])/g, '<span class="tok-punct">$1</span>');
  }).join('\n');
}
