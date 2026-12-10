// AN Training Hub — courses & course builder, certificates, audit log, settings, permissions
import {
  sb, S, L, E, fmt, fmtTime, pick, routes, actions, go, toast, openModal, closeModal, modalMsg, confirmBox, busy, avatar, opts, csvDownload, log,
  can, isAdmin, empByUser, deptName, roleLabel, statusOf, mediaUrl,
} from './core.js';
import { certificatesPDF, registerPDF } from './pdf.js';

const empty = (icon, text) => `<div class="empty"><div class="big">${icon}</div>${text}</div>`;
const STAT = () => ({ published: ['green', L('Published', 'Publicado')], draft: ['amber', L('Draft', 'Rascunho')], archived: ['', L('Archived', 'Arquivado')] });
const statusBadge = s => { const [t, x] = STAT()[s] || ['', s]; return `<span class="badge ${t}">${E(x)}</span>`; };
const currentVersion = c => (c?.course_versions || []).find(v => v.version === c.current_version) || (c?.course_versions || []).slice().sort((a, b) => b.version - a.version)[0];
const hasPt = () => true; // the database has Portuguese columns for all course content

/* ---------------- courses ---------------- */
routes.courses = {
  title: () => L('Courses', 'Cursos'), allowed: () => can('manage_courses'),
  render() {
    const f = S.f;
    return `<div class="page-head"><div><h1>${L('Courses', 'Cursos')}</h1><p>${L('Create training content, quizzes and certificates.', 'Crie o conteúdo, os questionários e os certificados.')}</p></div>
      <button class="btn" data-act="courseForm">＋ ${L('New course', 'Novo curso')}</button></div>
      <div class="filters"><input type="search" class="search" placeholder="${L('Search courses', 'Pesquisar cursos')}" value="${E(f.cq || '')}" data-input="crsF" data-k="cq">
        <select data-input="crsF" data-k="cd">${opts(S.d, f.cd, L('All departments', 'Todos os departamentos'))}</select>
        <select data-input="crsF" data-k="cs"><option value="">${L('All statuses', 'Todos os status')}</option>${Object.entries(STAT()).map(([k, [, t]]) => `<option value="${k}" ${f.cs === k ? 'selected' : ''}>${E(t)}</option>`).join('')}</select></div>
      <div id="crsBody">${courseGrid()}</div>`;
  },
};
function courseGrid() {
  const f = S.f, q = (f.cq || '').toLowerCase();
  const rows = S.c.filter(c => {
    const t = S.targets.filter(x => x.course_id === c.id).map(x => x.department_id);
    return (!q || ['title', 'description', 'category'].some(k => pick(c, k).toLowerCase().includes(q))) && (!f.cs || c.status === f.cs) && (!f.cd || !t.length || t.includes(f.cd));
  });
  if (!rows.length) return `<div class="card">${empty('📚', L('No courses yet. Create the first one!', 'Ainda sem cursos. Crie o primeiro!'))}</div>`;
  return `<div class="course-grid">${rows.map(c => {
    const t = S.targets.filter(x => x.course_id === c.id).map(x => deptName(x.department_id));
    const A = S.a.filter(a => a.course_versions?.course_id === c.id && a.status !== 'cancelled'), done = A.filter(a => statusOf(a) === 'completed').length;
    return `<div class="course-card" data-go="course/${c.id}"><div class="tags">${statusBadge(c.status)}${pick(c, 'category') ? `<span class="badge">${E(pick(c, 'category'))}</span>` : ''}</div>
      <h3>${E(pick(c, 'title'))}</h3><p>${E(pick(c, 'description') || '')}</p>
      <div class="small muted">${c.estimated_minutes ? '⏱ ' + c.estimated_minutes + ' min · ' : ''}${t.length ? E(t.join(', ')) : L('Whole company', 'Toda a empresa')}</div>
      ${A.length ? `<div class="bar green"><i style="width:${Math.round(done / A.length * 100)}%"></i></div><div class="small muted">${done}/${A.length} ${L('completed', 'concluídos')}</div>` : ''}</div>`;
  }).join('')}</div>`;
}
actions.crsF = el => { S.f[el.dataset.k] = el.value; document.getElementById('crsBody').innerHTML = courseGrid(); };

