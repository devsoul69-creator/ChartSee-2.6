// ChartSee src/utils/dom.js RW1-2026-12-12
// Owner: dom. DOM helpers only, no business logic. Null-safe, never throws.
console.log('ChartSee src/utils/dom.js RW1-2026-12-12 LOADED');

function getDoc(root) {
  if (root && typeof root.getElementById === 'function') return root;
  if (typeof document !== 'undefined') return document;
  return null;
}

export function getById(id, root) {
  try {
    const doc = getDoc(root);
    if (!doc) return null;
    if (typeof id !== 'string' || !id) return null;
    return doc.getElementById(id);
  } catch (_) {
    return null;
  }
}

export function queryAll(selector, root) {
  try {
    const doc = getDoc(root);
    if (!doc || typeof selector !== 'string' || !selector) return [];
    const base = (root && typeof root.querySelectorAll === 'function') ? root : doc;
    if (!base || typeof base.querySelectorAll !== 'function') return [];
    return Array.from(base.querySelectorAll(selector));
  } catch (_) {
    return [];
  }
}

export function queryOne(selector, root) {
  try {
    const doc = getDoc(root);
    if (!doc || typeof selector !== 'string' || !selector) return null;
    const base = (root && typeof root.querySelector === 'function') ? root : doc;
    if (!base || typeof base.querySelector !== 'function') return null;
    return base.querySelector(selector);
  } catch (_) {
    return null;
  }
}

export function on(el, event, handler) {
  try {
    if (!el || typeof el.addEventListener !== 'function') return () => {};
    if (typeof event !== 'string' || typeof handler !== 'function') return () => {};
    el.addEventListener(event, handler);
    return () => {
      try { el.removeEventListener(event, handler); } catch (_) {}
    };
  } catch (_) {
    return () => {};
  }
}

export function setText(el, text) {
  try {
    if (!el) return;
    el.textContent = String(text ?? '');
  } catch (_) {}
}

export function setVisible(el, visible) {
  try {
    if (!el || !el.style) return;
    el.style.display = visible ? '' : 'none';
  } catch (_) {}
}

export function setHtml(el, html) {
  try {
    if (!el) return;
    el.innerHTML = String(html ?? '');
  } catch (_) {}
}

export function createEl(tag, attrs, children) {
  try {
    if (typeof document === 'undefined') return null;
    const el = document.createElement(tag || 'div');
    if (attrs && typeof attrs === 'object') {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text') el.textContent = String(v ?? '');
        else if (k === 'html') el.innerHTML = String(v ?? '');
        else if (k === 'class') el.className = String(v ?? '');
        else el.setAttribute(k, String(v ?? ''));
      }
    }
    if (Array.isArray(children)) {
      for (const c of children) {
        if (typeof c === 'string') el.appendChild(document.createTextNode(c));
        else if (c && typeof c.nodeType === 'number') el.appendChild(c);
      }
    }
    return el;
  } catch (_) {
    return null;
  }
}

export default getById;
