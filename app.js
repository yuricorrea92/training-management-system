// AN Training Hub — app start, sign-in, layout and navigation
import {
  connect, sb, S, L, E, lang, setLang, DEMO, loadAll, routes, actions, go, currentRoute, toast,
  openModal, closeModal, modalMsg, busy, avatar, can, isAdmin, isEmployee, isStaff, myAssignments, opts, compressImage, log,
} from './core.js';
import './employee.js';
import './admin.js';

const root = document.getElementById('root');
const initialHash = location.hash;               // invite / password links arrive here
const needsPassword = /type=(invite|recovery|signup)/.test(initialHash);

/* ---------------- navigation menu ---------------- */
function navItems() {
  const mine = myAssignments().length > 0;
  const unread = S.n.filter(n => !n.read_at).length;
  if (isEmployee()) return [
    { group: null, items: [
      { r: 'home', ico: '⌂', t: L('Home', 'Início') },
      { r: 'my', ico: '▶', t: L('My training', 'Meus treinamentos') },
      { r: 'mycerts', ico: '🎓', t: L('Certificates', 'Certificados') },
      { r: 'notifications', ico: '🔔', t: L('Notifications', 'Notificações'), count: unread },
    ] },
  ];
  const groups = [
    { group: L('Overview', 'Visão geral'), items: [
      (isAdmin() || can('view_reports')) && { r: 'dashboard', ico: '◧', t: L('Dashboard', 'Painel') },
      can('view_reports') && { r: 'reports', ico: '▤', t: L('Reports', 'Relatórios') },
      can('view_reports') && { r: 'matrix', ico: '▦', t: L('Training matrix', 'Matriz de treinamentos') },
    ] },
    { group: L('People', 'Pessoas'), items: [
      can('manage_employees') && { r: 'employees', ico: '👥', t: L('Employees', 'Funcionários') },
      can('assign_training') && { r: 'assignments', ico: '✎', t: L('Assignments', 'Atribuições') },
    ] },
    { group: L('Content', 'Conteúdo'), items: [
      can('manage_courses') && { r: 'courses', ico: '📚', t: L('Courses', 'Cursos') },
    ] },
    { group: L('Records', 'Registros'), items: [
      can('view_history') && { r: 'certificates', ico: '🎓', t: L('Certificates', 'Certificados') },
      can('view_audit') && { r: 'audit', ico: '🕑', t: L('Audit log', 'Auditoria') },
    ] },
    { group: L('Me', 'Eu'), items: [
      mine && { r: 'my', ico: '▶', t: L('My training', 'Meus treinamentos') },
      { r: 'notifications', ico: '🔔', t: L('Notifications', 'Notificações'), count: unread },
      (can('manage_structure') || isAdmin()) && { r: 'settings', ico: '⚙', t: L('Settings', 'Configurações') },
    ] },
  ];
  return groups.map(g => ({ ...g, items: g.items.filter(Boolean) })).filter(g => g.items.length);
}
export function homeRoute() {
  if (isEmployee()) return 'home';
  if (isAdmin() || can('view_reports')) return 'dashboard';
  return navItems()[0]?.items[0]?.r || 'my';
}

