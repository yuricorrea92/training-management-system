// AN Training Hub — core: connection, state, language, helpers, modals, router

const SUPABASE_URL = 'https://ukfhcbfgmllriyrnzhps.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Ye6E4jBBObcR_WK-On2_og_BW2PNzCU';

export const DEMO = new URLSearchParams(location.search).has('demo') || window.AN_DEMO === true;
export let sb;
export async function connect() {
  if (DEMO) { const m = await import('./demo.js'); sb = m.createDemoClient(); }
  else { const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'); sb = createClient(SUPABASE_URL, SUPABASE_KEY); }
  return sb;
}

/* ---------------- state ---------------- */
export const S = {
  p: null,          // my profile (profiles row)
  me: null,         // my employee_directory row
  myPerms: [],
  c: [], a: [], co: [], d: [], r: [], s: [], at: [], n: [], audit: [],
  targets: [], ack: [], ext: [], e: [], people: [],
  f: {},            // filter values per page
};

/* ---------------- language ---------------- */
export let lang = (() => { try { return localStorage.getItem('an_lang') || 'en'; } catch { return 'en'; } })();
export const L = (en, pt) => (lang === 'pt' ? pt : en);
export function setLang(l) {
  lang = l; try { localStorage.setItem('an_lang', l); } catch {}
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : 'en';
}
document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';

/* ---------------- small helpers ---------------- */
export const E = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
export const fmt = d => (d ? new Date(d).toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const fmtTime = d => (d ? new Date(d).toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
export const pick = (o, f) => (!o ? '' : lang === 'pt' ? (o[f + '_pt'] || o[f] || '') : (o[f] || ''));
export const courseOf = a => a?.course_versions?.courses || S.c.find(c => c.id === a?.course_versions?.course_id) || null;
export const courseTitle = a => pick(courseOf(a), 'title') || L('Training', 'Treinamento');
export const initials = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
export const avatar = (e, cls = '') => e?.photo_url
  ? `<img class="avatar ${cls}" src="${E(e.photo_url)}" alt="">`
  : `<div class="avatar ${cls}">${E(initials(e?.full_name))}</div>`;
export const empByUser = uid => S.people.find(e => e.auth_user_id === uid);
export const nameOf = uid => empByUser(uid)?.full_name || '—';
export const deptName = id => S.d.find(x => x.id === id)?.name || '—';
export const roleName = id => S.r.find(x => x.id === id)?.name || '—';
export const shiftName = id => S.s.find(x => x.id === id)?.name || '—';
export const roleLabel = r => ({ employee: L('Employee', 'Funcionário'), trainer: L('Trainer', 'Instrutor'), manager: L('Manager', 'Gestor'), admin: L('Admin', 'Administrador') }[r] || r || '—');
export const isAdmin = () => S.p?.app_role === 'admin';
export const isEmployee = () => S.p?.app_role === 'employee';
export const isStaff = () => ['trainer', 'manager', 'admin'].includes(S.p?.app_role);
export const can = k => isAdmin() || S.myPerms.includes(k);
export const opts = (list, sel, first, label = x => x.name) =>
  (first != null ? `<option value="">${E(first)}</option>` : '') + list.map(x => `<option value="${E(x.id)}" ${x.id === sel ? 'selected' : ''}>${E(label(x))}</option>`).join('');
export function csvDownload(rows, filename) {
  const csv = rows.map(r => r.map(v => '"' + String(v ?? '').replaceAll('"', '""') + '"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function log(action, entity_type, entity_id, details = {}) {
  try { await sb.rpc('admin_log', { p_action: action, p_entity_type: entity_type, p_entity_id: entity_id, p_details: details }); } catch {}
}

/* Make a small JPEG from a photo so it loads fast everywhere */
export function compressImage(file, max = 480) {
  return new Promise((ok, no) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => no(new Error(L('This file is not a valid image.', 'Este arquivo não é uma imagem válida.')));
    img.src = url;
  });
}

/* storage://bucket/path → temporary link */
const signedCache = new Map();
export async function mediaUrl(u) {
  if (!u || !u.startsWith('storage://')) return u;
  if (signedCache.has(u)) return signedCache.get(u);
  const [bucket, ...rest] = u.slice(10).split('/');
  const { data, error } = await sb.storage.from(bucket).createSignedUrl(rest.join('/'), 3600);
  if (error) return null;
  signedCache.set(u, data.signedUrl); return data.signedUrl;
}

/* ---------------- assignment status ---------------- */
export const extensions = id => S.ext.filter(x => x.assignment_id === id).sort((a, b) => new Date(b.changed_at) - new Date(a.changed_at));
export const completionOf = a => S.co.find(c => c.assignment_id === a.id);
export const attemptsOf = id => S.at.filter(x => x.assignment_id === id);
export const maxAttempts = a => a?.course_versions?.max_attempts || 3;
export function statusOf(a) {
  if (a.status === 'cancelled') return 'cancelled';
  if (a.status === 'completed') {
    const c = completionOf(a);
    if (c?.valid_until && new Date(c.valid_until) < new Date()) return 'expired';
    return 'completed';
  }
  if (a.status === 'failed') return 'failed';
  if (a.due_at && new Date(a.due_at) < new Date()) return 'overdue';
  return a.status === 'in_progress' ? 'in_progress' : 'not_started';
}
export const STATUS = {
  completed: ['green', () => L('Completed', 'Concluído')],
  expired: ['red', () => L('Expired', 'Vencido')],
  failed: ['red', () => L('Failed', 'Reprovado')],
  overdue: ['red', () => L('Overdue', 'Atrasado')],
  in_progress: ['amber', () => L('In progress', 'Em andamento')],
  not_started: ['', () => L('Not started', 'Não iniciado')],
  cancelled: ['', () => L('Cancelled', 'Cancelado')],
};
export const statusText = a => STATUS[statusOf(a)][1]();
export const badge = a => {
  const s = statusOf(a), [tone, txt] = STATUS[s];
  return `<span class="badge ${tone}">${E(txt())}</span>` + (extensions(a.id).length && s !== 'completed' ? ` <span class="badge blue">${L('Extended', 'Prorrogado')}</span>` : '');
};
/* Is this completion expiring in the next 30 days? */
export function bucket(a, type) {
  const now = new Date(), soon = new Date(Date.now() + 30 * 864e5), c = completionOf(a), s = statusOf(a);
  switch (type) {
    case 'all': return s !== 'cancelled';
    case 'completed': return a.status === 'completed';
    case 'expiring': return s === 'completed' && !!c?.valid_until && new Date(c.valid_until) <= soon && new Date(c.valid_until) >= now;
    default: return s === type;
  }
}
/* assignments that belong to employees I can see */
export const staffAssignments = () => {
  const ids = new Set(S.e.map(e => e.auth_user_id).filter(Boolean));
  return S.a.filter(a => ids.has(a.user_id));
};
export const myAssignments = () => S.a.filter(a => a.user_id === S.p.id && a.status !== 'cancelled');

/* ---------------- data loading ---------------- */
export async function loadAll() {
  const q = await Promise.all([
    sb.from('courses').select('*,course_versions(*)').order('title'),
    sb.from('assignments').select('*,course_versions(*,courses(*))').order('assigned_at', { ascending: false }),
    sb.from('completions').select('*,course_versions(*,courses(*))').order('completed_at', { ascending: false }),
    sb.from('departments').select('*').order('name'),
    sb.from('job_roles').select('*').order('name'),
    sb.from('shifts').select('*').order('name'),
    sb.from('attempts').select('assignment_id,attempt_number,score,passed').order('attempt_number', { ascending: false }),
    sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(100),
    isStaff() ? sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(500) : Promise.resolve({ data: [] }),
    sb.from('course_department_targets').select('*'),
    sb.from('training_acknowledgements').select('*').order('acknowledged_at', { ascending: false }),
    sb.from('assignment_due_extensions').select('*').order('changed_at', { ascending: false }),
    sb.from('employee_directory').select('*,departments(name),job_roles(name),shifts(name)').order('full_name'),
    sb.from('user_permissions').select('permission_key,allowed').eq('user_id', S.p.id),
  ]);
  [S.c, S.a, S.co, S.d, S.r, S.s, S.at, S.n, S.audit, S.targets, S.ack, S.ext] = q.slice(0, 12).map(x => x.data || []);
  const dir = q[12].data || [];
  S.me = dir.find(x => x.auth_user_id === S.p.id) || null;
  // Built-in admin accounts are not employees
  S.e = dir.filter(e => !(e.app_role === 'admin' && String(e.employee_id || '').toUpperCase().startsWith('ADMIN-')));
  S.myPerms = (q[13].data || []).filter(x => x.allowed !== false).map(x => x.permission_key);
  S.people = [...S.e];
  if (!S.people.some(e => e.auth_user_id === S.p.id))
    S.people.unshift({ id: 'self', auth_user_id: S.p.id, employee_id: '—', full_name: S.p.full_name || S.p.email || 'Admin', email: S.p.email || '', app_role: S.p.app_role, active: true, photo_url: S.me?.photo_url });
}

/* ---------------- toasts ---------------- */
export function toast(text, err = false) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = text;
  document.getElementById('toasts').append(t); setTimeout(() => t.remove(), err ? 6000 : 3200);
}

/* ---------------- modals ---------------- */
let modalStack = [];
export function openModal({ title, body, foot = '', wide = false, onClose }) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="modal-box ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <div class="modal-head"><h2>${title}</h2><button class="x" data-close aria-label="Close">✕</button></div>
    <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
  m.addEventListener('mousedown', ev => { if (ev.target === m) closeModal(); });
  m.querySelectorAll('[data-close]').forEach(b => b.onclick = () => closeModal());
  m._onClose = onClose;
  document.getElementById('modals').append(m); modalStack.push(m);
  setTimeout(() => { if (!m.contains(document.activeElement)) m.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea')?.focus(); }, 30);
  return m;
}
export function closeModal() { const m = modalStack.pop(); if (m) { m.remove(); m._onClose?.(); } }
export const modalMsg = (m, text, kind = 'err') => {
  let box = m.querySelector('.modal-msg'); if (!box) { box = document.createElement('div'); box.className = 'modal-msg'; m.querySelector('.modal-body').append(box); }
  box.innerHTML = text ? `<div class="msg ${kind}">${E(text)}</div>` : '';
};
export function confirmBox(text, { ok = L('Confirm', 'Confirmar'), danger = false, title = L('Are you sure?', 'Tem certeza?') } = {}) {
  return new Promise(res => {
    let done = false;
    const m = openModal({
      title: E(title), body: `<p style="margin:0">${E(text)}</p>`,
      foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${E(ok)}</button>`,
      onClose: () => { if (!done) res(false); },
    });
    m.querySelector('[data-yes]').onclick = () => { done = true; closeModal(); res(true); };
  });
}
/* run an async button action with a busy state */
export async function busy(btn, fn) {
  if (btn) { btn.disabled = true; btn._t = btn.innerHTML; btn.innerHTML = L('Please wait…', 'Aguarde…'); }
  try { return await fn(); } finally { if (btn) { btn.disabled = false; btn.innerHTML = btn._t; } }
}

/* ---------------- router ---------------- */
export const routes = {};
export const actions = {};
export function go(path) { if (location.hash !== '#/' + path) location.hash = '#/' + path; else window.dispatchEvent(new HashChangeEvent('hashchange')); }
export function currentRoute() { const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/'); return { name: name || 'home', arg: rest.map(decodeURIComponent).join('/') }; }