actions.courseForm = d => {
  const c = d.id ? S.c.find(x => x.id === d.id) : null, v = currentVersion(c), pt = hasPt(S.c);
  const sel = new Set(S.targets.filter(x => x.course_id === c?.id).map(x => x.department_id));
  const m = openModal({
    title: c ? L('Course settings', 'Configurações do curso') : L('New course', 'Novo curso'), wide: true,
    body: `<div class="field"><label class="lbl">${L('Title', 'Título')}${pt ? ' (English)' : ''}</label><input id="cTitle" value="${E(c?.title || '')}"></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Title in Portuguese (optional)', 'Título em português (opcional)')}</label><input id="cTitlePt" value="${E(c?.title_pt || '')}"></div>` : ''}
      <div class="field"><label class="lbl">${L('Description', 'Descrição')}</label><textarea id="cDesc" style="min-height:80px">${E(c?.description || '')}</textarea></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Description in Portuguese (optional)', 'Descrição em português (opcional)')}</label><textarea id="cDescPt" style="min-height:70px">${E(c?.description_pt || '')}</textarea></div>` : ''}
      <div class="row2"><div class="field"><label class="lbl">${L('Category', 'Categoria')}</label><input id="cCat" value="${E(c?.category || '')}" placeholder="${L('e.g. Health & Safety', 'ex.: Saúde e Segurança')}"></div>
        <div class="field"><label class="lbl">${L('Duration (minutes)', 'Duração (minutos)')}</label><input id="cMin" type="number" min="1" value="${E(c?.estimated_minutes || '')}"></div></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Category in Portuguese (optional)', 'Categoria em português (opcional)')}</label><input id="cCatPt" value="${E(c?.category_pt || '')}"></div>` : ''}
      <div class="row2"><div class="field"><label class="lbl">${L('Pass mark (%)', 'Nota mínima (%)')}</label><input id="cPass" type="number" min="0" max="100" value="${v?.passing_score ?? 80}"></div>
        <div class="field"><label class="lbl">${L('Attempts allowed', 'Tentativas permitidas')}</label><input id="cTries" type="number" min="1" value="${v?.max_attempts ?? 3}"></div></div>
      <div class="row2"><div class="field"><label class="lbl">${L('Certificate valid for (days)', 'Certificado válido por (dias)')}</label><input id="cValid" type="number" min="1" value="${v?.validity_days ?? 365}"><span class="help">${L('365 = renew every year', '365 = renovar todo ano')}</span></div>
        <div class="field"><label class="lbl">Status</label><select id="cStatus">${Object.entries(STAT()).map(([k, [, t]]) => `<option value="${k}" ${(c?.status || 'draft') === k ? 'selected' : ''}>${E(t)}</option>`).join('')}</select><span class="help">${L('Only published courses should be assigned.', 'Só cursos publicados devem ser atribuídos.')}</span></div></div>
      <div class="field"><label class="lbl">${L('Departments', 'Departamentos')}</label><span class="help" style="margin:-2px 0 8px">${L('Leave all unticked for a company-wide course.', 'Deixe tudo desmarcado para um curso de toda a empresa.')}</span>
        <div class="checks">${S.d.filter(x => x.active !== false).map(x => `<label class="check"><input type="checkbox" data-dept="${x.id}" ${sel.has(x.id) ? 'checked' : ''}> ${E(x.name)}</label>`).join('')}</div></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="cSave">${c ? L('Save', 'Salvar') : L('Create course', 'Criar curso')}</button>`,
  });
  const $ = s => m.querySelector(s);
  $('#cSave').onclick = ev => busy(ev.currentTarget, async () => {
    const payload = { title: $('#cTitle').value.trim(), description: $('#cDesc').value.trim() || null, category: $('#cCat').value.trim() || null, estimated_minutes: Number($('#cMin').value) || null, status: $('#cStatus').value };
    if (pt) { payload.title_pt = $('#cTitlePt').value.trim() || null; payload.description_pt = $('#cDescPt').value.trim() || null; payload.category_pt = $('#cCatPt').value.trim() || null; }
    if (!payload.title) return modalMsg(m, L('Give the course a title.', 'Dê um título ao curso.'));
    const ver = { passing_score: Math.min(100, Math.max(0, Number($('#cPass').value) || 80)), validity_days: Number($('#cValid').value) || 365, max_attempts: Number($('#cTries').value) || 3 };
    let cid = c?.id, res;
    if (c) {
      res = await sb.from('courses').update(payload).eq('id', c.id);
      if (!res.error && v) res = await sb.from('course_versions').update({ ...ver, published_at: payload.status === 'published' ? (v.published_at || new Date().toISOString()) : v.published_at }).eq('id', v.id);
    } else {
      payload.slug = payload.title.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-5);
      payload.created_by = S.p.id;
      const ins = await sb.from('courses').insert(payload).select().single(); res = ins;
      if (!ins.error) { cid = ins.data.id; res = await sb.from('course_versions').insert({ course_id: cid, version: 1, ...ver, sequential_required: true, published_at: payload.status === 'published' ? new Date().toISOString() : null }); }
    }
    if (res.error) return modalMsg(m, res.error.message);
    const targets = [...m.querySelectorAll('[data-dept]:checked')].map(x => ({ course_id: cid, department_id: x.dataset.dept }));
    await sb.from('course_department_targets').delete().eq('course_id', cid);
    if (targets.length) { const t = await sb.from('course_department_targets').upsert(targets, { onConflict: 'course_id,department_id' }); if (t.error) return modalMsg(m, t.error.message); }
    await log(c ? 'update_course' : 'create_course', 'course', cid, { title: payload.title });
    closeModal(); toast(L('Course saved.', 'Curso salvo.')); await actions.refresh(); if (!c) go('course/' + cid);
  });
};

/* ---------------- one course: overview + builder ---------------- */
let B = { cid: null, lessons: null };
routes.course = {
  title: () => L('Course', 'Curso'), nav: 'courses', allowed: () => can('manage_courses'),
  render(id) {
    const c = S.c.find(x => x.id === id);
    if (!c) return `<button class="back" data-go="courses">← ${L('Courses', 'Cursos')}</button><div class="card">${empty('🔍', L('Course not found.', 'Curso não encontrado.'))}</div>`;
    const v = currentVersion(c), A = S.a.filter(a => a.course_versions?.course_id === id && a.status !== 'cancelled'), done = A.filter(a => statusOf(a) === 'completed').length;
    const t = S.targets.filter(x => x.course_id === id).map(x => deptName(x.department_id));
    return `<button class="back" data-go="courses">← ${L('Courses', 'Cursos')}</button>
      <div class="page-head"><div><div class="tags" style="margin-bottom:6px">${statusBadge(c.status)}${pick(c, 'category') ? `<span class="badge">${E(pick(c, 'category'))}</span>` : ''}</div><h1>${E(pick(c, 'title'))}</h1><p>${E(pick(c, 'description') || '')}</p></div>
        <div class="actions"><button class="btn ghost" data-act="courseForm" data-id="${c.id}">⚙ ${L('Settings', 'Configurações')}</button>
        ${c.status === 'draft' ? `<button class="btn" data-act="publish" data-id="${c.id}">✓ ${L('Publish', 'Publicar')}</button>` : ''}
        ${can('assign_training') && c.status !== 'archived' ? `<button class="btn ${c.status === 'draft' ? 'ghost' : ''}" data-act="assignModal">＋ ${L('Assign', 'Atribuir')}</button>` : ''}</div></div>
      <div class="kpis">
        <div class="kpi" data-go="report/course:${c.id}"><div class="lbl">${L('Assigned', 'Atribuídos')}</div><div class="val">${A.length}</div></div>
        <div class="kpi" data-go="report/course:${c.id}"><div class="lbl"><i class="tone green"></i>${L('Completed', 'Concluídos')}</div><div class="val">${done}</div></div>
        <div class="kpi" style="cursor:default"><div class="lbl">${L('Pass mark', 'Nota mínima')}</div><div class="val">${v?.passing_score ?? '—'}%</div></div>
        <div class="kpi" style="cursor:default"><div class="lbl">${L('Valid for', 'Validade')}</div><div class="val" style="font-size:20px">${v?.validity_days ?? '—'} ${L('days', 'dias')}</div></div>
      </div>
      <div class="small muted" style="margin:-6px 0 16px">${L('For', 'Para')}: ${t.length ? E(t.join(', ')) : L('the whole company', 'toda a empresa')} · ${L('Attempts allowed', 'Tentativas')}: ${v?.max_attempts ?? '—'} · v${v?.version ?? 1}</div>
      <div class="card"><div class="card-head"><div><h2>${L('Course content', 'Conteúdo do curso')}</h2><div class="small muted">${L('Employees go through these steps in order.', 'Os funcionários passam por estes passos, em ordem.')}</div></div>
        <div class="actions"><button class="btn ghost sm" data-act="lessonForm" data-type="reading">＋ ${L('Content', 'Conteúdo')}</button><button class="btn ghost sm" data-act="lessonForm" data-type="quiz">＋ ${L('Quiz', 'Questionário')}</button><button class="btn ghost sm" data-act="lessonForm" data-type="acknowledgement">＋ ${L('Sign-off step', 'Passo de assinatura')}</button></div></div>
        <div id="builder">${B.cid === id && B.lessons ? builderHtml() : '<div class="loading" style="min-height:120px"><div class="spinner"></div></div>'}</div></div>
      <div class="card"><h2>${L('Danger zone', 'Zona de perigo')}</h2><p class="small muted">${L('Archive hides the course but keeps all records. Delete is only possible if nobody was ever assigned.', 'Arquivar esconde o curso mas mantém os registros. Excluir só é possível se ninguém foi atribuído.')}</p>
        <div class="actions"><button class="btn ghost" data-act="archiveCourse" data-id="${c.id}">${c.status === 'archived' ? L('Restore', 'Restaurar') : L('Archive', 'Arquivar')}</button><button class="btn danger-ghost" data-act="deleteCourse" data-id="${c.id}">${L('Delete course', 'Excluir curso')}</button></div></div>`;
  },
  async after(id) { if (B.cid !== id || !B.lessons || Date.now() - (B.at || 0) > 15000) await loadLessons(id); },
};
async function loadLessons(cid) {
  const v = currentVersion(S.c.find(x => x.id === cid)); B = { cid, vid: v?.id, lessons: null };
  if (!v) { B.lessons = []; return paintBuilder(); }
  const { data, error } = await sb.from('lessons').select('*,questions(*,answer_options(*))').eq('course_version_id', v.id).order('position');
  if (error) return toast(error.message, true);
  const optIds = (data || []).flatMap(l => (l.questions || []).flatMap(q => (q.answer_options || []).map(o => o.id)));
  if (optIds.length) {
    const { data: keys } = await sb.from('answer_keys').select('option_id,is_correct').in('option_id', optIds);
    const right = new Map((keys || []).map(k => [k.option_id, k.is_correct]));
    (data || []).forEach(l => (l.questions || []).forEach(q => (q.answer_options || []).forEach(o => { if (right.has(o.id)) o.is_correct = right.get(o.id); })));
  }
  B.lessons = data || []; B.at = Date.now(); paintBuilder();
}
const paintBuilder = () => { const el = document.getElementById('builder'); if (el) el.innerHTML = builderHtml(); };
const LT = () => ({ reading: ['📄', L('Reading', 'Leitura')], video: ['🎬', L('Video', 'Vídeo')], image: ['🖼', L('Image', 'Imagem')], quiz: ['❓', L('Quiz', 'Questionário')], acknowledgement: ['✍', L('Sign-off', 'Assinatura')] });
function builderHtml() {
  const L0 = B.lessons;
  if (!L0.length) return empty('🧩', L('No content yet. Start with “+ Content”, then add a quiz and a sign-off step.', 'Ainda sem conteúdo. Comece por “+ Conteúdo”, depois adicione um questionário e um passo de assinatura.'));
  const warn = [];
  if (!L0.some(l => l.lesson_type === 'quiz')) warn.push(L('This course has no quiz, so employees cannot complete it.', 'Este curso não tem questionário, por isso os funcionários não o conseguem concluir.'));
  L0.filter(l => l.lesson_type === 'quiz' && !(l.questions || []).length).forEach(l => warn.push(L(`The quiz “${l.title}” has no questions.`, `O questionário “${l.title}” não tem perguntas.`)));
  return (warn.length ? `<div class="notice warn"><div class="ic">⚠</div><div class="grow small">${warn.map(E).join('<br>')}</div></div>` : '') + L0.map((l, i) => {
    const [ic, tl] = LT()[l.lesson_type] || ['•', l.lesson_type], qs = (l.questions || []).slice().sort((a, b) => (a.position || 0) - (b.position || 0));
    return `<div class="list-item" style="align-items:flex-start"><div class="module grow"><div class="num">${i + 1}</div><div class="grow">
      <div class="small muted">${ic} ${E(tl)}</div><b>${E(pick(l, 'title'))}</b>
      ${pick(l, 'content') ? `<div class="small muted" style="white-space:pre-wrap;max-height:3.2em;overflow:hidden">${E(pick(l, 'content'))}</div>` : ''}
      ${l.media_url ? `<div class="small">📎 <a href="#" data-act="openMedia" data-url="${E(l.media_url)}">${L('Attached file', 'Arquivo anexado')}</a></div>` : ''}
      ${l.lesson_type === 'quiz' ? `<div style="margin-top:8px">${qs.map((q, j) => `<div class="qrow"><span class="small"><b>${j + 1}.</b> ${E(pick(q, 'prompt'))} <span class="muted">· ${(q.answer_options || []).length} ${L('options', 'opções')}</span></span><span class="actions"><button class="btn ghost sm" data-act="questionForm" data-lesson="${l.id}" data-q="${q.id}">${L('Edit', 'Editar')}</button><button class="btn danger-ghost sm" data-act="deleteQuestion" data-q="${q.id}">✕</button></span></div>`).join('')}
        <button class="btn ghost sm" style="margin-top:8px" data-act="questionForm" data-lesson="${l.id}">＋ ${L('Add question', 'Adicionar pergunta')}</button></div>` : ''}
    </div></div>
    <div class="actions" style="flex-wrap:nowrap"><button class="btn ghost sm" data-act="moveLesson" data-id="${l.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} title="${L('Move up', 'Subir')}">↑</button><button class="btn ghost sm" data-act="moveLesson" data-id="${l.id}" data-d="1" ${i === L0.length - 1 ? 'disabled' : ''} title="${L('Move down', 'Descer')}">↓</button>
      <button class="btn ghost sm" data-act="lessonForm" data-id="${l.id}">${L('Edit', 'Editar')}</button><button class="btn danger-ghost sm" data-act="deleteLesson" data-id="${l.id}">✕</button></div></div>`;
  }).join('');
}
actions.openMedia = async d => { const u = await mediaUrl(d.url); if (u) window.open(u, '_blank', 'noopener'); else toast(L('File not available.', 'Arquivo indisponível.'), true); };
actions.publish = async d => {
  const c = S.c.find(x => x.id === d.id), v = currentVersion(c);
  const { error } = await sb.from('courses').update({ status: 'published' }).eq('id', c.id); if (error) throw error;
  if (v && !v.published_at) await sb.from('course_versions').update({ published_at: new Date().toISOString() }).eq('id', v.id);
  await log('update_course', 'course', c.id, { title: c.title, status: 'published' }); toast(L('Course published.', 'Curso publicado.')); await actions.refresh();
};
actions.archiveCourse = async d => {
  const c = S.c.find(x => x.id === d.id), status = c.status === 'archived' ? 'draft' : 'archived';
  const { error } = await sb.from('courses').update({ status }).eq('id', c.id); if (error) throw error;
  await log('update_course', 'course', c.id, { title: c.title, status }); await actions.refresh();
};
actions.deleteCourse = async d => {
  const used = S.a.some(a => a.course_versions?.course_id === d.id) || S.co.some(x => x.course_versions?.course_id === d.id);
  if (used) return toast(L('This course has training records. Archive it instead.', 'Este curso tem registros de treinamento. Arquive-o em vez de excluir.'), true);
  if (!await confirmBox(L('Delete this course and all its content?', 'Excluir este curso e todo o seu conteúdo?'), { danger: true, ok: L('Delete', 'Excluir') })) return;
  const { error } = await sb.from('courses').delete().eq('id', d.id); if (error) throw error;
  toast(L('Course deleted.', 'Curso excluído.')); go('courses'); await actions.refresh();
};

/* module (lesson) form */
actions.lessonForm = d => {
  const l = d.id ? B.lessons.find(x => x.id === d.id) : null, type = l?.lesson_type || d.type || 'reading', pt = hasPt(B.lessons);
  const defTitle = { quiz: L('Quiz', 'Questionário'), acknowledgement: L('Confirm completion', 'Confirmar conclusão') }[type] || '';
  const m = openModal({
    title: l ? L('Edit step', 'Editar passo') : L('Add step', 'Adicionar passo'), wide: true,
    body: `<div class="row2"><div class="field"><label class="lbl">${L('Type', 'Tipo')}</label><select id="lType">${Object.entries(LT()).map(([k, [ic, t]]) => `<option value="${k}" ${k === type ? 'selected' : ''}>${ic} ${E(t)}</option>`).join('')}</select></div>
        <div class="field"><label class="lbl">${L('Title', 'Título')}</label><input id="lTitle" value="${E(l?.title || defTitle)}"></div></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Title in Portuguese (optional)', 'Título em português (opcional)')}</label><input id="lTitlePt" value="${E(l?.title_pt || '')}"></div>` : ''}
      <div class="field"><label class="lbl">${L('Text', 'Texto')}</label><textarea id="lText" style="min-height:150px" placeholder="${L('What should the employee read?', 'O que o funcionário deve ler?')}">${E(l?.content || '')}</textarea><span class="help" id="lHelp"></span></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Text in Portuguese (optional)', 'Texto em português (opcional)')}</label><textarea id="lTextPt" style="min-height:90px">${E(l?.content_pt || '')}</textarea></div>` : ''}
      <div class="row2" id="lMediaRow"><div class="field"><label class="lbl">${L('Upload a file (image, video or PDF)', 'Enviar arquivo (imagem, vídeo ou PDF)')}</label><input id="lFile" type="file" accept="image/*,video/mp4,video/webm,application/pdf"><span class="help">${L('Max 50 MB.', 'Máx. 50 MB.')}${l?.media_url ? ' ' + L('A file is already attached — choose a new one to replace it.', 'Já existe um arquivo — escolha outro para o substituir.') : ''}</span></div>
        <div class="field"><label class="lbl">${L('…or paste a link (YouTube, website)', '…ou cole um link (YouTube, site)')}</label><input id="lUrl" value="${E(l?.media_url && !l.media_url.startsWith('storage://') ? l.media_url : '')}" placeholder="https://"></div></div>
      ${l?.media_url ? `<label class="check" style="width:max-content"><input type="checkbox" id="lRemove"> ${L('Remove the attached file', 'Remover o arquivo anexado')}</label>` : ''}`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="lSave">${L('Save', 'Salvar')}</button>`,
  });
  const $ = s => m.querySelector(s);
  const help = () => { const t = $('#lType').value; $('#lHelp').textContent = t === 'quiz' ? L('After saving, add the questions with “+ Add question”.', 'Depois de salvar, adicione as perguntas com “+ Adicionar pergunta”.') : t === 'acknowledgement' ? L('Put this last. The employee signs with their name here.', 'Coloque no fim. Aqui o funcionário assina com o nome.') : ''; };
  $('#lType').onchange = help; help();
  $('#lSave').onclick = ev => busy(ev.currentTarget, async () => {
    const title = $('#lTitle').value.trim(); if (!title) return modalMsg(m, L('Give this step a title.', 'Dê um título a este passo.'));
    let media = l?.media_url || null;
    if ($('#lRemove')?.checked) media = null;
    const url = $('#lUrl').value.trim(); if (url) media = url;
    const f = $('#lFile').files[0];
    if (f) {
      if (f.size > 50 * 1024 * 1024) return modalMsg(m, L('The file is larger than 50 MB.', 'O arquivo tem mais de 50 MB.'));
      const path = B.vid + '/' + crypto.randomUUID() + '.' + (f.name.split('.').pop() || 'bin').toLowerCase();
      const up = await sb.storage.from('training-media').upload(path, f, { contentType: f.type }); if (up.error) return modalMsg(m, up.error.message);
      media = 'storage://training-media/' + path;
    }
    const p = { course_version_id: B.vid, title, lesson_type: $('#lType').value, content: $('#lText').value.trim() || null, media_url: media, required: true };
    if (pt) { p.title_pt = $('#lTitlePt').value.trim() || null; p.content_pt = $('#lTextPt').value.trim() || null; }
    let res;
    if (l) res = await sb.from('lessons').update(p).eq('id', l.id);
    else { p.position = B.lessons.length ? Math.max(...B.lessons.map(x => Number(x.position) || 0)) + 1 : 1; res = await sb.from('lessons').insert(p); }
    if (res.error) return modalMsg(m, res.error.message);
    await log(l ? 'update_module' : 'create_module', 'course', B.cid, { title });
    closeModal(); toast(L('Saved.', 'Salvo.')); await loadLessons(B.cid);
  });
};
actions.deleteLesson = async d => {
  if (!await confirmBox(L('Delete this step (and its questions)?', 'Excluir este passo (e as suas perguntas)?'), { danger: true, ok: L('Delete', 'Excluir') })) return;
  const { error } = await sb.from('lessons').delete().eq('id', d.id); if (error) throw error; await loadLessons(B.cid);
};
actions.moveLesson = async (d, btn) => busy(btn, async () => {
  const a = B.lessons.slice().sort((x, y) => x.position - y.position), i = a.findIndex(x => x.id === d.id), j = i + Number(d.d);
  if (j < 0 || j >= a.length) return;
  const [x, y] = [a[i], a[j]], tmp = Math.max(...a.map(z => Number(z.position) || 0)) + 1000;
  for (const [id, pos] of [[x.id, tmp], [y.id, x.position], [x.id, y.position]]) { const r = await sb.from('lessons').update({ position: pos }).eq('id', id); if (r.error) throw r.error; }
  await loadLessons(B.cid);
});