/* ---------------- layout ---------------- */
function shellHtml() {
  const me = S.me || { full_name: S.p.full_name, photo_url: null };
  const nav = navItems().map(g => (g.group ? `<div class="side-group">${E(g.group)}</div>` : '') +
    g.items.map(i => `<button class="side-link" data-go="${i.r}"><span class="ico">${i.ico}</span>${E(i.t)}${i.count ? `<span class="count">${i.count}</span>` : ''}</button>`).join('')).join('');
  const bottom = isEmployee() ? `<nav class="bottomnav">${navItems()[0].items.map(i => `<button data-go="${i.r}"><span>${i.ico}</span>${E(i.t.split(' ')[0])}</button>`).join('')}</nav>` : '';
  const unread = S.n.filter(n => !n.read_at).length;
  return `<div class="shell ${isEmployee() ? 'employee' : ''}" id="shell">
    <aside class="sidebar">
      <div class="side-brand" data-go="${homeRoute()}"><small>APPLIED NUTRITION</small>Training Hub</div>
      ${nav}
      <div class="side-foot">
        <div class="me">${avatar(me)}<div><b>${E(me.full_name || S.p.full_name || '')}</b><small>${E(roleLabelSafe())}</small></div></div>
        <button class="side-link" data-act="changePassword"><span class="ico">🔒</span>${L('Change password', 'Alterar senha')}</button>
        <button class="side-link" data-act="logout"><span class="ico">↪</span>${L('Sign out', 'Sair')}</button>
      </div>
    </aside>
    <div class="main">
      <div class="topbar">
        <button class="iconbtn menubtn" data-act="drawer" aria-label="Menu">☰</button>
        <div class="top-actions">
          <div class="lang"><button class="${lang === 'en' ? 'on' : ''}" data-act="lang" data-l="en">EN</button><button class="${lang === 'pt' ? 'on' : ''}" data-act="lang" data-l="pt">PT</button></div>
          <button class="iconbtn" data-go="notifications" aria-label="${L('Notifications', 'Notificações')}">🔔${unread ? '<span class="dot"></span>' : ''}</button>
        </div>
      </div>
      <main class="view" id="view"></main>
    </div>
    ${bottom}
  </div>`;
}
const roleLabelSafe = () => ({ employee: L('Employee', 'Funcionário'), trainer: L('Trainer', 'Instrutor'), manager: L('Manager', 'Gestor'), admin: L('Administrator', 'Administrador') }[S.p.app_role] || S.p.app_role);

export function renderShell() { root.innerHTML = shellHtml(); renderView(); }

export function renderView() {
  const view = document.getElementById('view'); if (!view) return;
  let { name, arg } = currentRoute();
  if (name === 'home' && !isEmployee()) { name = homeRoute(); }
  const page = routes[name];
  if (!page || (page.allowed && !page.allowed())) { go(homeRoute()); return; }
  view.innerHTML = page.render(arg);
  page.after?.(arg, view);
  document.querySelectorAll('[data-go]').forEach(b => b.classList.toggle('active', b.dataset.go === (page.nav || name)));
  document.getElementById('shell')?.classList.remove('drawer');
  document.title = (page.title ? page.title() + ' · ' : '') + 'AN Training Hub';
}

/* reload data from the server and redraw */
export async function refresh() { await loadAll(); renderShell(); }
actions.refresh = refresh;
actions.rerender = () => renderView();
actions.reshell = () => renderShell();

/* ---------------- events ---------------- */
document.addEventListener('click', async ev => {
  const g = ev.target.closest('[data-go]');
  if (g && !ev.target.closest('[data-act]')) { ev.preventDefault(); go(g.dataset.go); return; }
  const a = ev.target.closest('[data-act]');
  if (a && actions[a.dataset.act]) {
    ev.preventDefault();
    try { await actions[a.dataset.act](a.dataset, a, ev); }
    catch (err) { console.error(err); toast(err?.message || String(err), true); }
  }
});
const onInput = ev => { const el = ev.target.closest('[data-input]'); if (el && actions[el.dataset.input]) actions[el.dataset.input](el, ev); };
document.addEventListener('input', onInput);
document.addEventListener('change', ev => { if (ev.target.matches('select,[type=date],[type=checkbox],[type=radio],[type=file]')) onInput(ev); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && document.querySelector('.modal')) closeModal();
  if (ev.key === 'Enter' && ev.target.closest('.auth-card input')) actions.login({}, document.getElementById('signin'));
});
window.addEventListener('hashchange', () => { if (S.p) renderView(); });

