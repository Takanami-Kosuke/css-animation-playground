// [data-tip] を持つ要素にホバー／フォーカスしたとき説明を表示する

export function initTooltip() {
  const tip = document.getElementById('tooltip');
  let current = null;

  const show = (target) => {
    const text = target.getAttribute('data-tip');
    if (!text) return;
    current = target;
    const initial = target.getAttribute('data-tip-initial');
    tip.replaceChildren();
    if (initial) {
      const head = document.createElement('span');
      head.className = 'tooltip-initial';
      head.textContent = `初期値：${initial}`;
      tip.append(head);
    }
    tip.append(document.createTextNode(text));
    tip.hidden = false;
    const r = target.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = r.left;
    let top = r.bottom + 8;
    if (left + tw > window.innerWidth - 8) left = window.innerWidth - tw - 8;
    if (top + th > window.innerHeight - 8) top = r.top - th - 8;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  };
  const hide = () => {
    current = null;
    tip.hidden = true;
  };

  document.addEventListener('mouseover', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t && t !== current) show(t);
    else if (!t && current) hide();
  });
  document.addEventListener('focusin', (e) => {
    const t = e.target.closest('[data-tip]');
    if (t) show(t);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('scroll', hide, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  document.addEventListener('pointerdown', hide);
}