/* quiz question form — pick the right answer with a radio button */
actions.questionForm = d => {
  const l = B.lessons.find(x => x.id === d.lesson), q = d.q ? (l.questions || []).find(x => x.id === d.q) : null;
  const os = (q?.answer_options || []).slice().sort((a, b) => a.position - b.position);
  const known = os.some(o => 'is_correct' in o), pt = hasPt(B.lessons);
  const row = (i, o) => `<div class="optrow"><input type="radio" name="right" value="${i}" ${known && o?.is_correct ? 'checked' : ''} title="${L('Correct answer', 'Resposta correta')}"><input class="optTxt" value="${E(o?.option_text || '')}" placeholder="${L('Answer', 'Resposta')} ${String.fromCharCode(65 + i)}${pt ? ' (English)' : ''}">${pt ? `<input class="optPt" value="${E(o?.option_text_pt || '')}" placeholder="${L('In Portuguese', 'Em português')}">` : ''}</div>`;
  const m = openModal({
    title: q ? L('Edit question', 'Editar pergunta') : L('New question', 'Nova pergunta'),
    body: `<div class="field"><label class="lbl">${L('Question', 'Pergunta')}${pt ? ' (English)' : ''}</label><textarea id="qText" style="min-height:70px">${E(q?.prompt || '')}</textarea></div>
      ${pt ? `<div class="field"><label class="lbl">${L('Question in Portuguese (optional)', 'Pergunta em português (opcional)')}</label><textarea id="qTextPt" style="min-height:60px">${E(q?.prompt_pt || '')}</textarea></div>` : ''}
      <label class="lbl">${L('Answers — tick the correct one', 'Respostas — marque a correta')}</label><div id="qOpts">${[0, 1, 2, 3].map(i => row(i, os[i])).join('')}</div>
      <button class="btn ghost sm" type="button" id="qMore">＋ ${L('Another answer', 'Outra resposta')}</button>
      ${q && !known ? `<div class="msg info">${L('Please tick the correct answer again before saving.', 'Marque novamente a resposta correta antes de salvar.')}</div>` : ''}
      <div class="field" style="margin-top:12px"><label class="lbl">${L('Explanation (optional)', 'Explicação (opcional)')}</label><input id="qExp" value="${E(q?.explanation || '')}"></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="qSave">${L('Save question', 'Salvar pergunta')}</button>`,
  });
  const $ = s => m.querySelector(s);
  $('#qMore').onclick = () => { const n = m.querySelectorAll('.optrow').length; if (n < 6) $('#qOpts').insertAdjacentHTML('beforeend', row(n)); };
  $('#qSave').onclick = ev => busy(ev.currentTarget, async () => {
    const rows = [...m.querySelectorAll('.optrow')].map(r => ({ text: r.querySelector('.optTxt').value.trim(), pt: r.querySelector('.optPt')?.value.trim() || null, right: r.querySelector('[type=radio]').checked })).filter(x => x.text);
    if (!$('#qText').value.trim() || rows.length < 2) return modalMsg(m, L('Write the question and at least two answers.', 'Escreva a pergunta e pelo menos duas respostas.'));
    if (rows.filter(x => x.right).length !== 1) return modalMsg(m, L('Tick the correct answer (the circle next to it).', 'Marque a resposta correta (o círculo ao lado).'));
    const args = { p_lesson_id: l.id, p_question_id: q?.id || null, p_prompt: $('#qText').value.trim(), p_explanation: $('#qExp').value.trim() || null, p_options: rows.map(x => (pt ? { text: x.text, text_pt: x.pt, correct: x.right } : { text: x.text, correct: x.right })) };
    if (pt) args.p_prompt_pt = $('#qTextPt').value.trim() || null;
    const { error } = await sb.rpc('admin_save_quiz_question', args);
    if (error) return modalMsg(m, error.message);
    closeModal(); toast(L('Question saved.', 'Pergunta salva.')); await loadLessons(B.cid);
  });
};
actions.deleteQuestion = async d => {
  if (!await confirmBox(L('Delete this question?', 'Excluir esta pergunta?'), { danger: true, ok: L('Delete', 'Excluir') })) return;
  const { error } = await sb.rpc('admin_delete_question', { p_question_id: d.q }); if (error) throw error; await loadLessons(B.cid);
};