actions.drawer = () => document.getElementById('shell').classList.toggle('drawer');
actions.lang = d => { setLang(d.l); S.p ? renderShell() : renderAuth(); };
actions.changePassword = () => {
  const m = openModal({ title: L('Change password', 'Alterar senha'),
    body: `<div class="field"><label class="lbl">${L('New password', 'Nova senha')}</label><input id="cp1" type="password" autocomplete="new-password"></div>
      <div class="field"><label class="lbl">${L('Repeat password', 'Repita a senha')}</label><input id="cp2" type="password" autocomplete="new-password"><span class="help">${L('At least 8 characters.', 'Pelo menos 8 caracteres.')}</span></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="cpGo">${L('Save password', 'Salvar senha')}</button>` });
  m.querySelector('#cpGo').onclick = ev => busy(ev.currentTarget, async () => {
    const a = m.querySelector('#cp1').value, b = m.querySelector('#cp2').value;
    if (a.length < 8) return modalMsg(m, L('Use at least 8 characters.', 'Use pelo menos 8 caracteres.'));
    if (a !== b) return modalMsg(m, L('The two passwords are different.', 'As duas senhas são diferentes.'));
    const { error } = await sb.auth.updateUser({ password: a }); if (error) return modalMsg(m, error.message);
    closeModal(); toast(L('Password changed.', 'Senha alterada.'));
  });
};
actions.logout = async () => { await sb.auth.signOut(); location.hash = ''; location.reload(); };

