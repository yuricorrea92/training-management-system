// AN Training Hub — managers & admins: dashboard, reports, matrix, employees, assignments
import {
  sb, S, L, E, fmt, pick, routes, actions, go, toast, openModal, closeModal, modalMsg, confirmBox, busy, avatar, opts, csvDownload, log, compressImage,
  courseTitle, badge, statusOf, statusText, bucket, extensions, completionOf, attemptsOf, staffAssignments, can, isAdmin, isStaff,
  deptName, roleName, shiftName, roleLabel, empByUser, nameOf,
} from './core.js';
import { reportPDF, certificatesPDF } from './pdf.js';
import './admin2.js';

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const activeEmployees = () => S.e.filter(e => e.active !== false && e.profile_completed !== false);
const BUCKETS = () => ({
  all: L('All assignments', 'Todas as atribuições'), completed: L('Completed', 'Concluídos'), in_progress: L('In progress', 'Em andamento'),
  not_started: L('Not started', 'Não iniciados'), overdue: L('Overdue', 'Atrasados'), failed: L('Failed', 'Reprovados'),
  expiring: L('Expiring in 30 days', 'A vencer em 30 dias'), expired: L('Expired', 'Vencidos'),
});
function stats(list = staffAssignments()) {
  const live = list.filter(a => a.status !== 'cancelled');
  const n = t => live.filter(a => bucket(a, t)).length;
  const valid = n('completed') - n('expired');
  return { total: live.length, completed: n('completed'), valid, in_progress: n('in_progress'), not_started: n('not_started'), overdue: n('overdue'), failed: n('failed'), expiring: n('expiring'), expired: n('expired'), compliance: pct(valid, live.length) };
}
const kpi = (label, val, tone, goTo) => `<button class="kpi" data-go="${goTo}"><div class="lbl"><i class="tone ${tone}"></i>${E(label)}</div><div class="val">${E(val)}</div></button>`;
const personCell = e => `<div class="person">${avatar(e)}<div><b>${E(e?.full_name || '—')}</b><small>${E(e?.employee_id || '')}</small></div></div>`;
const empty = (icon, text) => `<div class="empty"><div class="big">${icon}</div>${text}</div>`;

/* ---------------- dashboard ---------------- */
routes.dashboard = {
  title: () => L('Dashboard', 'Painel'), allowed: () => isAdmin() || can('view_reports'),
  render() {
    const s = stats(), A = staffAssignments().filter(a => a.status !== 'cancelled');
    const attention = A.filter(a => ['overdue', 'failed', 'expired'].includes(statusOf(a)))
      .sort((x, y) => new Date(x.due_at || 0) - new Date(y.due_at || 0)).slice(0, 8);
    const depts = S.d.map(d => {
      const ids = new Set(S.e.filter(e => e.department_id === d.id).map(e => e.auth_user_id));
      const r = A.filter(a => ids.has(a.user_id)); return { d, total: r.length, rate: pct(r.filter(a => statusOf(a) === 'completed').length, r.length) };
    }).filter(x => x.total).sort((a, b) => a.rate - b.rate);
    const recent = S.audit.slice(0, 6);
    return `<div class="page-head"><div><h1>${L('Dashboard', 'Painel')}</h1><p>${L('Training compliance across the company.', 'Conformidade dos treinamentos em toda a empresa.')}</p></div>
      <div class="actions">${can('assign_training') ? `<button class="btn" data-act="assignModal">＋ ${L('Assign training', 'Atribuir treinamento')}</button>` : ''}</div></div>
      <div class="kpis">
        ${kpi(L('Compliance', 'Conformidade'), s.total ? s.compliance + '%' : '—', s.compliance >= 90 ? 'green' : s.compliance >= 70 ? 'amber' : 'red', 'report/all')}
        ${kpi(L('Active employees', 'Funcionários ativos'), activeEmployees().length, 'blue', 'employees')}
        ${kpi(L('Overdue', 'Atrasados'), s.overdue, 'red', 'report/overdue')}
        ${kpi(L('In progress', 'Em andamento'), s.in_progress, 'amber', 'report/in_progress')}
        ${kpi(L('Not started', 'Não iniciados'), s.not_started, '', 'report/not_started')}
        ${kpi(L('Failed', 'Reprovados'), s.failed, 'red', 'report/failed')}
        ${kpi(L('Expiring soon', 'A vencer'), s.expiring, 'amber', 'report/expiring')}
        ${kpi(L('Expired', 'Vencidos'), s.expired, 'red', 'report/expired')}
      </div>
      <div class="grid g2">
        <div class="card"><div class="card-head"><div><h2>${L('Needs attention', 'Precisa de atenção')}</h2><div class="small muted">${L('Overdue, failed or expired training', 'Treinamentos atrasados, reprovados ou vencidos')}</div></div><button class="btn ghost sm" data-go="report/overdue">${L('See all', 'Ver todos')}</button></div>
          ${attention.length ? attention.map(a => { const e = empByUser(a.user_id); return `<div class="list-item" style="cursor:pointer" data-go="employee/${e?.id}">${avatar(e)}<div class="grow"><b>${E(e?.full_name || '—')}</b><div class="small muted">${E(courseTitle(a))} · ${statusOf(a) === 'expired' ? L('expired', 'venceu em') + ' ' + fmt(completionOf(a)?.valid_until) : L('due', 'prazo') + ' ' + fmt(a.due_at)}</div></div>${badge(a)}</div>`; }).join('')
            : empty('✅', L('Nothing needs attention. Well done!', 'Nada precisa de atenção. Muito bem!'))}
        </div>
        <div class="card"><div class="card-head"><div><h2>${L('Compliance by department', 'Conformidade por departamento')}</h2><div class="small muted">${L('Lowest first', 'Os mais baixos primeiro')}</div></div></div>
          ${depts.length ? depts.map(x => `<div class="barrow" data-go="report/department:${x.d.id}"><b>${E(x.d.name)}</b><div class="bar ${x.rate >= 90 ? 'green' : ''}"><i style="width:${x.rate}%"></i></div><span>${x.rate}%</span></div>`).join('')
            : empty('📊', L('No assignments yet.', 'Ainda não há atribuições.'))}
        </div>
      </div>
      ${recent.length && can('view_audit') ? `<div class="card"><div class="card-head"><h2>${L('Recent activity', 'Atividade recente')}</h2><button class="btn ghost sm" data-go="audit">${L('Audit log', 'Auditoria')}</button></div>
        ${recent.map(r => `<div class="list-item"><div class="grow"><b>${E(actionLabel(r.action))}</b><div class="small muted">${E(actorName(r.actor_id))} · ${fmt(r.created_at)}</div></div></div>`).join('')}</div>` : ''}`;
  },
};
export const actionLabel = a => ({
  create_employee: L('Employee created', 'Funcionário criado'), update_employee: L('Employee updated', 'Funcionário atualizado'), delete_employee: L('Employee deleted', 'Funcionário excluído'),
  assign_training: L('Training assigned', 'Treinamento atribuído'), create_module: L('Module created', 'Módulo criado'), update_module: L('Module updated', 'Módulo atualizado'),
  update_due_date: L('Due date changed', 'Prazo alterado'), create_course: L('Course created', 'Curso criado'), update_course: L('Course updated', 'Curso atualizado'),
  update_permissions: L('Permissions changed', 'Permissões alteradas'), bulk_import: L('Employees imported', 'Funcionários importados'),
  employee_photo_uploaded: L('Photo added', 'Foto adicionada'), employee_photo_changed: L('Photo changed', 'Foto trocada'), remove_employee_photo: L('Photo removed', 'Foto removida'),
  authorise_photo_change: L('Photo change allowed', 'Troca de foto autorizada'), cancel_assignment: L('Assignment cancelled', 'Atribuição cancelada'),
}[a] || String(a || '—').replaceAll('_', ' '));
export const actorName = id => { const e = empByUser(id); return e ? e.full_name : id === S.p.id ? S.p.full_name || 'Admin' : L('System', 'Sistema'); };