/* ---------------- certificates (all employees) ---------------- */
routes.certificates = {
  title: () => L('Certificates', 'Certificados'), allowed: () => can('view_history'),
  render() {
    const f = S.f;
    return `<div class="page-head"><div><h1>${L('Certificates', 'Certificados')}</h1><p>${L('Every completed training, with its electronic signature.', 'Todos os treinamentos concluídos, com a assinatura eletrônica.')}</p></div>
      <div class="actions"><button class="btn ghost" data-act="registerPdf">⬇ ${L('Register PDF', 'Registro geral PDF')}</button><button class="btn" data-act="certSelected">🎓 ${L('PDF of selected', 'PDF dos selecionados')}</button></div></div>
      <div class="filters"><input type="search" class="search" placeholder="${L('Search employee or training', 'Pesquisar funcionário ou treinamento')}" value="${E(f.hq || '')}" data-input="certF" data-k="hq">
        <select data-input="certF" data-k="hc">${opts(S.c, f.hc, L('All training', 'Todos os treinamentos'), c => pick(c, 'title'))}</select>
        <input type="date" data-input="certF" data-k="hf" value="${E(f.hf || '')}" title="${L('From', 'De')}"><input type="date" data-input="certF" data-k="ht" value="${E(f.ht || '')}" title="${L('To', 'Até')}"></div>
      <div id="certBody">${certTable()}</div>`;
  },
};
function certRows() {
  const f = S.f, q = (f.hq || '').toLowerCase(), ids = new Set(S.e.map(e => e.auth_user_id));
  const from = f.hf ? new Date(f.hf + 'T00:00:00') : null, to = f.ht ? new Date(f.ht + 'T23:59:59') : null;
  return S.co.filter(c => ids.has(c.user_id)).filter(c => {
    const e = empByUser(c.user_id), dt = new Date(c.completed_at);
    return (!q || [e?.full_name, e?.employee_id, pick(c.course_versions?.courses, 'title'), c.certificate_ref].some(v => String(v || '').toLowerCase().includes(q))) && (!f.hc || c.course_versions?.course_id === f.hc) && (!from || dt >= from) && (!to || dt <= to);
  });
}
function certTable() {
  const rows = certRows();
  if (!rows.length) return `<div class="card">${empty('🎓', L('No certificates found.', 'Nenhum certificado encontrado.'))}</div>`;
  return `<div class="table-wrap"><table><tr><th style="width:36px"><input type="checkbox" id="certAll" data-input="certAll"></th><th>${L('Employee', 'Funcionário')}</th><th>${L('Training', 'Treinamento')}</th><th>${L('Completed', 'Concluído')}</th><th>${L('Score', 'Nota')}</th><th>${L('Valid until', 'Válido até')}</th><th>${L('Signed', 'Assinado')}</th><th></th></tr>
    ${rows.map(c => { const e = empByUser(c.user_id), ack = S.ack.find(a => a.completion_id === c.id), exp = c.valid_until && new Date(c.valid_until) < new Date(); return `<tr><td><input type="checkbox" class="certSel" value="${c.id}"></td>
      <td class="click" data-go="employee/${e?.id}"><div class="person">${avatar(e)}<div><b>${E(e?.full_name || '—')}</b><small>${E(e?.employee_id || '')}</small></div></div></td><td>${E(pick(c.course_versions?.courses, 'title'))}</td><td>${fmt(c.completed_at)}</td><td>${c.score ?? '—'}%</td>
      <td>${exp ? `<span class="badge red">${fmt(c.valid_until)}</span>` : fmt(c.valid_until)}</td><td>${ack ? `<span class="badge green">✓ ${fmt(ack.acknowledged_at)}</span>` : `<span class="badge amber">${L('Pending', 'Pendente')}</span>`}</td>
      <td><button class="btn ghost sm" data-act="certPdf" data-id="${c.id}">PDF</button></td></tr>`; }).join('')}</table></div><p class="small muted">${rows.length} ${L('certificates', 'certificados')}</p>`;
}
actions.certF = el => { S.f[el.dataset.k] = el.value; document.getElementById('certBody').innerHTML = certTable(); };
actions.certAll = el => document.querySelectorAll('.certSel').forEach(x => { x.checked = el.checked; });
actions.certSelected = () => {
  const ids = [...document.querySelectorAll('.certSel:checked')].map(x => x.value);
  if (!ids.length) return toast(L('Tick the certificates you want first (or the box at the top for all).', 'Marque primeiro os certificados (ou a caixa no topo para todos).'), true);
  certificatesPDF(ids);
};
actions.registerPdf = () => registerPDF(certRows());

