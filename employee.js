// AN Training Hub — employee side: home, my training, course player, certificates, notifications
import {
  sb, S, L, E, lang, fmt, fmtTime, pick, routes, actions, go, toast, openModal, closeModal, modalMsg, busy, avatar,
  courseTitle, courseOf, badge, statusOf, extensions, completionOf, attemptsOf, maxAttempts, myAssignments, mediaUrl, isEmployee, deptName, roleName,
} from './core.js';
import { certificatesPDF } from './pdf.js';

const ackOf = c => S.ack.find(a => a.completion_id === c.id);
const myCompletions = () => S.co.filter(c => c.user_id === S.p.id);

/* one training card */
function trainCard(a) {
  const s = statusOf(a), c = completionOf(a), tries = attemptsOf(a.id).length, max = maxAttempts(a);
  const locked = s === 'failed' && tries >= max;
  const course = courseOf(a), ext = extensions(a.id);
  let btn = '';
  if (s === 'completed' || s === 'expired') {
    const ack = c && ackOf(c);
    btn = c && !ack ? `<button class="btn" data-act="signCompletion" data-id="${c.id}">✍ ${L('Sign to confirm', 'Assinar para confirmar')}</button>`
      : c ? `<button class="btn ghost" data-act="certPdf" data-id="${c.id}">🎓 ${L('Certificate', 'Certificado')}</button>` : '';
  } else if (locked) btn = `<span class="muted small">${L('No attempts left — please speak to your trainer.', 'Sem tentativas restantes — fale com o seu instrutor.')}</span>`;
  else btn = `<button class="btn" data-go="learn/${a.id}">${s === 'not_started' ? L('Start', 'Começar') : s === 'failed' ? L('Try again', 'Tentar de novo') : L('Continue', 'Continuar')} →</button>`;
  return `<div class="train-card">
    <div class="top"><h3>${E(courseTitle(a))}</h3>${badge(a)}</div>
    <div class="meta">
      ${a.due_at ? `<span>📅 ${L('Due', 'Prazo')}: <b>${fmt(a.due_at)}</b></span>` : ''}
      ${course?.estimated_minutes ? `<span>⏱ ${course.estimated_minutes} min</span>` : ''}
      ${tries && s !== 'completed' ? `<span>${L('Attempts', 'Tentativas')}: ${tries}/${max}</span>` : ''}
      ${c ? `<span>${L('Score', 'Nota')}: <b>${c.score ?? '—'}%</b></span>` : ''}
      ${c?.valid_until ? `<span>${L('Valid until', 'Válido até')}: ${fmt(c.valid_until)}</span>` : ''}
      ${ext.length && s !== 'completed' ? `<span>${L('Deadline extended from', 'Prazo prorrogado de')} ${fmt(ext[ext.length - 1].old_due_at)}</span>` : ''}
    </div>
    <div class="actions">${btn}</div></div>`;
}