/* ---------------- reports ---------------- */
function reportRows(filter = 'all') {
  const A = staffAssignments().filter(a => a.status !== 'cancelled');
  const [kind, id] = filter.split(':');
  if (kind === 'department') { const u = new Set(S.e.filter(e => e.department_id === id).map(e => e.auth_user_id)); return A.filter(a => u.has(a.user_id)); }
  if (kind === 'course') return A.filter(a => a.course_versions?.course_id === id);
  if (kind === 'employee') { const e = S.e.find(x => x.id === id); return e ? A.filter(a => a.user_id === e.auth_user_id) : []; }
  return A.filter(a => bucket(a, filter));
}
function reportTitle(filter = 'all') {
  const [kind, id] = filter.split(':');
  if (kind === 'department') return L('Department', 'Departamento') + ': ' + deptName(id);
  if (kind === 'course') return L('Training', 'Treinamento') + ': ' + pick(S.c.find(c => c.id === id), 'title');
  if (kind === 'employee') return L('Employee', 'Funcionário') + ': ' + (S.e.find(e => e.id === id)?.full_name || '—');
  return BUCKETS()[filter] || L('Report', 'Relatório');
}
routes.reports = {
  title: () => L('Reports', 'Relatórios'), allowed: () => can('view_reports'),
  render() {
    const s = stats(), A = staffAssignments().filter(a => a.status !== 'cancelled');
    const avg = (() => { const ids = new Set(S.e.map(e => e.auth_user_id)); const c = S.co.filter(x => ids.has(x.user_id)); return c.length ? Math.round(c.reduce((n, x) => n + (Number(x.score) || 0), 0) / c.length) : 0; })();
    const rowsBy = (list, key, label) => list.map(x => { const r = reportRows(key(x)); const done = r.filter(a => statusOf(a) === 'completed').length; return { x, key: key(x), label: label(x), total: r.length, done, rate: pct(done, r.length) }; }).filter(r => r.total);
    const deptRows = rowsBy(S.d, d => 'department:' + d.id, d => d.name), courseRows = rowsBy(S.c, c => 'course:' + c.id, c => pick(c, 'title'));
    const table = (rows, head) => `<div class="table-wrap"><table><tr><th>${head}</th><th>${L('Assigned', 'Atribuídos')}</th><th>${L('Valid', 'Válidos')}</th><th style="width:34%">${L('Compliance', 'Conformidade')}</th></tr>
      ${rows.map(r => `<tr class="click" data-go="report/${r.key}"><td><b>${E(r.label)}</b></td><td>${r.total}</td><td>${r.done}</td><td><div class="barrow" style="grid-template-columns:1fr 44px;padding:0"><div class="bar ${r.rate >= 90 ? 'green' : ''}"><i style="width:${r.rate}%"></i></div><span>${r.rate}%</span></div></td></tr>`).join('')}</table></div>`;
    return `<div class="page-head"><div><h1>${L('Reports', 'Relatórios')}</h1><p>${L('Tap any number or row to see the people behind it.', 'Toque em um número ou em uma linha para ver as pessoas.')}</p></div>
      <div class="actions"><button class="btn ghost" data-act="reportCsv" data-f="all">⬇ CSV</button><button class="btn" data-act="reportPdf" data-f="all">⬇ ${L('Full report PDF', 'Relatório completo PDF')}</button></div></div>
      <div class="kpis">
        ${kpi(L('Assignments', 'Atribuições'), A.length, 'blue', 'report/all')}
        ${kpi(L('Compliance', 'Conformidade'), s.compliance + '%', s.compliance >= 90 ? 'green' : 'amber', 'report/completed')}
        ${kpi(L('Average score', 'Nota média'), avg + '%', 'green', 'certificates')}
        ${kpi(L('Overdue', 'Atrasados'), s.overdue, 'red', 'report/overdue')}
        ${kpi(L('Expiring in 30 days', 'A vencer em 30 dias'), s.expiring, 'amber', 'report/expiring')}
        ${kpi(L('Expired', 'Vencidos'), s.expired, 'red', 'report/expired')}
      </div>
      <div class="card"><h2 style="margin-bottom:12px">${L('By department', 'Por departamento')}</h2>${deptRows.length ? table(deptRows, L('Department', 'Departamento')) : empty('📊', L('No data yet.', 'Ainda sem dados.'))}</div>
      <div class="card"><h2 style="margin-bottom:12px">${L('By training', 'Por treinamento')}</h2>${courseRows.length ? table(courseRows, L('Training', 'Treinamento')) : empty('📊', L('No data yet.', 'Ainda sem dados.'))}</div>`;
  },
};
routes.report = {
  title: () => L('Report', 'Relatório'), nav: 'reports', allowed: () => can('view_reports'),
  render(filter) {
    const rows = reportRows(filter);
    return `<button class="back" data-act="back">← ${L('Back', 'Voltar')}</button>
      <div class="page-head"><div><h1>${E(reportTitle(filter))}</h1><p>${rows.length} ${L('records', 'registros')}</p></div>
      <div class="actions"><button class="btn ghost" data-act="reportCsv" data-f="${E(filter)}">⬇ CSV</button><button class="btn" data-act="reportPdf" data-f="${E(filter)}">⬇ PDF</button></div></div>
      <div class="table-wrap">${rows.length ? `<table><tr><th>${L('Employee', 'Funcionário')}</th><th>${L('Department', 'Departamento')}</th><th>${L('Training', 'Treinamento')}</th><th>Status</th><th>${L('Due', 'Prazo')}</th><th>${L('Score', 'Nota')}</th><th>${L('Valid until', 'Válido até')}</th></tr>
        ${rows.map(a => { const e = empByUser(a.user_id), c = completionOf(a); return `<tr class="click" data-go="employee/${e?.id}"><td>${personCell(e)}</td><td>${E(e ? deptName(e.department_id) : '—')}</td><td>${E(courseTitle(a))}</td><td>${badge(a)}</td><td>${fmt(a.due_at)}</td><td>${c?.score != null ? c.score + '%' : '—'}</td><td>${fmt(c?.valid_until)}</td></tr>`; }).join('')}</table>`
        : empty('🔍', L('No records here.', 'Sem registros aqui.'))}</div>`;
  },
};
actions.back = () => history.back();
actions.reportPdf = d => reportPDF(reportRows(d.f), reportTitle(d.f));
actions.reportCsv = d => csvDownload([
  [L('Employee ID', 'ID'), L('Employee', 'Funcionário'), L('Department', 'Departamento'), L('Training', 'Treinamento'), 'Status', L('Due', 'Prazo'), L('Score', 'Nota'), L('Completed', 'Concluído'), L('Valid until', 'Válido até')],
  ...reportRows(d.f).map(a => { const e = empByUser(a.user_id) || {}, c = completionOf(a) || {}; return [e.employee_id, e.full_name, e.department_id ? deptName(e.department_id) : '', courseTitle(a), statusText(a), a.due_at?.slice(0, 10), c.score, c.completed_at?.slice(0, 10), c.valid_until?.slice(0, 10)]; }),
], 'training-report.csv');

