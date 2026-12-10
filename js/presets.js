// キーフレームのプリセット
// 各ステップ: { offset: 0-100, props: { ... }, custom: '' }

const s = (offset, props = {}, custom = '') => ({ offset, props, custom });

export const PRESETS = {
  fadeIn: [
    s(0, { opacity: 0 }),
    s(100, { opacity: 1 }),
  ],
  fadeOut: [
    s(0, { opacity: 1 }),
    s(100, { opacity: 0 }),
  ],
  slideInLeft: [
    s(0, { translateX: -200, opacity: 0 }),
    s(100, { translateX: 0, opacity: 1 }),
  ],
  slideInRight: [
    s(0, { translateX: 200, opacity: 0 }),
    s(100, { translateX: 0, opacity: 1 }),
  ],
  slideInUp: [
    s(0, { translateY: 150, opacity: 0 }),
    s(100, { translateY: 0, opacity: 1 }),
  ],
  slideInDown: [
    s(0, { translateY: -150, opacity: 0 }),
    s(100, { translateY: 0, opacity: 1 }),
  ],
  bounce: [
    s(0, { translateY: 0 }),
    s(20, { translateY: 0 }),
    s(40, { translateY: -60 }),
    s(50, { translateY: 0 }),
    s(65, { translateY: -30 }),
    s(80, { translateY: 0 }),
    s(90, { translateY: -8 }),
    s(100, { translateY: 0 }),
  ],
  shake: [
    s(0, { translateX: 0 }),
    s(10, { translateX: -10 }),
    s(20, { translateX: 10 }),
    s(30, { translateX: -10 }),
    s(40, { translateX: 10 }),
    s(50, { translateX: -10 }),
    s(60, { translateX: 10 }),
    s(70, { translateX: -10 }),
    s(80, { translateX: 10 }),
    s(90, { translateX: -10 }),
    s(100, { translateX: 0 }),
  ],
  pulse: [
    s(0, { scale: 1 }),
    s(50, { scale: 1.15 }),
    s(100, { scale: 1 }),
  ],
  rotate: [
    s(0, { rotate: 0 }),
    s(100, { rotate: 360 }),
  ],
  flip: [
    s(0, { perspective: 400, rotateY: 0 }),
    s(50, { perspective: 400, rotateY: 180 }),
    s(100, { perspective: 400, rotateY: 360 }),
  ],
  zoomIn: [
    s(0, { scale: 0.3, opacity: 0 }),
    s(100, { scale: 1, opacity: 1 }),
  ],
  swing: [
    s(0, { rotate: 0 }, 'transform-origin: top center;'),
    s(20, { rotate: 15 }),
    s(40, { rotate: -10 }),
    s(60, { rotate: 5 }),
    s(80, { rotate: -5 }),
    s(100, { rotate: 0 }, 'transform-origin: top center;'),
  ],
  colorShift: [
    s(0, { backgroundColor: '#fd7e14', borderRadius: 0 }),
    s(50, { backgroundColor: '#ff6b6b', borderRadius: 50 }),
    s(100, { backgroundColor: '#fd7e14', borderRadius: 0 }),
  ],
};

export const PRESET_NAMES = Object.keys(PRESETS);

export function clonePreset(name) {
  const src = PRESETS[name] || PRESETS.fadeIn;
  return src.map((st) => ({ offset: st.offset, props: { ...st.props }, custom: st.custom }));
}