/* ---------------- sign-in screens ---------------- */
function authFrame(inner) {
  return `<div class="auth-wrap">
    <div class="auth-brand">
      <div class="logo">APPLIED NUTRITION</div>
      <div><h1>Training Hub</h1><p>${L('Learn, develop and stay compliant — all your training in one place.', 'Aprenda, desenvolva-se e mantenha a conformidade — todos os seus treinamentos em um só lugar.')}</p>
        <div class="auth-points">
          <div><span>✓</span>${L('Complete training on any device', 'Faça os treinamentos em qualquer aparelho')}</div>
          <div><span>✓</span>${L('Certificates stored automatically', 'Certificados guardados automaticamente')}</div>
          <div><span>✓</span>${L('Reminders before anything expires', 'Avisos antes de algo vencer')}</div>
        </div></div>
      <div class="small" style="opacity:.6">Training &amp; Development</div>
    </div>
    <div class="auth-form"><div class="auth-card">
      <div class="lang" style="width:max-content;margin:0 0 26px auto"><button class="${lang === 'en' ? 'on' : ''}" data-act="lang" data-l="en">English</button><button class="${lang === 'pt' ? 'on' : ''}" data-act="lang" data-l="pt">Português</button></div>
      ${inner}
    </div></div></div>`;
}
let authMode = 'signin';
function renderAuth(msg = '', kind = 'err') {
  const m = msg ? `<div class="msg ${kind}">${E(msg)}</div>` : '';
  if (authMode === 'setpass') {
    root.innerHTML = authFrame(`<h2>${L('Create your password', 'Crie a sua senha')}</h2><p class="muted">${L('Choose a password to finish setting up your account.', 'Escolha uma senha para terminar de configurar a sua conta.')}</p>${m}
      <div class="field"><label class="lbl">${L('New password', 'Nova senha')}</label><input id="np1" type="password" autocomplete="new-password"></div>
      <div class="field"><label class="lbl">${L('Repeat password', 'Repita a senha')}</label><input id="np2" type="password" autocomplete="new-password"><span class="help">${L('At least 8 characters.', 'Pelo menos 8 caracteres.')}</span></div>
      <button class="btn lg block" data-act="setPassword">${L('Save password', 'Salvar senha')}</button>`);
    return;
  }
  const signup = authMode === 'signup';
  root.innerHTML = authFrame(`<h2>${signup ? L('Set up your account', 'Configure sua conta') : L('Welcome back', 'Bem-vindo de volta')}</h2>
    <p class="muted" style="margin-top:0">${signup ? L('Use the work email your manager registered.', 'Use o e-mail de trabalho registrado pelo seu gestor.') : L('Sign in with your work email.', 'Entre com o seu e-mail de trabalho.')}</p>${m}
    <div class="field"><label class="lbl">${L('Work email', 'E-mail de trabalho')}</label><input id="email" type="email" autocomplete="email"></div>
    <div class="field"><label class="lbl">${L('Password', 'Senha')}</label><input id="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}"></div>
    <button class="btn lg block" id="signin" data-act="${signup ? 'signup' : 'login'}">${signup ? L('Create account', 'Criar conta') : L('Sign in', 'Entrar')}</button>
    <div class="auth-links">
      ${signup ? '' : `<button class="linkbtn" data-act="forgot">${L('Forgot password?', 'Esqueceu a senha?')}</button>`}
      ${signup ? `<button class="linkbtn" data-act="authMode" data-m="signin">${L('← Back to sign in', '← Voltar para entrar')}</button>` : `<span class="small muted" style="padding:4px 0">${L('No login yet? Ask your manager.', 'Ainda sem acesso? Fale com o seu gestor.')}</span>`}
    </div>
    ${DEMO ? `<div class="msg info" style="margin-top:20px">${L('Demo: use admin@demo.com or employee@demo.com with any password.', 'Demonstração: use admin@demo.com ou employee@demo.com com qualquer senha.')}</div>` : ''}`);
}
actions.authMode = d => { authMode = d.m; renderAuth(); };
actions.login = async (d, btn) => {
  const email = document.getElementById('email')?.value.trim(), password = document.getElementById('password')?.value;
  if (!email || !password) return renderAuth(L('Enter your email and password.', 'Informe o e-mail e a senha.'));
  await busy(btn, async () => {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return renderAuth(error.message === 'Invalid login credentials' ? L('Email or password is incorrect.', 'E-mail ou senha incorretos.') : error.message);
    await boot();
  });
};
actions.signup = async (d, btn) => {
  const email = document.getElementById('email').value.trim(), password = document.getElementById('password').value;
  if (!email || password.length < 8) return renderAuth(L('Enter your email and a password with at least 8 characters.', 'Informe o e-mail e uma senha com pelo menos 8 caracteres.'));
  await busy(btn, async () => {
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: {}, emailRedirectTo: location.origin + location.pathname } });
    if (error) return renderAuth(error.message);
    if (data.session) return boot();
    authMode = 'signin'; renderAuth(L('Account created. Check your email to confirm, then sign in.', 'Conta criada. Confirme pelo e-mail e depois entre.'), 'ok');
  });
};
actions.forgot = async () => {
  const email = document.getElementById('email').value.trim();
  if (!email) return renderAuth(L('Type your work email first, then tap “Forgot password?”.', 'Digite primeiro o seu e-mail e depois toque em “Esqueceu a senha?”.'));
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  renderAuth(error ? L('We could not send the email. Ask your manager or Training & Development to set a new password for you.', 'Não foi possível enviar o e-mail. Peça ao seu gestor ou ao Training & Development para definir uma nova senha para você.')
    : L('If this email is registered, you will receive a link to reset your password. If it does not arrive, ask your manager.', 'Se este e-mail estiver cadastrado, você vai receber um link para redefinir a senha. Se não chegar, fale com o seu gestor.'), error ? 'err' : 'ok');
};
actions.setPassword = async (d, btn) => {
  const a = document.getElementById('np1').value, b = document.getElementById('np2').value;
  if (a.length < 8) return renderAuth(L('Use at least 8 characters.', 'Use pelo menos 8 caracteres.'));
  if (a !== b) return renderAuth(L('The two passwords are different.', 'As duas senhas são diferentes.'));
  await busy(btn, async () => {
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return renderAuth(error.message);
    authMode = 'signin'; toast(L('Password saved.', 'Senha salva.')); history.replaceState(null, '', location.pathname + location.search); await boot();
  });
};

/* ---------------- start ---------------- */
async function boot() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { renderAuth(); return; }
  const { data: p, error } = await sb.from('profiles').select('*').eq('id', user.id).single();
  if (error || !p) { renderAuth(error?.message || L('Profile not found.', 'Perfil não encontrado.')); return; }
  if (p.active === false) { await sb.auth.signOut(); renderAuth(L('Your account is inactive. Please contact Training & Development.', 'A sua conta está inativa. Fale com Training & Development.')); return; }
  S.p = p;
  root.innerHTML = '<div class="loading"><div><div class="spinner"></div>' + L('Loading your training…', 'Carregando seus treinamentos…') + '</div></div>';
  await loadAll();
  if (!location.hash || location.hash.includes('access_token') || location.hash.includes('error=')) history.replaceState(null, '', location.pathname + location.search + '#/' + homeRoute());
  renderShell();
  if (isEmployee()) setTimeout(checkOnboarding, 150);
}