/* ---------------- matrix ---------------- */
const CELL = { completed: ['green', '✓'], in_progress: ['amber', '•'], not_started: ['blue', '○'], overdue: ['red', '!'], failed: ['red', '✕'], expired: ['red', '!'] };
routes.matrix = {
  title: () => L('Training matrix', 'Matriz de treinamentos'), allowed: () => can('view_reports'),
  render() {
    const f = S.f;
    return `<div class="page-head"><div><h1>${L('Training matrix', 'Matriz de treinamentos')}</h1><p>${L('Who has done what, at a glance.', 'Quem fez o quê, de relance.')}</p></div></div>
      <div class="filters">
        <input type="search" class="search" placeholder="${L('Search employee', 'Pesquisar funcionário')}" value="${E(f.mq || '')}" data-input="mxF" data-k="mq">
        <select data-input="mxF" data-k="md">${opts(S.d, f.md, L('All departments', 'Todos os departamentos'))}</select>
        <select data-input="mxF" data-k="mr">${opts(S.r, f.mr, L('All job roles', 'Todos os cargos'))}</select>
        <select data-input="mxF" data-k="ms">${opts(S.s, f.ms, L('All shifts', 'Todos os turnos'))}</select>
      </div>
      <div class="legend"><span><b class="cell green">✓</b>${L('Valid', 'Válido')}</span><span><b class="cell amber">•</b>${L('In progress', 'Em andamento')}</span><span><b class="cell blue">○</b>${L('Not started', 'Não iniciado')}</span><span><b class="cell red">!</b>${L('Overdue / expired', 'Atrasado / vencido')}</span><span><b class="cell red">✕</b>${L('Failed', 'Reprovado')}</span><span><b class="cell none">—</b>${L('Not assigned', 'Não atribuído')}</span></div>
      <div id="mxBody">${matrixTable()}</div>`;
  },
};
function matrixTable() {
  const f = S.f, q = (f.mq || '').toLowerCase();
  const emps = activeEmployees().filter(e => (!q || [e.full_name, e.employee_id].some(v => String(v || '').toLowerCase().includes(q))) && (!f.md || e.department_id === f.md) && (!f.mr || e.job_role_id === f.mr) && (!f.ms || e.shift_id === f.ms));
  const courses = S.c.filter(c => c.status !== 'archived');
  if (!emps.length || !courses.length) return `<div class="card">${empty('▦', L('Nothing to show with these filters.', 'Nada para mostrar com estes filtros.'))}</div>`;
  return `<div class="table-wrap"><table class="matrix"><tr><th>${L('Employee', 'Funcionário')}</th>${courses.map(c => `<th title="${E(pick(c, 'title'))}" style="max-width:120px;white-space:normal;font-size:11px">${E(pick(c, 'title'))}</th>`).join('')}</tr>
    ${emps.map(e => `<tr><td class="click" data-go="employee/${e.id}">${personCell(e)}</td>${courses.map(c => {
      const a = S.a.filter(a => a.user_id === e.auth_user_id && a.course_versions?.course_id === c.id && a.status !== 'cancelled')[0];
      if (!a) return '<td><span class="cell none">—</span></td>';
      const [tone, sym] = CELL[statusOf(a)] || ['', '?']; return `<td><span class="cell ${tone}" title="${E(statusText(a))}">${sym}</span></td>`;
    }).join('')}</tr>`).join('')}</table></div>`;
}
actions.mxF = el => { S.f[el.dataset.k] = el.value; document.getElementById('mxBody').innerHTML = matrixTable(); };