/* ---------------- home ---------------- */
routes.home = {
  title: () => L('Home', 'Início'),
  allowed: () => isEmployee(),
  render() {
    const e = S.me || {}, mine = myAssignments();
    const todo = mine.filter(a => !['completed', 'expired'].includes(statusOf(a)));
    const late = mine.filter(a => ['overdue', 'failed'].includes(statusOf(a)));
    const unsigned = myCompletions().filter(c => !ackOf(c));
    const canPhoto = !e.photo_url || e.photo_change_authorized;
    const first = (e.full_name || S.p.full_name || '').split(' ')[0];
    return `
      <div class="hero">${avatar(e, 'lg')}<div><div class="muted">${L('Welcome', 'Bem-vindo(a)')},</div><h1>${E(first)}</h1>
        <div class="muted small">${E([e.employee_id, e.department_id && deptName(e.department_id), e.job_role_id && roleName(e.job_role_id)].filter(Boolean).join(' • '))}</div></div></div>
      ${canPhoto ? `<div class="notice info"><div class="ic">📷</div><div class="grow"><b>${e.photo_url ? L('You can update your photo', 'Pode atualizar a sua foto') : L('Add your profile photo', 'Adicione a sua foto de perfil')}</b><div class="small muted">${L('It is used to identify you on your training records.', 'Ela é usada para identificar você nos registros de treinamento.')}</div></div>
        <input type="file" id="myPhoto" accept="image/*" class="hide" data-input="photoPicked"><button class="btn" data-act="uploadMyPhoto">${L('Choose photo', 'Escolher foto')}</button></div>` : ''}
      ${unsigned.length ? `<div class="notice warn"><div class="ic">✍</div><div class="grow"><b>${L('Signature needed', 'Falta a sua assinatura')}</b><div class="small">${unsigned.length} ${L('completed training still needs your electronic signature.', 'treinamento(s) concluído(s) ainda precisa(m) da sua assinatura eletrônica.')}</div></div><button class="btn" data-act="signCompletion" data-id="${unsigned[0].id}">${L('Sign now', 'Assinar agora')}</button></div>` : ''}
      ${late.length ? `<div class="notice bad"><div class="ic">⚠</div><div class="grow"><b>${L('Training needs your attention', 'Treinamentos precisam da sua atenção')}</b><div class="small">${late.length} ${L('item(s) overdue or not passed.', 'item(ns) atrasado(s) ou não aprovado(s).')}</div></div></div>`
        : !todo.length ? `<div class="notice ok"><div class="ic">✓</div><div class="grow"><b>${L('You’re up to date', 'Você está em dia')}</b><div class="small">${L('No training needs action right now.', 'Nenhum treinamento precisa de ação agora.')}</div></div></div>` : ''}
      <div class="kpis">
        <div class="kpi" data-go="my"><div class="lbl"><i class="tone blue"></i>${L('To do', 'A fazer')}</div><div class="val">${todo.length}</div></div>
        <div class="kpi" data-go="my"><div class="lbl"><i class="tone red"></i>${L('Overdue', 'Atrasados')}</div><div class="val">${mine.filter(a => statusOf(a) === 'overdue').length}</div></div>
        <div class="kpi" data-go="mycerts"><div class="lbl"><i class="tone green"></i>${L('Completed', 'Concluídos')}</div><div class="val">${mine.filter(a => a.status === 'completed').length}</div></div>
      </div>
      <div class="page-head" style="margin-top:4px"><h1 style="font-size:20px">${L('Your training', 'Os seus treinamentos')}</h1><button class="btn ghost sm" data-go="my">${L('See all', 'Ver todos')}</button></div>
      ${todo.length ? todo.sort(byUrgency).slice(0, 4).map(trainCard).join('') : `<div class="card empty"><div class="big">🎉</div>${L('Nothing to do. Great job!', 'Nada para fazer. Bom trabalho!')}</div>`}`;
  },
};
const byUrgency = (x, y) => {
  const rank = a => ({ overdue: 0, failed: 1, in_progress: 2, not_started: 3 }[statusOf(a)] ?? 4);
  return rank(x) - rank(y) || new Date(x.due_at || '2999-01-01') - new Date(y.due_at || '2999-01-01');
};
actions.photoPicked = el => { if (el.files?.[0]) actions.uploadMyPhoto({}, el.nextElementSibling); };

/* ---------------- my training ---------------- */
routes.my = {
  title: () => L('My training', 'Meus treinamentos'),
  render() {
    const tab = S.f.myTab || 'todo', mine = myAssignments();
    const todo = mine.filter(a => !['completed', 'expired'].includes(statusOf(a))).sort(byUrgency);
    const done = mine.filter(a => ['completed', 'expired'].includes(statusOf(a)));
    const list = tab === 'todo' ? todo : done;
    return `<div class="page-head"><div><h1>${L('My training', 'Meus treinamentos')}</h1><p>${L('Everything assigned to you.', 'Tudo o que foi atribuído a você.')}</p></div></div>
      <div class="tabs"><button class="${tab === 'todo' ? 'on' : ''}" data-act="myTab" data-t="todo">${L('To do', 'A fazer')} (${todo.length})</button><button class="${tab === 'done' ? 'on' : ''}" data-act="myTab" data-t="done">${L('Completed', 'Concluídos')} (${done.length})</button></div>
      ${list.length ? list.map(trainCard).join('') : `<div class="card empty"><div class="big">${tab === 'todo' ? '🎉' : '📘'}</div>${tab === 'todo' ? L('You’re up to date.', 'Você está em dia.') : L('No completed training yet.', 'Ainda não há treinamentos concluídos.')}</div>`}`;
  },
};
actions.myTab = d => { S.f.myTab = d.t; actions.rerender(); };