/* ---------------- audit log ---------------- */
routes.audit = {
  title: () => L('Audit log', 'Auditoria'), allowed: () => can('view_audit'),
  render() {
    const f = S.f, acts = [...new Set(S.audit.map(x => x.action).filter(Boolean))].sort();
    return `<div class="page-head"><div><h1>${L('Audit log', 'Registro de auditoria')}</h1><p>${L('Who did what, and when.', 'Quem fez o quê, e quando.')}</p></div><button class="btn ghost" data-act="auditCsv">⬇ CSV</button></div>
      <div class="filters"><input type="search" class="search" placeholder="${L('Search', 'Pesquisar')}" value="${E(f.uq || '')}" data-input="audF" data-k="uq">
        <select data-input="audF" data-k="ua"><option value="">${L('All actions', 'Todas as ações')}</option>${acts.map(a => `<option value="${E(a)}" ${f.ua === a ? 'selected' : ''}>${E(alabel(a))}</option>`).join('')}</select>
        <input type="date" data-input="audF" data-k="uf" value="${E(f.uf || '')}"><input type="date" data-input="audF" data-k="ut" value="${E(f.ut || '')}"></div>
      <div id="audBody">${auditTable()}</div>`;
  },
};
let alabel = a => a, aname = id => id;
import('./admin.js').then(m => { alabel = m.actionLabel; aname = m.actorName; });
const details = r => Object.entries(r.details || {}).map(([k, v]) => k.replaceAll('_', ' ') + ': ' + (typeof v === 'object' ? (Array.isArray(v) ? v.length + ' item(s)' : JSON.stringify(v)) : v)).join(' · ');
function auditRows() {
  const f = S.f, q = (f.uq || '').toLowerCase(), from = f.uf ? new Date(f.uf + 'T00:00:00') : null, to = f.ut ? new Date(f.ut + 'T23:59:59') : null;
  return S.audit.filter(r => { const dt = new Date(r.created_at); return (!q || [aname(r.actor_id), alabel(r.action), details(r)].join(' ').toLowerCase().includes(q)) && (!f.ua || r.action === f.ua) && (!from || dt >= from) && (!to || dt <= to); });
}
function auditTable() {
  const rows = auditRows();
  if (!rows.length) return `<div class="card">${empty('🕑', L('No records found.', 'Nenhum registro encontrado.'))}</div>`;
  return `<div class="table-wrap"><table><tr><th>${L('When', 'Quando')}</th><th>${L('Who', 'Quem')}</th><th>${L('What', 'O quê')}</th><th>${L('Details', 'Detalhes')}</th></tr>
    ${rows.map(r => `<tr><td class="small" style="white-space:nowrap">${fmtTime(r.created_at)}</td><td><b>${E(aname(r.actor_id))}</b></td><td>${E(alabel(r.action))}</td><td class="small muted">${E(details(r))}</td></tr>`).join('')}</table></div>`;
}
actions.audF = el => { S.f[el.dataset.k] = el.value; document.getElementById('audBody').innerHTML = auditTable(); };
actions.auditCsv = () => csvDownload([['date', 'actor', 'action', 'entity', 'details'], ...auditRows().map(r => [r.created_at, aname(r.actor_id), r.action, r.entity_type, details(r)])], 'audit-log.csv');