/* ---------------- employees ---------------- */
routes.employees = {
  title: () => L('Employees', 'Funcionários'), allowed: () => can('manage_employees'),
  render() {
    const f = S.f, pending = S.e.filter(e => e.profile_completed === false && !e.invite_cancelled_at);
    return `<div class="page-head"><div><h1>${L('Employees', 'Funcionários')}</h1><p>${activeEmployees().length} ${L('active', 'ativos')}</p></div>
      <div class="actions"><button class="btn ghost" data-act="empExport">⬇ ${L('Export', 'Exportar')}</button><button class="btn ghost" data-act="empImport">⬆ ${L('Import CSV', 'Importar CSV')}</button>
      <button class="btn ghost" data-act="empForm">＋ ${L('Add manually', 'Adicionar manualmente')}</button><button class="btn" data-act="invite">✉ ${L('Invite employee', 'Convidar funcionário')}</button></div></div>
      ${pending.length ? `<div class="card"><div class="card-head"><div><h2>${L('Invitations waiting', 'Convites pendentes')} (${pending.length})</h2><div class="small muted">${L('These people have not finished registering yet.', 'Estas pessoas ainda não terminaram o cadastro.')}</div></div></div>
        ${pending.map(e => `<div class="list-item"><div class="avatar">✉</div><div class="grow"><b>${E(e.email)}</b><div class="small muted">${e.invited_at ? L('Invitation sent', 'Convite enviado') + ' · ' + fmt(e.invited_at) : L('Signed up — details pending', 'Cadastrou-se — dados pendentes')}</div></div>
          ${e.invited_at ? `<button class="btn ghost sm" data-act="resendInvite" data-email="${E(e.email)}">${L('Resend', 'Reenviar')}</button>` : ''}<button class="btn danger-ghost sm" data-act="cancelInvite" data-id="${e.id}">${L('Remove', 'Remover')}</button></div>`).join('')}</div>` : ''}
      <div class="filters">
        <input type="search" class="search" placeholder="${L('Search name, ID or email', 'Pesquisar nome, ID ou e-mail')}" value="${E(f.eq || '')}" data-input="empF" data-k="eq">
        <select data-input="empF" data-k="ed">${opts(S.d, f.ed, L('All departments', 'Todos os departamentos'))}</select>
        <select data-input="empF" data-k="er">${opts(S.r, f.er, L('All job roles', 'Todos os cargos'))}</select>
        <select data-input="empF" data-k="es">${opts(S.s, f.es, L('All shifts', 'Todos os turnos'))}</select>
        <select data-input="empF" data-k="ea"><option value="">${L('Active', 'Ativos')}</option><option value="inactive" ${f.ea === 'inactive' ? 'selected' : ''}>${L('Inactive', 'Inativos')}</option><option value="any" ${f.ea === 'any' ? 'selected' : ''}>${L('Everyone', 'Todos')}</option></select>
      </div>
      <div id="empBody">${empTable()}</div>`;
  },
};
function empTable() {
  const f = S.f, q = (f.eq || '').toLowerCase();
  const rows = S.e.filter(e => e.profile_completed !== false || e.full_name !== 'Pending registration').filter(e =>
    (!q || [e.employee_id, e.full_name, e.email].some(v => String(v || '').toLowerCase().includes(q))) && (!f.ed || e.department_id === f.ed) && (!f.er || e.job_role_id === f.er) && (!f.es || e.shift_id === f.es)
    && (f.ea === 'any' || (f.ea === 'inactive' ? e.active === false : e.active !== false)));
  if (!rows.length) return `<div class="card">${empty('👥', L('No employees found.', 'Nenhum funcionário encontrado.'))}</div>`;
  return `<div class="table-wrap"><table><tr><th>${L('Employee', 'Funcionário')}</th><th>${L('Department', 'Departamento')}</th><th>${L('Job role', 'Cargo')}</th><th>${L('Shift', 'Turno')}</th><th>${L('Training', 'Treinamento')}</th><th>${L('Access', 'Acesso')}</th></tr>
    ${rows.map(e => {
      const A = S.a.filter(a => a.user_id === e.auth_user_id && a.status !== 'cancelled'), bad = A.filter(a => ['overdue', 'failed', 'expired'].includes(statusOf(a))).length, ok = A.filter(a => statusOf(a) === 'completed').length;
      return `<tr class="click" data-go="employee/${e.id}"><td>${personCell(e)}</td><td>${E(deptName(e.department_id))}</td><td>${E(roleName(e.job_role_id))}</td><td>${E(shiftName(e.shift_id))}</td>
        <td>${A.length ? `<span class="small"><b>${ok}</b>/${A.length}</span> ${bad ? `<span class="badge red">${bad} ${L('need action', 'pendente(s)')}</span>` : ''}` : '<span class="muted small">—</span>'}</td>
        <td>${e.active === false ? `<span class="badge">${L('Inactive', 'Inativo')}</span>` : `<span class="badge ${e.app_role === 'employee' ? '' : 'navy'}">${E(roleLabel(e.app_role))}</span>`}</td></tr>`;
    }).join('')}</table></div><p class="small muted">${rows.length} ${L('shown', 'mostrados')}</p>`;
}
actions.empF = el => { S.f[el.dataset.k] = el.value; document.getElementById('empBody').innerHTML = empTable(); };
actions.empExport = () => csvDownload([['employee_id', 'full_name', 'email', 'department', 'job_role', 'shift', 'access', 'active'],
  ...S.e.map(e => [e.employee_id, e.full_name, e.email, deptName(e.department_id), roleName(e.job_role_id), shiftName(e.shift_id), e.app_role, e.active === false ? 'no' : 'yes'])], 'employees.csv');

/* invite by email */
actions.invite = () => {
  const m = openModal({
    title: L('Invite employee', 'Convidar funcionário'),
    body: `<p class="muted" style="margin-top:0">${L('They receive an email, create a password and fill in their own details.', 'A pessoa recebe um e-mail, cria uma senha e preenche os próprios dados.')}</p><p class="small muted">${L('If the email does not arrive, add the employee manually and use “Create login with password” on their profile.', 'Se o e-mail não chegar, adicione o funcionário manualmente e use “Criar acesso com senha” no perfil dele.')}</p>
      <div class="field"><label class="lbl">${L('Work email', 'E-mail de trabalho')}</label><input id="invEmail" type="email" placeholder="name@company.com"></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="invGo">${L('Send invitation', 'Enviar convite')}</button>`,
  });
  m.querySelector('#invGo').onclick = ev => busy(ev.currentTarget, async () => {
    const email = m.querySelector('#invEmail').value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return modalMsg(m, L('Enter a valid email.', 'Informe um e-mail válido.'));
    const err = await sendInvite(email); if (err) return modalMsg(m, err);
    closeModal(); toast(L('Invitation sent to ', 'Convite enviado para ') + email); await actions.refresh();
  });
};
async function sendInvite(email) {
  const { data, error } = await sb.functions.invoke('invite-employee', { body: { email, redirectTo: location.origin + location.pathname } });
  return error ? await fnError(error) : data?.error || null;
}
actions.resendInvite = async (d, btn) => busy(btn, async () => { const err = await sendInvite(d.email); toast(err || L('Invitation sent again.', 'Convite reenviado.'), !!err); });
actions.cancelInvite = async d => {
  if (!await confirmBox(L('Cancel this invitation?', 'Cancelar este convite?'), { danger: true, ok: L('Cancel invitation', 'Cancelar convite') })) return;
  const { error } = await sb.rpc('cancel_employee_invite', { p_employee_id: d.id }); if (error) throw error;
  toast(L('Invitation cancelled.', 'Convite cancelado.')); await actions.refresh();
};