/* ---------------- course player ---------------- */
let P = null; // { a, lessons, i, view: 'lesson'|'result'|'sign'|'done', result }
const progKey = id => 'an_training_progress_' + id;
const saveProg = () => { try { localStorage.setItem(progKey(P.a.id), P.i); } catch {} };

routes.learn = {
  title: () => L('Training', 'Treinamento'), nav: 'my',
  render(id) {
    if (!P || P.a.id !== id) return '<div class="loading"><div><div class="spinner"></div></div></div>';
    return playerHtml();
  },
  async after(id) {
    if (P && P.a.id === id) { fillMedia(); return; }
    const a = S.a.find(x => x.id === id);
    if (!a || a.user_id !== S.p.id) return go('my');
    const s = statusOf(a);
    if (s === 'completed' || s === 'expired') return go('my');
    if (s === 'failed' && attemptsOf(a.id).length >= maxAttempts(a)) { toast(L('No attempts left — please speak to your trainer.', 'Sem tentativas restantes — fale com o seu instrutor.'), true); return go('my'); }
    const { data, error } = await sb.from('lessons').select('*,questions(*,answer_options(*))').eq('course_version_id', a.course_version_id).order('position');
    if (error) { toast(error.message, true); return go('my'); }
    if (!data?.length) { toast(L('This training has no content yet.', 'Este treinamento ainda não tem conteúdo.'), true); return go('my'); }
    let saved = 0; try { saved = Number(localStorage.getItem(progKey(id)) || 0); } catch {}
    P = { a, lessons: data, i: Math.max(0, Math.min(saved, data.length - 1)), view: 'lesson' };
    if (a.status === 'not_started') { await sb.from('assignments').update({ status: 'in_progress' }).eq('id', id); a.status = 'in_progress'; }
    actions.rerender();
  },
};
const TYPE = () => ({ reading: L('Reading', 'Leitura'), video: L('Video', 'Vídeo'), image: L('Image', 'Imagem'), quiz: L('Quiz', 'Questionário'), acknowledgement: L('Completion', 'Conclusão') });

