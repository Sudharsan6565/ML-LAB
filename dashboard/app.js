/* app.js — hardened client for GhostServe dashboard */
'use strict';

/* ======== boot diagnostics (keeps blank screens away) ======== */
(function bootDiag() {
  try {
    console.log('✅ app.js loaded');
    const v = (s) => document.querySelector(s);
    if (v('#dom')) v('#dom').textContent = location.host;

    // Global error visibility
    window.addEventListener('error', (e) => {
      console.error('WindowError:', e?.error || e?.message || e);
    });
    window.addEventListener('unhandledrejection', (e) => {
      console.error('UnhandledRejection:', e?.reason || e);
    });
  } catch (e) {
    // If even this fails, at least leave a trace in the console.
    console.error('🔥 app.js boot failure:', e);
  }
})();

/* ======== tiny DOM helpers ======== */
const $ = (q) => document.querySelector(q);
const $$ = (q) => Array.from(document.querySelectorAll(q));
const safeText = (v) => {
  try {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    return JSON.stringify(v, null, 2);
  } catch {
    return String(v);
  }
};
const out = (sel, v) => {
  const el = $(sel);
  if (!el) return;
  el.textContent = safeText(v);
};

/* ======== token handling ======== */
const LS_KEY = 'gs_api_token';
const loadTok = () => {
  try { return localStorage.getItem(LS_KEY) || ''; } catch { return ''; }
};
const saveTok = (t) => {
  try { localStorage.setItem(LS_KEY, (t || '').trim()); } catch {}
};
const setTokState = () => {
  const el = $('#tokState');
  if (!el) return;
  const has = !!loadTok();
  el.textContent = has ? 'token set' : 'no token';
  el.className = 'pill ' + (has ? 'ok' : 'bad');
};
const initToken = () => {
  const inp = $('#apiToken');
  if (!inp) { setTokState(); return; }
  inp.value = loadTok();
  const btn = $('#saveTok');
  if (btn) {
    btn.onclick = () => {
      saveTok(inp.value);
      setTokState();
      // refresh models after token change (some backends gate this)
      refreshModels();
    };
  }
  setTokState();
};

/* ======== fetch utilities (robust) ======== */
const API_BASE =
  (typeof window !== 'undefined' && window.__API_BASE__) ||
  ''; // keep '' to use same-origin

async function hit(path, opts = {}) {
  const url = path.startsWith('http') ? path : API_BASE + path;
  const headers = Object.assign(
    { Accept: 'application/json' },
    opts.headers || {}
  );

  // Only attach token for predict endpoints (keeps /models /healthz public)
  if (url.includes('/api/predict')) {
    const t = loadTok();
    if (t) headers.Authorization = `Bearer ${t}`;
  }

  let body = opts.body;
  if (body && typeof body !== 'string' && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const req = Object.assign(
    { method: 'GET', credentials: 'include', headers },
    opts,
    { headers, body }
  );

  const res = await fetch(url, req);

  // Try to parse JSON on both success and error bodies; fall back to text
  const readBody = async () => {
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      try { return await res.json(); } catch {}
    }
    try { return await res.text(); } catch {}
    return null;
  };

  const payload = await readBody();

  if (!res.ok) {
    const msg =
      typeof payload === 'string'
        ? payload
        : safeText(payload) || `${res.status} ${res.statusText}`;
    const err = new Error(`HTTP ${res.status}: ${msg}`);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}

/* ======== Health section ======== */
function wireHealth() {
  const outEl = '#healthOut';
  const bind = (id, ep) => {
    const b = $(id);
    if (!b) return;
    b.onclick = async () => {
      out(outEl, '…');
      try {
        const j = await hit(ep);
        console.log(ep, j);
        out(outEl, j);
      } catch (e) {
        console.error('health error', e);
        out(outEl, e.message || String(e));
      }
    };
  };
  bind('#btnHealth', '/api/healthz');
  bind('#btnReady', '/api/readyz');
  bind('#btnModels', '/api/models');
}

/* ======== Models ======== */
async function refreshModels() {
  const sel = $('#modelSel');
  if (!sel) return;

  sel.innerHTML = '';
  const add = (val, label = val) => {
    const o = document.createElement('option');
    o.value = val;
    o.textContent = label;
    sel.appendChild(o);
  };

  try {
    const j = await hit('/api/models');
    // Accept a few shapes: {models: [...]}, {data:{models:[...]}} or array
    let models =
      (j && j.models) ||
      (j && j.data && j.data.models) ||
      (Array.isArray(j) ? j : null) ||
      [];
    if (!Array.isArray(models)) models = [];
    if (!models.length) add('', '— no models —');
    models.forEach((m) => add(m));
  } catch (e) {
    console.error('/api/models error', e);
    add('', '— failed to load models —');
  }
}

/* ======== Predict ======== */
function normalizePayload(rawText) {
  // Accept: []  OR  {"inputs":[...]}  OR  {"values":[...]}
  if (!rawText || !rawText.trim()) return { inputs: [] };
  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    // not JSON: treat as a single string input
    return { inputs: [rawText] };
  }

  if (Array.isArray(parsed)) return { inputs: parsed };

  if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.inputs)) return { inputs: parsed.inputs };
    if (Array.isArray(parsed.values)) return { inputs: parsed.values };
  }
  // last resort: wrap the object
  return { inputs: [parsed] };
}

function wirePredict() {
  const btn = $('#btnRun');
  if (!btn) return;

  btn.onclick = async () => {
    const outEl = '#predOut';
    try {
      const sel = $('#modelSel');
      const mdl = sel ? sel.value : '';
      if (!mdl) {
        out(outEl, 'select a model');
        return;
      }

      const ta = $('#payload');
      const normalized = normalizePayload(ta ? ta.value : '');
      console.log('POST /api/predict payload (normalized):', normalized);

      btn.disabled = true;
      out(outEl, 'running…');

      const j = await hit(`/api/predict/${encodeURIComponent(mdl)}`, {
        method: 'POST',
        body: normalized
      });

      console.log('predict response:', j);
      out(outEl, j);
    } catch (e) {
      console.error('predict error', e);
      out('#predOut', e.message || String(e));
    } finally {
      btn.disabled = false;
    }
  };
}

/* ======== optional: seed sample payload ======== */
function seedSamplePayload() {
  const ta = $('#payload');
  if (!ta) return;
  if (!ta.value || !ta.value.trim()) {
    ta.value = JSON.stringify({ inputs: ['hello world'] }, null, 2);
  }
}

/* ======== init ======== */
function init() {
  initToken();
  wireHealth();
  wirePredict();
  seedSamplePayload();
  refreshModels();
}

// Run when ready; also guard for scripts loaded in <head>
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