/* add / edit employee */
actions.empForm = d => {
  const e = d.id ? S.e.find(x => x.id === d.id) : null;
  const m = openModal({
    title: e ? L('Edit employee', 'Editar funcionário') : L('Add employee', 'Adicionar funcionário'),
    body: `<div class="field" style="display:flex;gap:14px;align-items:center">${avatar(e, 'lg')}<div><label class="lbl">${L('Photo', 'Foto')}</label><input id="fPhoto" type="file" accept="image/*"><span class="help">${L('Optional. The employee can add it later.', 'Opcional. O funcionário pode adicionar depois.')}</span></div></div>
      <div class="row2"><div class="field"><label class="lbl">${L('Full name', 'Nome completo')}</label><input id="fName" value="${E(e?.full_name || '')}"></div>
      <div class="field"><label class="lbl">${L('Employee ID', 'ID do funcionário')}</label><div style="display:flex;gap:6px"><input id="fId" value="${E(e?.employee_id || '')}" placeholder="EMP-0001"><button class="btn ghost" type="button" id="fGen">${L('Generate', 'Gerar')}</button></div></div></div>
      <div class="field"><label class="lbl">${L('Work email', 'E-mail de trabalho')}</label><input id="fEmail" type="email" value="${E(e?.email || '')}"></div>
      <div class="row2"><div class="field"><label class="lbl">${L('Department', 'Departamento')}</label><select id="fDept">${opts(S.d, e?.department_id, L('Select…', 'Selecione…'))}</select></div>
      <div class="field"><label class="lbl">${L('Job role', 'Cargo')}</label><select id="fRole"></select></div></div>
      <div class="row2"><div class="field"><label class="lbl">${L('Shift', 'Turno')}</label><select id="fShift">${opts(S.s, e?.shift_id, L('Select…', 'Selecione…'))}</select></div>
      <div class="field"><label class="lbl">${L('Access level', 'Nível de acesso')}</label><select id="fAccess">${['employee', 'trainer', 'manager', ...(isAdmin() ? ['admin'] : [])].map(r => `<option value="${r}" ${(e?.app_role || 'employee') === r ? 'selected' : ''}>${roleLabel(r)}</option>`).join('')}</select></div></div>
      <span class="help">${L('Employees only see their own training. Trainers and managers see what an admin allows in Settings → Permissions.', 'Funcionários só veem os próprios treinamentos. Instrutores e gestores veem o que o administrador autorizar em Configurações → Permissões.')}</span>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="fSave">${L('Save', 'Salvar')}</button>`, wide: true,
  });
  const $ = s => m.querySelector(s), dept = $('#fDept'), role = $('#fRole');
  const roles = () => { const cur = role.value || e?.job_role_id; role.innerHTML = opts(S.r.filter(r => !dept.value || r.department_id === dept.value), cur, L('Select…', 'Selecione…')); };
  dept.onchange = roles; roles();
  $('#fGen').onclick = () => { const used = new Set(S.e.map(x => String(x.employee_id || '').toUpperCase())); let n = 1, id; do id = 'EMP-' + String(n++).padStart(4, '0'); while (used.has(id)); $('#fId').value = id; };
  $('#fSave').onclick = ev => busy(ev.currentTarget, async () => {
    const payload = { employee_id: $('#fId').value.trim(), full_name: $('#fName').value.trim(), email: $('#fEmail').value.trim().toLowerCase(), department_id: dept.value || null, job_role_id: role.value || null, shift_id: $('#fShift').value || null, app_role: $('#fAccess').value };
    if (!payload.full_name || !payload.email) return modalMsg(m, L('Name and email are required.', 'Nome e e-mail são obrigatórios.'));
    if (!payload.employee_id) { $('#fGen').click(); payload.employee_id = $('#fId').value; }
    if (S.e.some(x => x.id !== e?.id && String(x.employee_id).toUpperCase() === payload.employee_id.toUpperCase())) return modalMsg(m, L('This employee ID is already used.', 'Este ID já está em uso.'));
    const f = $('#fPhoto').files[0]; if (f) payload.photo_url = await compressImage(f);
    const res = e ? await sb.from('employee_directory').update(payload).eq('id', e.id) : await sb.from('employee_directory').insert(payload);
    if (res.error) return modalMsg(m, res.error.message);
    await log(e ? 'update_employee' : 'create_employee', 'employee', e?.auth_user_id || e?.id || payload.employee_id, { employee: payload.full_name, employee_id: payload.employee_id, role: payload.app_role });
    closeModal(); toast(L('Employee saved.', 'Funcionário salvo.')); await actions.refresh();
  });
};

/* CSV import — photo is optional now */
actions.empImport = () => {
  const m = openModal({
    title: L('Import employees', 'Importar funcionários'),
    body: `<p style="margin-top:0">${L('Use a CSV file with these columns:', 'Use um arquivo CSV com estas colunas:')}</p><p><code>employee_id, full_name, email, department, job_role, shift</code></p>
      <p class="small muted">${L('Department, job role and shift must match the names in Settings. Photo is optional (column photo_url).', 'Departamento, cargo e turno precisam ser iguais aos nomes em Configurações. A foto é opcional (coluna photo_url).')}</p>
      <button class="btn ghost sm" id="tpl">⬇ ${L('Download template', 'Baixar modelo')}</button>
      <div class="field" style="margin-top:14px"><input id="csvFile" type="file" accept=".csv,text/csv"></div>`,
    foot: `<button class="btn ghost" data-close>${L('Close', 'Fechar')}</button><button class="btn" id="impGo">${L('Import', 'Importar')}</button>`,
  });
  m.querySelector('#tpl').onclick = () => csvDownload([['employee_id', 'full_name', 'email', 'department', 'job_role', 'shift'], ['EMP-0100', 'Jane Doe', 'jane.doe@company.com', S.d[0]?.name || 'Production', S.r[0]?.name || 'Operator', S.s[0]?.name || 'Day']], 'employees-template.csv');
  m.querySelector('#impGo').onclick = ev => busy(ev.currentTarget, async () => {
    const f = m.querySelector('#csvFile').files[0]; if (!f) return modalMsg(m, L('Choose a CSV file.', 'Escolha um arquivo CSV.'));
    const rows = parseCSV(await f.text()); const head = (rows.shift() || []).map(h => h.trim().toLowerCase());
    const need = ['employee_id', 'full_name', 'email', 'department', 'job_role', 'shift'], miss = need.filter(x => !head.includes(x));
    if (miss.length) return modalMsg(m, L('Missing columns: ', 'Colunas faltando: ') + miss.join(', '));
    let ok = 0; const errs = [];
    for (const [i, vals] of rows.entries()) {
      if (!vals.some(v => v.trim())) continue;
      const r = Object.fromEntries(head.map((h, j) => [h, (vals[j] || '').trim()])), low = s => s.toLowerCase();
      const d = S.d.find(x => low(x.name) === low(r.department)), jr = S.r.find(x => x.department_id === d?.id && low(x.name) === low(r.job_role)), sh = S.s.find(x => low(x.name) === low(r.shift));
      if (!r.full_name || !r.email || !d || !jr || !sh) { errs.push(L('Row ', 'Linha ') + (i + 2) + (!d ? ' (department)' : !jr ? ' (job role)' : !sh ? ' (shift)' : '')); continue; }
      const { error } = await sb.from('employee_directory').insert({ employee_id: r.employee_id || 'EMP-' + Date.now().toString().slice(-7) + i, full_name: r.full_name, email: low(r.email), department_id: d.id, job_role_id: jr.id, shift_id: sh.id, photo_url: r.photo_url || null, app_role: 'employee' });
      if (error) errs.push(L('Row ', 'Linha ') + (i + 2) + ': ' + error.message); else ok++;
    }
    await log('bulk_import', 'employee', null, { imported: ok, errors: errs.length });
    modalMsg(m, `${ok} ${L('imported.', 'importado(s).')}${errs.length ? ' ' + L('Problems', 'Problemas') + ': ' + errs.slice(0, 12).join('; ') : ''}`, errs.length ? 'err' : 'ok');
    if (ok) await actions.refresh();
  });
};
function parseCSV(text) {
  const out = []; let row = [], cur = '', q = false; const sep = text.split('\n')[0].includes(';') && !text.split('\n')[0].includes(',') ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); out.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur.replace(/\r$/, '')); out.push(row); }
  return out.map(r => r.map(v => v.replace(/^﻿/, '')));
}