function playerHtml() {
  const { a, lessons, i } = P, x = lessons[i];
  const head = `<button class="back" data-go="my">← ${L('Exit training', 'Sair do treinamento')}</button>
    <div class="player-head"><div><div class="muted small">${L('Training', 'Treinamento')}</div><h1 style="margin:2px 0;font-size:24px">${E(courseTitle(a))}</h1></div><span class="badge">${i + 1} / ${lessons.length}</span></div>
    <div class="steps">${lessons.map((_, k) => `<i class="${k < i || P.view === 'sign' || P.view === 'done' ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>`;
  if (P.view === 'result') return `<div class="player">${head}${resultHtml()}</div>`;
  if (P.view === 'sign') return `<div class="player">${head}${signHtml()}</div>`;
  if (P.view === 'done') return `<div class="player">${head}<div class="card result"><div class="icon">🎓</div><h2>${L('Training complete!', 'Treinamento concluído!')}</h2><p class="muted">${L('Your signature was recorded and your certificate is ready.', 'A sua assinatura foi registrada e o certificado está pronto.')}</p>
      <div class="actions" style="justify-content:center;margin-top:16px"><button class="btn" data-act="certPdf" data-id="${P.completionId}">🎓 ${L('Download certificate', 'Baixar certificado')}</button><button class="btn ghost" data-act="playerClose">${L('Back to my training', 'Voltar aos treinamentos')}</button></div></div></div>`;
  const isQuiz = x.lesson_type === 'quiz', isAck = x.lesson_type === 'acknowledgement';
  const qs = (x.questions || []).slice().sort((p, q) => (p.position || 0) - (q.position || 0));
  let body = '';
  if (pick(x, 'content')) body += `<div class="lesson-body">${E(pick(x, 'content'))}</div>`;
  if (x.media_url) body += `<div class="media" data-media="${E(x.media_url)}"><div class="muted small">${L('Loading media…', 'Carregando mídia…')}</div></div>`;
  if (isQuiz) body += qs.length ? qs.map((q, n) => `<div class="q"><h3>${n + 1}. ${E(pick(q, 'prompt'))}</h3>${(q.answer_options || []).slice().sort((p, r) => p.position - r.position)
    .map(o => `<label class="opt"><input type="radio" name="q_${q.id}" value="${o.id}"> <span>${E(optText(o))}</span></label>`).join('')}</div>`).join('')
    : `<p class="muted">${L('This quiz has no questions yet.', 'Este questionário ainda não tem perguntas.')}</p>`;
  if (isAck) body += `<div class="notice info" style="margin-top:14px"><div class="ic">✍</div><div class="grow">${L('Last step: confirm you completed this training and sign with your name.', 'Último passo: confirme que concluiu o treinamento e assine com o seu nome.')}</div></div>`;
  const next = isQuiz ? `<button class="btn lg" data-act="submitQuiz">${L('Submit answers', 'Enviar respostas')} →</button>`
    : isAck ? `<button class="btn lg" data-act="toSign">${L('Complete & sign', 'Concluir e assinar')} →</button>`
    : i < lessons.length - 1 ? `<button class="btn lg" data-act="playerStep" data-d="1">${L('Next', 'Próximo')} →</button>`
    : `<button class="btn lg" data-act="toSign">${L('Finish', 'Terminar')} →</button>`;
  return `<div class="player">${head}
    <div class="card"><span class="badge blue">${E(TYPE()[x.lesson_type] || x.lesson_type)}</span><h2 style="font-size:21px;margin:10px 0 12px">${E(pick(x, 'title'))}</h2>${body}<div id="quizMsg"></div></div>
    <div class="player-nav"><button class="btn ghost lg" data-act="playerStep" data-d="-1" ${i === 0 ? 'disabled' : ''}>← ${L('Back', 'Voltar')}</button>${next}</div></div>`;
}
const optText = o => pick(o, 'option_text');

async function fillMedia() {
  for (const box of document.querySelectorAll('[data-media]')) {
    const raw = box.dataset.media, url = await mediaUrl(raw), low = raw.toLowerCase().split('?')[0];
    if (!url) { box.innerHTML = `<div class="msg err">${L('This file could not be loaded.', 'Não foi possível carregar este arquivo.')}</div>`; continue; }
    const u = E(url);
    if (/\.(png|jpe?g|webp|gif)$/.test(low)) box.innerHTML = `<img src="${u}" alt="">`;
    else if (/\.(mp4|webm|mov|m4v)$/.test(low)) box.innerHTML = `<video controls playsinline preload="metadata" src="${u}"></video>`;
    else if (/youtube\.com|youtu\.be/.test(low)) { const id = (raw.match(/(?:v=|youtu\.be\/|embed\/)([\w-]{6,})/) || [])[1]; box.innerHTML = id ? `<iframe src="https://www.youtube-nocookie.com/embed/${E(id)}" style="height:56vw;max-height:440px" allowfullscreen></iframe>` : `<a class="btn ghost" target="_blank" href="${u}">${L('Open video', 'Abrir vídeo')}</a>`; }
    else if (/\.pdf$/.test(low)) box.innerHTML = `<iframe src="${u}"></iframe><a class="btn ghost sm" style="margin-top:8px" target="_blank" href="${u}">${L('Open PDF in new tab', 'Abrir PDF em outra aba')}</a>`;
    else box.innerHTML = `<a class="btn ghost" target="_blank" rel="noopener" href="${u}">${L('Open material', 'Abrir material')} ↗</a>`;
  }
}