/* employees complete their own details the first time */
function needsOnboarding() {
  const e = S.me;
  return isEmployee() && (!e || !e.full_name || e.full_name === 'Pending registration' || !e.department_id || !e.job_role_id || !e.shift_id || e.profile_completed === false);
}
function checkOnboarding() {
  if (!needsOnboarding()) return;
  const e = S.me || {};
  const m = openModal({
    title: L('Complete your registration', 'Complete o seu cadastro'),
    body: `<p class="muted" style="margin-top:0">${L('Fill in your details once before starting your training.', 'Preencha os seus dados uma vez antes de começar os treinamentos.')}</p>
      <div class="field"><label class="lbl">${L('Full name', 'Nome completo')}</label><input id="obName" autocomplete="name" value="${E(e.full_name && e.full_name !== 'Pending registration' ? e.full_name : '')}"></div>
      <div class="field"><label class="lbl">${L('Department', 'Departamento')}</label><select id="obDept">${opts(S.d.filter(x => x.active !== false), e.department_id, L('Select…', 'Selecione…'))}</select></div>
      <div class="field"><label class="lbl">${L('Job role', 'Cargo')}</label><select id="obRole"></select></div>
      <div class="field"><label class="lbl">${L('Shift', 'Turno')}</label><select id="obShift">${opts(S.s, e.shift_id, L('Select…', 'Selecione…'))}</select></div>`,
    foot: `<button class="btn" id="obSave">${L('Save and continue', 'Salvar e continuar')}</button>`,
  });
  m.querySelector('.x').remove();
  const dept = m.querySelector('#obDept'), role = m.querySelector('#obRole');
  const roles = () => { role.innerHTML = opts(S.r.filter(r => !dept.value || r.department_id === dept.value), e.job_role_id, L('Select…', 'Selecione…')); };
  dept.onchange = roles; roles();
  m.querySelector('#obSave').onclick = ev => busy(ev.currentTarget, async () => {
    const v = { p_full_name: m.querySelector('#obName').value.trim(), p_department_id: dept.value, p_job_role_id: role.value, p_shift_id: m.querySelector('#obShift').value };
    if (!v.p_full_name || !v.p_department_id || !v.p_job_role_id || !v.p_shift_id) return modalMsg(m, L('Please fill in every field.', 'Preencha todos os campos.'));
    const { error } = await sb.rpc('complete_my_employee_profile', v);
    if (error) return modalMsg(m, error.message);
    closeModal(); await refresh(); toast(L('Registration complete. Welcome!', 'Cadastro concluído. Bem-vindo!'));
  });
}

/* employees add their own photo (once, or again when an admin allows it) */
actions.uploadMyPhoto = async (d, btn) => {
  const input = document.getElementById('myPhoto'), f = input?.files?.[0];
  if (!f) { input?.click(); return; }
  const e = S.me; if (!e) return;
  if (e.photo_url && !e.photo_change_authorized) return toast(L('An admin needs to allow a new photo first.', 'Um administrador precisa autorizar a troca da foto.'), true);
  await busy(btn, async () => {
    const photo = await compressImage(f);
    const { error } = await sb.from('employee_directory').update({ photo_url: photo, photo_change_authorized: false }).eq('auth_user_id', S.p.id);
    if (error) throw error;
    await log(e.photo_url ? 'employee_photo_changed' : 'employee_photo_uploaded', 'employee', S.p.id, { employee: e.full_name || '' });
    toast(L('Photo saved.', 'Foto salva.')); await refresh();
  });
};

(async () => {
  await connect();
  if (DEMO) document.body.insertAdjacentHTML('beforeend', '<div class="demo-flag">DEMO</div>');
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') { authMode = 'setpass'; renderAuth(); } });
  const { data: { session } } = await sb.auth.getSession();
  if (session && needsPassword) { authMode = 'setpass'; renderAuth(); return; }
  if (session) boot(); else renderAuth();
})();