/* ---------------- employee profile ---------------- */
routes.employee = {
  title: () => L('Employee', 'Funcionário'), nav: 'employees', allowed: () => can('manage_employees') || can('view_reports'),
  render(id) {
    const e = S.e.find(x => x.id === id);
    if (!e) return `<button class="back" data-act="back">← ${L('Back', 'Voltar')}</button><div class="card">${empty('🔍', L('Employee not found.', 'Funcionário não encontrado.'))}</div>`;
    const A = S.a.filter(a => a.user_id === e.auth_user_id && a.status !== 'cancelled');
    const certs = S.co.filter(c => c.user_id === e.auth_user_id), admin = isAdmin(), manage = can('manage_employees');
    return `<button class="back" data-act="back">← ${L('Back', 'Voltar')}</button>
      <div class="card" style="margin-top:8px"><div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap">${avatar(e, 'lg')}
        <div style="flex:1;min-width:220px"><h1 style="margin:0;font-size:24px">${E(e.full_name)}</h1><div class="muted">${E(e.employee_id || '')} · ${E(e.email || '')}</div>
          <div class="tags" style="margin-top:8px"><span class="badge">${E(deptName(e.department_id))}</span><span class="badge">${E(roleName(e.job_role_id))}</span><span class="badge">${E(shiftName(e.shift_id))}</span><span class="badge ${e.app_role === 'employee' ? 'blue' : 'navy'}">${E(roleLabel(e.app_role))}</span>${e.active === false ? `<span class="badge red">${L('Inactive', 'Inativo')}</span>` : ''}${!e.auth_user_id ? `<span class="badge amber">${L('Has not signed in yet', 'Ainda não entrou')}</span>` : ''}</div></div>
        <div class="actions">${can('assign_training') && e.auth_user_id ? `<button class="btn" data-act="assignModal" data-user="${e.auth_user_id}">＋ ${L('Assign training', 'Atribuir treinamento')}</button>` : ''}${manage ? `<button class="btn ghost" data-act="empForm" data-id="${e.id}">✎ ${L('Edit', 'Editar')}</button>` : ''}</div></div></div>
      <div class="grid g21">
        <div class="card"><div class="card-head"><h2>${L('Training', 'Treinamentos')} (${A.length})</h2><div class="actions"><button class="btn ghost sm" data-act="reportPdf" data-f="employee:${e.id}">⬇ ${L('Report PDF', 'Relatório PDF')}</button>${certs.length ? `<button class="btn ghost sm" data-act="certPdfMany" data-ids="${certs.map(c => c.id).join(',')}">🎓 ${L('Certificates', 'Certificados')}</button>` : ''}</div></div>
          ${A.length ? A.map(a => { const c = completionOf(a), ext = extensions(a.id), tries = attemptsOf(a.id).length; return `<div class="list-item"><div class="grow"><b>${E(courseTitle(a))}</b>
            <div class="small muted">${a.due_at ? L('Due', 'Prazo') + ' ' + fmt(a.due_at) : L('No due date', 'Sem prazo')}${ext.length ? ' · ' + L('extended from', 'prorrogado de') + ' ' + fmt(ext[ext.length - 1].old_due_at) : ''}${tries ? ' · ' + tries + ' ' + L('attempt(s)', 'tentativa(s)') : ''}${c ? ' · ' + L('score', 'nota') + ' ' + c.score + '% · ' + L('valid until', 'válido até') + ' ' + fmt(c.valid_until) : ''}</div></div>
            ${badge(a)}${can('assign_training') && a.status !== 'completed' ? `<button class="btn ghost sm" data-act="dueModal" data-id="${a.id}">📅</button>` : ''}</div>`; }).join('') : empty('📘', L('No training assigned yet.', 'Ainda sem treinamentos atribuídos.'))}
        </div>
        <div class="card"><h2>${L('Account', 'Conta')}</h2><div class="actions" style="flex-direction:column;align-items:stretch;margin-top:10px">
          ${admin && e.auth_user_id ? `<button class="btn ghost" data-act="permModal" data-uid="${e.auth_user_id}">🔑 ${L('Permissions', 'Permissões')}</button>` : ''}
          ${admin && e.auth_user_id ? `<button class="btn ghost" data-act="resetPass" data-id="${e.id}">🔒 ${L('Set a new password', 'Definir nova senha')}</button>` : ''}
          ${manage && !e.auth_user_id ? `<button class="btn" data-act="createLogin" data-id="${e.id}">🔑 ${L('Create login with password', 'Criar acesso com senha')}</button>` : ''}
          ${admin ? `<button class="btn ghost" data-act="allowPhoto" data-id="${e.id}" ${e.photo_change_authorized ? 'disabled' : ''}>📷 ${e.photo_change_authorized ? L('Photo change allowed', 'Troca de foto autorizada') : L('Allow photo change', 'Autorizar troca de foto')}</button>` : ''}
          ${admin && e.photo_url ? `<button class="btn ghost" data-act="removePhoto" data-id="${e.id}">${L('Remove photo', 'Remover foto')}</button>` : ''}
          ${manage ? `<button class="btn ghost" data-act="toggleActive" data-id="${e.id}">${e.active === false ? '▶ ' + L('Reactivate', 'Reativar') : '⏸ ' + L('Deactivate (leaver)', 'Desativar (saída)')}</button>` : ''}
          ${manage ? `<button class="btn danger-ghost" data-act="deleteEmp" data-id="${e.id}">🗑 ${L('Delete permanently', 'Excluir definitivamente')}</button>` : ''}
        </div></div>
      </div>`;
  },
};
actions.certPdfMany = d => certificatesPDF(d.ids.split(','));
actions.resetPass = d => {
  const e = S.e.find(x => x.id === d.id);
  const m = openModal({ title: L('Set a new password', 'Definir nova senha'), body: `<p style="margin-top:0">${E(e.full_name)}</p><div class="field"><label class="lbl">${L('New password', 'Nova senha')}</label><input id="rp" type="text" autocomplete="off"><span class="help">${L('At least 8 characters. Tell the employee in person.', 'Pelo menos 8 caracteres. Informe o funcionário pessoalmente.')}</span></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="rpGo">${L('Save password', 'Salvar senha')}</button>` });
  m.querySelector('#rpGo').onclick = ev => busy(ev.currentTarget, async () => {
    const p = m.querySelector('#rp').value; if (p.length < 8) return modalMsg(m, L('Use at least 8 characters.', 'Use pelo menos 8 caracteres.'));
    const { data, error } = await sb.functions.invoke('admin-reset-password', { body: { auth_user_id: e.auth_user_id, new_password: p } });
    if (error || data?.error) return modalMsg(m, data?.error || await fnError(error));
    closeModal(); toast(L('Password changed.', 'Senha alterada.'));
  });
};
actions.createLogin = d => {
  const e = S.e.find(x => x.id === d.id);
  const m = openModal({ title: L('Create login', 'Criar acesso'), body: `<p style="margin-top:0">${L(`${E(e.full_name)} will sign in with <b>${E(e.email)}</b> and the password you choose. Tell them the password in person.`, `${E(e.full_name)} vai entrar com <b>${E(e.email)}</b> e a senha que você escolher. Informe a senha pessoalmente.`)}</p>
    <div class="field"><label class="lbl">${L('Password', 'Senha')}</label><input id="clp" type="text" autocomplete="off"><span class="help">${L('At least 8 characters.', 'Pelo menos 8 caracteres.')}</span></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="clGo">${L('Create login', 'Criar acesso')}</button>` });
  m.querySelector('#clGo').onclick = ev => busy(ev.currentTarget, async () => {
    const p = m.querySelector('#clp').value; if (p.length < 8) return modalMsg(m, L('Use at least 8 characters.', 'Use pelo menos 8 caracteres.'));
    const { data, error } = await sb.functions.invoke('admin-create-login', { body: { employee_id: e.id, password: p } });
    if (error || data?.error) return modalMsg(m, data?.error || await fnError(error));
    closeModal(); toast(L('Login created.', 'Acesso criado.')); await actions.refresh();
  });
};
export async function fnError(err) { try { const b = await err.context?.json(); return b?.error || err.message; } catch { return err?.message || String(err); } }
actions.allowPhoto = async d => {
  const e = S.e.find(x => x.id === d.id); const { error } = await sb.from('employee_directory').update({ photo_change_authorized: true }).eq('id', d.id); if (error) throw error;
  await log('authorise_photo_change', 'employee', e.auth_user_id || e.id, { employee: e.full_name }); toast(L('The employee can now change their photo once.', 'O funcionário pode trocar a foto uma vez.')); await actions.refresh();
};
actions.removePhoto = async d => {
  if (!await confirmBox(L('Remove this photo?', 'Remover esta foto?'), { danger: true, ok: L('Remove', 'Remover') })) return;
  const e = S.e.find(x => x.id === d.id); const { error } = await sb.from('employee_directory').update({ photo_url: null, photo_change_authorized: false }).eq('id', d.id); if (error) throw error;
  await log('remove_employee_photo', 'employee', e.auth_user_id || e.id, { employee: e.full_name }); await actions.refresh();
};
actions.toggleActive = async d => {
  const e = S.e.find(x => x.id === d.id), on = e.active === false;
  if (!await confirmBox(on ? L(`Reactivate ${e.full_name}? They can sign in again.`, `Reativar ${e.full_name}? Poderá entrar novamente.`) : L(`Deactivate ${e.full_name}? They will not be able to sign in, but all records are kept.`, `Desativar ${e.full_name}? Não poderá entrar, mas todos os registros ficam guardados.`), { ok: on ? L('Reactivate', 'Reativar') : L('Deactivate', 'Desativar'), danger: !on })) return;
  const { data, error } = await sb.functions.invoke('admin-set-employee-active', { body: { employee_id: e.id, active: on } });
  if (error || data?.error) throw new Error(data?.error || await fnError(error));
  toast(on ? L('Reactivated.', 'Reativado.') : L('Deactivated.', 'Desativado.')); await actions.refresh();
};
actions.deleteEmp = async d => {
  const e = S.e.find(x => x.id === d.id);
  const m = openModal({ title: L('Delete employee', 'Excluir funcionário'), body: `<p style="margin-top:0">${L(`This permanently deletes ${E(e.full_name)}. For people leaving the company, use “Deactivate” instead so their training records are kept.`, `Isto exclui ${E(e.full_name)} definitivamente. Para quem sai da empresa, use “Desativar” para manter os registros de treinamento.`)}</p>
    <label class="check"><input type="checkbox" id="delOk"> ${L('I understand this cannot be undone.', 'Entendo que isto não pode ser desfeito.')}</label>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn danger" id="delGo" disabled>${L('Delete permanently', 'Excluir definitivamente')}</button>` });
  m.querySelector('#delOk').onchange = ev => { m.querySelector('#delGo').disabled = !ev.target.checked; };
  m.querySelector('#delGo').onclick = ev => busy(ev.currentTarget, async () => {
    const { error } = await sb.from('employee_directory').delete().eq('id', e.id); if (error) return modalMsg(m, error.message);
    await log('delete_employee', 'employee', e.auth_user_id || e.id, { employee: e.full_name, employee_id: e.employee_id });
    closeModal(); toast(L('Employee deleted.', 'Funcionário excluído.')); go('employees'); await actions.refresh();
  });
};