actions.playerStep = d => {
  const n = P.i + Number(d.d); if (n < 0 || n >= P.lessons.length) return;
  P.i = n; P.view = 'lesson'; saveProg(); actions.rerender(); scrollTo(0, 0);
};
actions.playerClose = () => { P = null; go('my'); };
actions.submitQuiz = async (d, btn) => {
  const x = P.lessons[P.i], qs = (x.questions || []).map(q => q.id);
  const msg = t => { document.getElementById('quizMsg').innerHTML = `<div class="msg err">${E(t)}</div>`; };
  if (!qs.length) return msg(L('This quiz has no questions yet. Please tell your trainer.', 'Este questionário ainda não tem perguntas. Avise o seu instrutor.'));
  const ans = {};
  for (const q of qs) { const el = document.querySelector(`input[name="q_${q}"]:checked`); if (el) ans[q] = el.value; }
  if (Object.keys(ans).length !== qs.length) return msg(L(`Please answer all ${qs.length} questions.`, `Responda às ${qs.length} perguntas.`));
  await busy(btn, async () => {
    const { error } = await sb.rpc('submit_quiz', { p_assignment_id: P.a.id, p_answers: ans });
    if (error) return msg(error.message);
    await actions.reload();
    const fresh = S.a.find(a => a.id === P.a.id) || P.a, c = S.co.find(c => c.assignment_id === P.a.id && c.user_id === S.p.id);
    const last = attemptsOf(P.a.id).sort((p, q) => q.attempt_number - p.attempt_number)[0];
    P.a = fresh; P.result = { passed: !!c, score: c?.score ?? last?.score ?? 0, tries: attemptsOf(P.a.id).length, max: maxAttempts(fresh), completionId: c?.id };
    P.view = 'result'; actions.rerender(); scrollTo(0, 0);
  });
};
function resultHtml() {
  const r = P.result, pass = P.a.course_versions?.passing_score;
  if (r.passed) return `<div class="card result"><div class="icon">✅</div><div class="score" style="color:var(--green)">${r.score}%</div><h2>${L('You passed!', 'Aprovado!')}</h2>
    <p class="muted">${L('One last step: sign to confirm you completed the training.', 'Falta só um passo: assine para confirmar que concluiu o treinamento.')}</p>
    <button class="btn lg" data-act="toSign" style="margin-top:10px">${L('Continue to signature', 'Continuar para a assinatura')} →</button></div>`;
  const left = r.max - r.tries;
  return `<div class="card result"><div class="icon">✖</div><div class="score" style="color:var(--red)">${r.score}%</div><h2>${L('Not passed this time', 'Desta vez não foi aprovado')}</h2>
    <p class="muted">${pass ? L(`You need ${pass}% to pass.`, `É preciso ${pass}% para ser aprovado.`) + ' ' : ''}${left > 0 ? L(`You have ${left} attempt(s) left.`, `Restam ${left} tentativa(s).`) : L('No attempts left — please speak to your trainer.', 'Sem tentativas restantes — fale com o seu instrutor.')}</p>
    <div class="actions" style="justify-content:center;margin-top:12px">${left > 0 ? `<button class="btn" data-act="retry">${L('Review and try again', 'Rever e tentar de novo')}</button>` : ''}<button class="btn ghost" data-act="playerClose">${L('Back to my training', 'Voltar aos treinamentos')}</button></div></div>`;
}
actions.retry = () => { P.i = 0; P.view = 'lesson'; saveProg(); actions.rerender(); scrollTo(0, 0); };
actions.toSign = () => {
  const c = S.co.find(c => c.assignment_id === P.a.id && c.user_id === S.p.id);
  if (!c) { document.getElementById('quizMsg') && (document.getElementById('quizMsg').innerHTML = `<div class="msg err">${L('Please pass the quiz before signing.', 'Seja aprovado no questionário antes de assinar.')}</div>`); return toast(L('Please pass the quiz before signing.', 'Seja aprovado no questionário antes de assinar.'), true); }
  if (ackOf(c)) { P.completionId = c.id; P.view = 'done'; return actions.rerender(); }
  P.completionId = c.id; P.view = 'sign'; actions.rerender(); scrollTo(0, 0);
};
const signText = () => L('I confirm that I completed this training, understood the content, and did it myself using my own account.', 'Confirmo que concluí este treinamento, compreendi o conteúdo e o fiz pessoalmente, com a minha própria conta.');
function signHtml() {
  return `<div class="card"><span class="badge green">${L('Final step', 'Último passo')}</span><h2 style="font-size:21px;margin:10px 0">${L('Confirm & sign', 'Confirmar e assinar')}</h2>
    <p>${signText()}</p>
    <div class="field"><label class="lbl">${L('Type your full name to sign', 'Digite o seu nome completo para assinar')}</label><input id="sigName" autocomplete="name" placeholder="${E(S.me?.full_name || '')}"><span class="help">${L('It must match the name on your profile', 'Precisa ser igual ao nome do seu perfil')}: <b>${E(S.me?.full_name || '')}</b></span></div>
    <div id="sigMsg"></div><button class="btn lg block" data-act="sign">${L('Sign and complete', 'Assinar e concluir')}</button></div>`;
}
const norm = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
actions.sign = async (d, btn) => {
  const typed = document.getElementById('sigName').value;
  if (!typed || norm(typed) !== norm(S.me?.full_name)) { document.getElementById('sigMsg').innerHTML = `<div class="msg err">${L('Type your full name exactly as shown above.', 'Digite o seu nome completo exatamente como aparece acima.')}</div>`; return; }
  await busy(btn, async () => {
    const { error } = await sb.rpc('acknowledge_training_completion', { p_completion_id: P.completionId });
    if (error) { document.getElementById('sigMsg').innerHTML = `<div class="msg err">${E(error.message)}</div>`; return; }
    try { localStorage.removeItem(progKey(P.a.id)); } catch {}
    await actions.reload(); P.view = 'done'; actions.rerender();
  });
};
/* signature for an older completion that was never signed */
actions.signCompletion = d => {
  const c = S.co.find(x => x.id === d.id); if (!c) return;
  const m = openModal({
    title: L('Confirm & sign', 'Confirmar e assinar'),
    body: `<p style="margin-top:0"><b>${E(pick(c.course_versions?.courses, 'title'))}</b></p><p>${signText()}</p>
      <div class="field"><label class="lbl">${L('Type your full name', 'Digite o seu nome completo')}</label><input id="sig2"><span class="help">${E(S.me?.full_name || '')}</span></div>`,
    foot: `<button class="btn ghost" data-close>${L('Cancel', 'Cancelar')}</button><button class="btn" id="sig2go">${L('Sign', 'Assinar')}</button>`,
  });
  m.querySelector('#sig2go').onclick = ev => busy(ev.currentTarget, async () => {
    if (norm(m.querySelector('#sig2').value) !== norm(S.me?.full_name)) return modalMsg(m, L('Type your full name exactly as shown.', 'Digite o nome completo exatamente como aparece.'));
    const { error } = await sb.rpc('acknowledge_training_completion', { p_completion_id: c.id });
    if (error) return modalMsg(m, error.message);
    closeModal(); toast(L('Signature recorded.', 'Assinatura registrada.')); await actions.refresh();
  });
};
actions.reload = async () => { const { loadAll } = await import('./core.js'); await loadAll(); };