/* ---------------- settings ---------------- */
routes.settings = {
  title: () => L('Settings', 'Configurações'), allowed: () => can('manage_structure') || isAdmin(),
  render() {
    const struct = can('manage_structure');
    const staff = S.people.filter(e => e.auth_user_id && ['trainer', 'manager'].includes(e.app_role));
    const list = (type, items, extra = () => '') => items.length ? items.map(x => `<div class="list-item"><div class="grow"><b>${E(x.name)}</b>${extra(x)}</div><button class="btn ghost sm" data-act="renameItem" data-type="${type}" data-id="${x.id}">${L('Rename', 'Renomear')}</button><button class="btn danger-ghost sm" data-act="removeItem" data-type="${type}" data-id="${x.id}">✕</button></div>`).join('') : `<p class="muted small">${L('None yet.', 'Nenhum ainda.')}</p>`;
    return `<div class="page-head"><div><h1>${L('Settings', 'Configurações')}</h1><p>${L('Company structure and who can do what.', 'Estrutura da empresa e quem pode fazer o quê.')}</p></div></div>
      ${isAdmin() ? `<div class="card"><div class="card-head"><div><h2>${L('Permissions', 'Permissões')}</h2><div class="small muted">${L('Trainers and managers only see what you allow here. Admins see everything.', 'Instrutores e gestores só veem o que autorizar aqui. Administradores veem tudo.')}</div></div></div>
        ${staff.length ? staff.map(e => `<div class="list-item">${avatar(e)}<div class="grow"><b>${E(e.full_name)}</b><div class="small muted">${E(roleLabel(e.app_role))}</div></div><button class="btn ghost sm" data-act="permModal" data-uid="${e.auth_user_id}">🔑 ${L('Edit permissions', 'Editar permissões')}</button></div>`).join('')
          : `<p class="small muted">${L('No trainers or managers yet. Change an employee’s access level to Trainer or Manager first.', 'Ainda não há instrutores ou gestores. Primeiro altere o nível de acesso de um funcionário para Instrutor ou Gestor.')}</p>`}</div>` : ''}
      ${struct ? `<div class="grid g3">
        <div class="card"><h2>${L('Departments', 'Departamentos')}</h2><div style="display:flex;gap:6px;margin:10px 0"><input id="newDept" placeholder="${L('New department', 'Novo departamento')}"><button class="btn" data-act="addItem" data-type="departments">＋</button></div>${list('departments', S.d)}</div>
        <div class="card"><h2>${L('Job roles', 'Cargos')}</h2><div style="display:grid;gap:6px;margin:10px 0"><select id="newRoleDept">${opts(S.d, null, L('Department…', 'Departamento…'))}</select><div style="display:flex;gap:6px"><input id="newRole" placeholder="${L('New job role', 'Novo cargo')}"><button class="btn" data-act="addItem" data-type="job_roles">＋</button></div></div>${list('job_roles', S.r, x => `<div class="small muted">${E(deptName(x.department_id))}</div>`)}</div>
        <div class="card"><h2>${L('Shifts', 'Turnos')}</h2><div style="display:flex;gap:6px;margin:10px 0"><input id="newShift" placeholder="${L('New shift', 'Novo turno')}"><button class="btn" data-act="addItem" data-type="shifts">＋</button></div>${list('shifts', S.s)}</div></div>` : ''}`;
  },
};
actions.addItem = async (d, btn) => busy(btn, async () => {
  let p;
  if (d.type === 'departments') p = { name: document.getElementById('newDept').value.trim() };
  else if (d.type === 'shifts') p = { name: document.getElementById('newShift').value.trim() };
  else { p = { name: document.getElementById('newRole').value.trim(), department_id: document.getElementById('newRoleDept').value }; if (!p.department_id) return toast(L('Choose the department first.', 'Escolha primeiro o departamento.'), true); }
  if (!p.name) return toast(L('Type a name first.', 'Digite primeiro um nome.'), true);
  const { error } = await sb.from(d.type).insert(p); if (error) throw error; toast(L('Added.', 'Adicionado.')); await actions.refresh();
});
actions.renameItem = d => {
  const list = { departments: S.d, job_roles: S.r, shifts: S.s }[d.type], x = list.find(i => i.id === d.id);
  const m = openModal({ title: L('Rename', 'Renomear'), body: `<input id="rn" value="${E(x.name)}">`, foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="rnGo">${L('Save', 'Salvar')}</button>` });
  m.querySelector('#rnGo').onclick = ev => busy(ev.currentTarget, async () => {
    const name = m.querySelector('#rn').value.trim(); if (!name) return;
    const { error } = await sb.from(d.type).update({ name }).eq('id', d.id); if (error) return modalMsg(m, error.message);
    closeModal(); await actions.refresh();
  });
};
actions.removeItem = async d => {
  if (!await confirmBox(L('Delete this item?', 'Excluir este item?'), { danger: true, ok: L('Delete', 'Excluir') })) return;
  const { error } = await sb.from(d.type).delete().eq('id', d.id);
  if (error) return toast(L('It cannot be deleted while people are using it.', 'Não pode ser excluído enquanto estiver em uso.'), true);
  await actions.refresh();
};

/* ---------------- permissions (admin) ---------------- */
const PERMS = () => [
  ['view_reports', L('See dashboard, reports and matrix', 'Ver painel, relatórios e matriz')],
  ['manage_employees', L('Manage employees', 'Gerenciar funcionários')],
  ['assign_training', L('Assign training', 'Atribuir treinamentos')],
  ['manage_courses', L('Create and edit courses', 'Criar e editar cursos')],
  ['view_history', L('See all certificates', 'Ver todos os certificados')],
  ['manage_structure', L('Edit departments, roles and shifts', 'Editar departamentos, cargos e turnos')],
  ['view_audit', L('See the audit log', 'Ver a auditoria')],
];
actions.permModal = async d => {
  const uid = d.uid, e = empByUser(uid);
  const [{ data: p }, { data: dd }, { data: cc }] = await Promise.all([
    sb.from('user_permissions').select('*').eq('user_id', uid), sb.from('user_department_access').select('*').eq('user_id', uid), sb.from('user_course_access').select('*').eq('user_id', uid)]);
  const ps = new Set((p || []).filter(x => x.allowed !== false).map(x => x.permission_key)), ds = new Set((dd || []).map(x => x.department_id)), cs = new Set((cc || []).map(x => x.course_id));
  const m = openModal({
    title: L('Permissions', 'Permissões') + ' · ' + E(e?.full_name || ''), wide: true,
    body: `<label class="lbl">${L('What can this person do?', 'O que esta pessoa pode fazer?')}</label><div class="checks" style="margin-bottom:16px">${PERMS().map(([k, t]) => `<label class="check"><input type="checkbox" data-perm="${k}" ${ps.has(k) ? 'checked' : ''}> ${E(t)}</label>`).join('')}</div>
      <label class="lbl">${L('Which departments?', 'Quais departamentos?')}</label><span class="help" style="margin:-2px 0 8px">${L('Leave empty for all.', 'Deixe vazio para todos.')}</span><div class="checks" style="margin-bottom:16px">${S.d.map(x => `<label class="check"><input type="checkbox" data-pd="${x.id}" ${ds.has(x.id) ? 'checked' : ''}> ${E(x.name)}</label>`).join('')}</div>
      <label class="lbl">${L('Which courses?', 'Quais cursos?')}</label><span class="help" style="margin:-2px 0 8px">${L('Leave empty for all.', 'Deixe vazio para todos.')}</span><div class="checks">${S.c.map(x => `<label class="check"><input type="checkbox" data-pc="${x.id}" ${cs.has(x.id) ? 'checked' : ''}> ${E(pick(x, 'title'))}</label>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="pSave">${L('Save permissions', 'Salvar permissões')}</button>`,
  });
  m.querySelector('#pSave').onclick = ev => busy(ev.currentTarget, async () => {
    const P = [...m.querySelectorAll('[data-perm]:checked')].map(x => ({ user_id: uid, permission_key: x.dataset.perm, allowed: true }));
    const D = [...m.querySelectorAll('[data-pd]:checked')].map(x => ({ user_id: uid, department_id: x.dataset.pd }));
    const C = [...m.querySelectorAll('[data-pc]:checked')].map(x => ({ user_id: uid, course_id: x.dataset.pc }));
    const del = await Promise.all([sb.from('user_permissions').delete().eq('user_id', uid), sb.from('user_department_access').delete().eq('user_id', uid), sb.from('user_course_access').delete().eq('user_id', uid)]);
    const de = del.find(x => x.error)?.error; if (de) return modalMsg(m, de.message);
    const ins = await Promise.all([P.length && sb.from('user_permissions').upsert(P, { onConflict: 'user_id,permission_key' }), D.length && sb.from('user_department_access').upsert(D, { onConflict: 'user_id,department_id' }), C.length && sb.from('user_course_access').upsert(C, { onConflict: 'user_id,course_id' })].filter(Boolean));
    const ie = ins.find(x => x.error)?.error; if (ie) return modalMsg(m, ie.message);
    await log('update_permissions', 'employee', uid, { employee: e?.full_name || '', permissions: P.map(x => x.permission_key), departments: D.length, courses: C.length });
    closeModal(); toast(L('Permissions saved.', 'Permissões salvas.'));
  });
};