/* ---------------- assignments ---------------- */
routes.assignments = {
  title: () => L('Assignments', 'Atribuições'), allowed: () => can('assign_training'),
  render() {
    const f = S.f;
    return `<div class="page-head"><div><h1>${L('Assignments', 'Atribuições')}</h1><p>${L('Who has to do which training, and by when.', 'Quem precisa fazer qual treinamento, e até quando.')}</p></div>
      <button class="btn" data-act="assignModal">＋ ${L('Assign training', 'Atribuir treinamento')}</button></div>
      <div class="filters">
        <input type="search" class="search" placeholder="${L('Search employee or training', 'Pesquisar funcionário ou treinamento')}" value="${E(f.aq || '')}" data-input="asF" data-k="aq">
        <select data-input="asF" data-k="ac">${opts(S.c, f.ac, L('All training', 'Todos os treinamentos'), c => pick(c, 'title'))}</select>
        <select data-input="asF" data-k="as"><option value="">${L('All statuses', 'Todos os status')}</option>${Object.entries(BUCKETS()).filter(([k]) => k !== 'all').map(([k, v]) => `<option value="${k}" ${f.as === k ? 'selected' : ''}>${E(v)}</option>`).join('')}<option value="cancelled" ${f.as === 'cancelled' ? 'selected' : ''}>${L('Cancelled', 'Cancelados')}</option></select>
      </div><div id="asBody">${assignTable()}</div>`;
  },
};
function assignTable() {
  const f = S.f, q = (f.aq || '').toLowerCase(), ids = new Set(S.people.map(e => e.auth_user_id));
  const rows = S.a.filter(a => ids.has(a.user_id)).filter(a => {
    const e = empByUser(a.user_id);
    return (!q || [e?.full_name, e?.employee_id, courseTitle(a)].some(v => String(v || '').toLowerCase().includes(q))) && (!f.ac || a.course_versions?.course_id === f.ac)
      && (f.as === 'cancelled' ? a.status === 'cancelled' : a.status !== 'cancelled' && (!f.as || bucket(a, f.as)));
  });
  if (!rows.length) return `<div class="card">${empty('✎', L('No assignments found.', 'Nenhuma atribuição encontrada.'))}</div>`;
  return `<div class="table-wrap"><table><tr><th>${L('Employee', 'Funcionário')}</th><th>${L('Training', 'Treinamento')}</th><th>Status</th><th>${L('Due', 'Prazo')}</th><th>${L('Assigned', 'Atribuído')}</th><th></th></tr>
    ${rows.slice(0, 400).map(a => { const e = empByUser(a.user_id); return `<tr><td class="click" data-go="employee/${e?.id}">${personCell(e)}</td><td>${E(courseTitle(a))}</td><td>${badge(a)}</td><td>${fmt(a.due_at)}</td><td class="small muted">${fmt(a.assigned_at)}</td>
      <td style="white-space:nowrap">${!['completed', 'cancelled'].includes(a.status) ? `<button class="btn ghost sm" data-act="dueModal" data-id="${a.id}">📅 ${L('Due date', 'Prazo')}</button> <button class="btn danger-ghost sm" data-act="cancelAssign" data-id="${a.id}">${L('Cancel', 'Cancelar')}</button>` : ''}</td></tr>`; }).join('')}</table></div>
    <p class="small muted">${rows.length} ${L('assignments', 'atribuições')}${rows.length > 400 ? ' · ' + L('showing first 400 — use the filters', 'mostrando as primeiras 400 — use os filtros') : ''}</p>`;
}
actions.asF = el => { S.f[el.dataset.k] = el.value; document.getElementById('asBody').innerHTML = assignTable(); };