/* ---------------- my certificates ---------------- */
routes.mycerts = {
  title: () => L('Certificates', 'Certificados'),
  render() {
    const list = myCompletions();
    return `<div class="page-head"><div><h1>${L('My certificates', 'Os meus certificados')}</h1><p>${L('Download a certificate whenever you need it.', 'Baixe um certificado sempre que precisar.')}</p></div>
      ${list.length > 1 ? `<button class="btn ghost" data-act="certPdfMany" data-ids="${list.map(c => c.id).join(',')}">⬇ ${L('Download all', 'Baixar todos')}</button>` : ''}</div>
      ${list.length ? list.map(c => {
        const ack = ackOf(c), expired = c.valid_until && new Date(c.valid_until) < new Date();
        return `<div class="train-card"><div class="top"><h3>${E(pick(c.course_versions?.courses, 'title'))}</h3>${expired ? `<span class="badge red">${L('Expired', 'Vencido')}</span>` : `<span class="badge green">${L('Valid', 'Válido')}</span>`}</div>
          <div class="meta"><span>${L('Completed', 'Concluído')}: <b>${fmt(c.completed_at)}</b></span><span>${L('Score', 'Nota')}: <b>${c.score ?? '—'}%</b></span><span>${L('Valid until', 'Válido até')}: ${fmt(c.valid_until)}</span>${c.certificate_ref ? `<span>Ref: ${E(c.certificate_ref)}</span>` : ''}</div>
          <div class="actions">${ack ? `<span class="badge green">✍ ${L('Signed', 'Assinado')} ${fmt(ack.acknowledged_at)}</span>` : `<button class="btn" data-act="signCompletion" data-id="${c.id}">✍ ${L('Sign to confirm', 'Assinar para confirmar')}</button>`}
          <button class="btn ghost" data-act="certPdf" data-id="${c.id}">⬇ PDF</button></div></div>`;
      }).join('') : `<div class="card empty"><div class="big">🎓</div>${L('Your certificates will appear here when you complete training.', 'Os seus certificados vão aparecer aqui quando concluir treinamentos.')}</div>`}`;
  },
};
actions.certPdf = d => certificatesPDF([d.id]);
actions.certPdfMany = d => certificatesPDF(d.ids.split(',').filter(Boolean));

