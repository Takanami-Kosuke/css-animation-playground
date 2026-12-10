// cubic-bezier() をドラッグで編集する SVG エディタ

const NS = 'http://www.w3.org/2000/svg';
const Y_MIN = -0.6;
const Y_MAX = 1.6;
const W = 100;
const H = (Y_MAX - Y_MIN) * 100; // 220
const PAD = 6;

const sx = (x) => x * W;
const sy = (y) => (Y_MAX - y) * 100;
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

export function createBezierEditor(initial, onChange) {
  let v = [...initial];

  const root = svg('svg', {
    class: 'bezier',
    viewBox: `${-PAD} ${-PAD} ${W + PAD * 2} ${H + PAD * 2}`,
    role: 'img',
    'aria-label': 'cubic-bezier curve editor',
  });
  root.style.aspectRatio = `${W + PAD * 2} / ${H + PAD * 2}`;

  root.append(svg('rect', { class: 'unit-box', x: 0, y: sy(1), width: W, height: 100 }));
  for (const y of [0, 0.5, 1]) {
    root.append(svg('line', { class: 'grid-line', x1: 0, x2: W, y1: sy(y), y2: sy(y) }));
  }
  const l1 = svg('line', { class: 'handle-line' });
  const l2 = svg('line', { class: 'handle-line' });
  const curve = svg('path', { class: 'curve' });
  const h1 = svg('circle', { class: 'handle', r: 5, tabindex: 0, 'aria-label': 'P1' });
  const h2 = svg('circle', { class: 'handle', r: 5, tabindex: 0, 'aria-label': 'P2' });
  root.append(l1, l2, curve, h1, h2);

  const draw = () => {
    const [x1, y1, x2, y2] = v;
    curve.setAttribute('d', `M${sx(0)},${sy(0)} C${sx(x1)},${sy(y1)} ${sx(x2)},${sy(y2)} ${sx(1)},${sy(1)}`);
    const cy = (y) => sy(Math.min(Y_MAX, Math.max(Y_MIN, y)));
    Object.entries({ x1: sx(0), y1: sy(0), x2: sx(x1), y2: cy(y1) }).forEach(([k, val]) => l1.setAttribute(k, val));
    Object.entries({ x1: sx(1), y1: sy(1), x2: sx(x2), y2: cy(y2) }).forEach(([k, val]) => l2.setAttribute(k, val));
    h1.setAttribute('cx', sx(x1)); h1.setAttribute('cy', cy(y1));
    h2.setAttribute('cx', sx(x2)); h2.setAttribute('cy', cy(y2));
  };

  const toValue = (e) => {
    const pt = root.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(root.getScreenCTM().inverse());
    const x = Math.min(1, Math.max(0, p.x / W));
    const y = Math.min(Y_MAX, Math.max(Y_MIN, Y_MAX - p.y / 100));
    return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
  };

  const bindDrag = (handle, idx) => {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const [x, y] = toValue(ev);
        v[idx] = x;
        v[idx + 1] = y;
        draw();
        onChange([...v]);
      };
      const up = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
    // キーボード操作（矢印キーで 0.01、Shift で 0.1）
    handle.addEventListener('keydown', (e) => {
      const d = e.shiftKey ? 0.1 : 0.01;
      const map = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] };
      if (!map[e.key]) return;
      e.preventDefault();
      const r = (n) => Math.round(n * 100) / 100;
      v[idx] = r(Math.min(1, Math.max(0, v[idx] + map[e.key][0])));
      v[idx + 1] = r(v[idx + 1] + map[e.key][1]);
      draw();
      onChange([...v]);
    });
  };
  bindDrag(h1, 0);
  bindDrag(h2, 2);

  draw();
  return {
    node: root,
    set(next) {
      v = [...next];
      draw();
    },
  };
}