/* assign one course to one or many people at once */
actions.assignModal = d => {
  const people = S.people.filter(e => e.auth_user_id && e.active !== false);
  const courses = S.c.filter(c => c.status === 'published' || c.status === 'draft');
  const m = openModal({
    title: L('Assign training', 'Atribuir treinamento'), wide: true,
    body: `<div class="row2"><div class="field"><label class="lbl">${L('Training', 'Treinamento')}</label><select id="asCourse">${'<option value="">' + L('Select…', 'Selecione…') + '</option>' + courses.map(c => `<option value="${c.id}">${E(pick(c, 'title'))}${c.status === 'draft' ? ' (' + L('draft', 'rascunho') + ')' : ''}</option>`).join('')}</select></div>
      <div class="field"><label class="lbl">${L('Due date', 'Prazo')}</label><input id="asDue" type="date" value="${new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)}"></div></div>
      <div class="field"><label class="lbl">${L('Who should do it?', 'Quem deve fazer?')}</label>
        <div class="filters" style="margin-bottom:8px"><input type="search" id="asQ" placeholder="${L('Search', 'Pesquisar')}"><select id="asDept">${opts(S.d, null, L('All departments', 'Todos os departamentos'))}</select><button class="btn ghost" type="button" id="asAll" style="flex:0 0 auto">${L('Select all shown', 'Selecionar todos')}</button></div>
        <div id="asPeople" class="checks" style="max-height:300px;overflow:auto"></div><span class="help" id="asCount"></span></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="asGo">${L('Assign', 'Atribuir')}</button>`,
  });
  const $ = s => m.querySelector(s), chosen = new Set(d.user ? [d.user] : []);
  const draw = () => {
    const q = $('#asQ').value.toLowerCase(), dep = $('#asDept').value, cid = $('#asCourse').value;
    const list = people.filter(e => (!q || [e.full_name, e.employee_id].some(v => String(v || '').toLowerCase().includes(q))) && (!dep || e.department_id === dep));
    $('#asPeople').innerHTML = list.map(e => {
      const has = cid && S.a.some(a => a.user_id === e.auth_user_id && a.course_versions?.course_id === cid && !['cancelled', 'completed', 'failed'].includes(a.status));
      return `<label class="check"><input type="checkbox" value="${e.auth_user_id}" ${chosen.has(e.auth_user_id) ? 'checked' : ''} ${has ? 'disabled' : ''}><span>${E(e.full_name)}<br><small class="muted">${has ? L('Already assigned', 'Já atribuído') : E(e.department_id ? deptName(e.department_id) : '')}</small></span></label>`;
    }).join('') || `<div class="muted small">${L('Nobody found.', 'Ninguém encontrado.')}</div>`;
    $('#asCount').textContent = chosen.size + ' ' + L('selected', 'selecionado(s)');
  };
  $('#asPeople').onchange = ev => { ev.target.checked ? chosen.add(ev.target.value) : chosen.delete(ev.target.value); $('#asCount').textContent = chosen.size + ' ' + L('selected', 'selecionado(s)'); };
  $('#asQ').oninput = draw; $('#asDept').onchange = draw; $('#asCourse').onchange = draw;
  $('#asAll').onclick = () => { m.querySelectorAll('#asPeople input:not(:disabled)').forEach(i => chosen.add(i.value)); draw(); };
  draw();
  $('#asGo').onclick = ev => busy(ev.currentTarget, async () => {
    const c = S.c.find(x => x.id === $('#asCourse').value), v = c && (c.course_versions || []).find(x => x.version === c.current_version) || c?.course_versions?.slice().sort((a, b) => b.version - a.version)[0];
    if (!c || !v) return modalMsg(m, L('Choose a training.', 'Escolha um treinamento.'));
    const users = [...chosen].filter(u => !S.a.some(a => a.user_id === u && a.course_versions?.course_id === c.id && !['cancelled', 'completed', 'failed'].includes(a.status)));
    if (!users.length) return modalMsg(m, L('Choose at least one person.', 'Escolha pelo menos uma pessoa.'));
    const due = $('#asDue').value ? new Date($('#asDue').value + 'T23:59:59').toISOString() : null;
    const { error } = await sb.from('assignments').insert(users.map(u => ({ course_version_id: v.id, user_id: u, assigned_by: S.p.id, due_at: due, required: true, status: 'not_started' })));
    if (error) return modalMsg(m, error.message);
    for (const u of users) await log('assign_training', 'assignment', u, { course: pick(c, 'title'), course_version_id: v.id, employee: nameOf(u) });
    closeModal(); toast(L(`Assigned to ${users.length} people.`, `Atribuído a ${users.length} pessoa(s).`)); await actions.refresh();
  });
};
actions.dueModal = d => {
  const a = S.a.find(x => x.id === d.id);
  const m = openModal({ title: L('Change due date', 'Alterar prazo'),
    body: `<p style="margin-top:0"><b>${E(nameOf(a.user_id))}</b> · ${E(courseTitle(a))}<br><span class="small muted">${L('Current', 'Atual')}: ${fmt(a.due_at)}</span></p>
      <div class="field"><label class="lbl">${L('New due date', 'Novo prazo')}</label><input id="dd" type="date" value="${a.due_at ? a.due_at.slice(0, 10) : ''}"></div>
      <div class="field"><label class="lbl">${L('Reason (optional)', 'Motivo (opcional)')}</label><input id="dr"></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="ddGo">${L('Save', 'Salvar')}</button>` });
  m.querySelector('#ddGo').onclick = ev => busy(ev.currentTarget, async () => {
    const v = m.querySelector('#dd').value; if (!v) return modalMsg(m, L('Choose a date.', 'Escolha uma data.'));
    const { error } = await sb.rpc('update_assignment_due_with_extension', { p_assignment_id: a.id, p_new_due_at: new Date(v + 'T23:59:59').toISOString(), p_reason: m.querySelector('#dr').value.trim() || null });
    if (error) return modalMsg(m, error.message);
    closeModal(); toast(L('Due date updated. The employee was notified.', 'Prazo atualizado. O funcionário foi avisado.')); await actions.refresh();
  });
};
actions.cancelAssign = async d => {
  const a = S.a.find(x => x.id === d.id);
  if (!await confirmBox(L(`Cancel “${courseTitle(a)}” for ${nameOf(a.user_id)}?`, `Cancelar “${courseTitle(a)}” para ${nameOf(a.user_id)}?`), { danger: true, ok: L('Cancel assignment', 'Cancelar atribuição') })) return;
  const { error } = await sb.from('assignments').update({ status: 'cancelled' }).eq('id', a.id); if (error) throw error;
  await log('cancel_assignment', 'assignment', a.user_id, { course: courseTitle(a), employee: nameOf(a.user_id) });
  toast(L('Assignment cancelled.', 'Atribuição cancelada.')); await actions.refresh();
};