/* ---------------- notifications (everyone) ---------------- */
const KIND = () => ({ permission_granted: ['🔑', L('Permission granted', 'Permissão concedida')], training_assigned: ['📘', L('New training', 'Novo treinamento')], deadline_extended: ['📅', L('Deadline extended', 'Prazo prorrogado')] });
function ptBody(n) {
  if (lang !== 'pt') return n.body || '';
  return String(n.body || '').replace('You have been granted access to: ', 'Você recebeu acesso a: ').replace('You have been assigned', 'Você recebeu o treinamento')
    .replace(': your deadline was changed from ', ': o seu prazo foi alterado de ').replace(' to ', ' para ');
}
routes.notifications = {
  title: () => L('Notifications', 'Notificações'),
  render() {
    const unread = S.n.filter(n => !n.read_at).length;
    return `<div class="page-head"><div><h1>${L('Notifications', 'Notificações')}</h1><p>${unread ? `${unread} ${L('unread', 'não lida(s)')}` : L('You’re all caught up.', 'Tudo lido.')}</p></div>
      ${unread ? `<button class="btn ghost" data-act="markRead">${L('Mark all as read', 'Marcar todas como lidas')}</button>` : ''}</div>
      <div class="card" style="padding:6px 20px">${S.n.length ? S.n.map(n => {
        const [ic, label] = KIND()[n.kind] || ['🔔', n.kind || ''];
        return `<div class="list-item"><div class="avatar" style="background:${n.read_at ? '#eef1f6' : 'var(--blue-50)'};color:var(--navy)">${ic}</div><div class="grow"><div class="small muted">${E(label)} · ${fmtTime(n.created_at)}</div><b>${E(L(n.title, label))}</b><div class="small">${E(ptBody(n))}</div></div>${n.read_at ? '' : '<span class="badge blue">' + L('New', 'Nova') + '</span>'}</div>`;
      }).join('') : `<div class="empty"><div class="big">🔔</div>${L('No notifications yet.', 'Ainda não há notificações.')}</div>`}</div>`;
  },
};
actions.markRead = async (d, btn) => busy(btn, async () => {
  const ids = S.n.filter(n => !n.read_at).map(n => n.id);
  const { error } = await sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
  if (error) throw error; await actions.refresh();
});
