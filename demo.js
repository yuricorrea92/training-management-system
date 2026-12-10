// AN Training Hub — demo mode (open the site with ?demo). Fake data only, nothing is saved.
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2));
const day = 864e5, now = Date.now(), iso = ms => new Date(ms).toISOString();

function seed() {
  const D = {};
  const dept = ['Production', 'Warehouse', 'Quality', 'Office'].map(name => ({ id: uid(), name, active: true }));
  const roles = [['Machine Operator', 0], ['Line Leader', 0], ['Picker Packer', 1], ['Forklift Driver', 1], ['QA Technician', 2], ['HR Advisor', 3], ['Account Manager', 3]]
    .map(([name, d]) => ({ id: uid(), name, department_id: dept[d].id }));
  const shifts = ['Days', 'Nights', 'Weekends'].map(name => ({ id: uid(), name }));
  D.departments = dept; D.job_roles = roles; D.shifts = shifts;

  const people = [
    ['Admin User', 'admin@demo.com', 'admin', 3, 5, 0, 'ADMIN-01'],
    ['Aisha Khan', 'employee@demo.com', 'employee', 0, 0, 0],
    ['James Carter', 'james@demo.com', 'employee', 0, 0, 1], ['Priya Patel', 'priya@demo.com', 'employee', 0, 1, 0],
    ['Tom Walsh', 'tom@demo.com', 'employee', 1, 3, 0], ['Marek Nowak', 'marek@demo.com', 'employee', 1, 2, 1],
    ['Chloe Evans', 'chloe@demo.com', 'trainer', 2, 4, 0], ['Liam O\'Neill', 'liam@demo.com', 'employee', 0, 0, 2],
    ['Emma Roberts', 'emma@demo.com', 'manager', 3, 5, 0], ['Daniel Hughes', 'daniel@demo.com', 'employee', 1, 2, 0],
    ['Sofia Rossi', 'sofia@demo.com', 'employee', 2, 4, 1], ['Ryan Kelly', 'ryan@demo.com', 'employee', 0, 0, 1],
    ['Olivia Brown', 'olivia@demo.com', 'employee', 3, 6, 0], ['Kacper Zielinski', 'kacper@demo.com', 'employee', 1, 3, 1],
  ];
  D.profiles = []; D.employee_directory = [];
  people.forEach(([full_name, email, app_role, d, r, s, eid], i) => {
    const auth = uid();
    D.profiles.push({ id: auth, full_name, email, app_role, active: true });
    D.employee_directory.push({ id: uid(), auth_user_id: auth, employee_id: eid || 'EMP-' + String(101 + i).padStart(4, '0'), full_name, email, app_role, active: true,
      department_id: dept[d].id, job_role_id: roles[r].id, shift_id: shifts[s].id, photo_url: null, photo_change_authorized: false, profile_completed: true, onboarding_completed_at: iso(now - 90 * day) });
  });
  D.employee_directory.push({ id: uid(), auth_user_id: null, employee_id: 'EMP-0200', full_name: 'Pending registration', email: 'new.starter@demo.com', app_role: 'employee', active: true, profile_completed: false, invited_at: iso(now - 2 * day) });

  const courseDefs = [
    [['Manual Handling', 'Movimentação manual de cargas'], ['Lift, carry and move loads safely to avoid injury.', 'Levante, carregue e mova cargas com segurança para evitar lesões.'], ['Health & Safety', 'Saúde e Segurança'], 20, 'published', []],
    [['Food Safety Level 2', 'Segurança Alimentar Nível 2'], ['Hygiene, contamination and temperature control for food handlers.', 'Higiene, contaminação e controle de temperatura para quem manipula alimentos.'], ['Food Safety', 'Segurança Alimentar'], 45, 'published', [0, 2]],
    [['Fire Safety Awareness', 'Prevenção de incêndios'], ['What to do if the alarm sounds, and how to prevent fires.', 'O que fazer quando o alarme toca e como evitar incêndios.'], ['Health & Safety', 'Saúde e Segurança'], 15, 'published', []],
    [['Allergen Awareness', 'Conscientização sobre alergênicos'], ['The 14 major allergens and how we keep products safe.', 'Os 14 principais alergênicos e como mantemos os produtos seguros.'], ['Food Safety', 'Segurança Alimentar'], 25, 'published', [0, 2]],
    [['COSHH Basics', 'Noções de COSHH (produtos químicos)'], ['Working safely with cleaning chemicals and hazardous substances.', 'Trabalhar com segurança com produtos de limpeza e substâncias perigosas.'], ['Health & Safety', 'Saúde e Segurança'], 20, 'published', [0, 1]],
    [['Forklift Refresher', 'Reciclagem de empilhadeira'], ['Pre-use checks and safe driving in the warehouse.', 'Verificações antes do uso e condução segura no armazém.'], ['Warehouse', 'Armazém'], 30, 'draft', [1]],
  ];
  D.courses = []; D.course_versions = []; D.course_department_targets = []; D.lessons = []; D.questions = []; D.answer_options = [];
  courseDefs.forEach(([[title, title_pt], [description, description_pt], [category, category_pt], mins, status, depts]) => {
    const c = { id: uid(), title, title_pt, description, description_pt, category, category_pt, estimated_minutes: mins, status, current_version: 1, slug: title.toLowerCase().replace(/\W+/g, '-') };
    const v = { id: uid(), course_id: c.id, version: 1, passing_score: 80, validity_days: 365, max_attempts: 3, sequential_required: true, published_at: status === 'published' ? iso(now - 200 * day) : null };
    D.courses.push(c); D.course_versions.push(v);
    depts.forEach(d => D.course_department_targets.push({ course_id: c.id, department_id: dept[d].id }));
    const L = (lesson_type, [t, t_pt], [content, content_pt], media_url = null) => { const l = { id: uid(), course_version_id: v.id, title: t, title_pt: t_pt, lesson_type, content, content_pt, media_url, required: true, position: D.lessons.filter(x => x.course_version_id === v.id).length + 1 }; D.lessons.push(l); return l; };
    const mh = title === 'Manual Handling';
    L('reading', ['Why it matters', 'Por que é importante'], mh
      ? ['Most injuries at work come from lifting and carrying. Back injuries can take months to heal.\n\nBefore you lift anything, stop and think: Do I need to lift it? Can I use a trolley or a pallet truck? Is the load too heavy for one person?',
         'A maioria das lesões no trabalho vem de levantar e carregar peso. Uma lesão nas costas pode levar meses para sarar.\n\nAntes de levantar qualquer coisa, pare e pense: preciso mesmo levantar? Posso usar um carrinho ou uma paleteira? A carga é pesada demais para uma pessoa só?']
      : [`This short course explains the key points of ${title.toLowerCase()}. Read each step carefully — there is a quiz at the end.`,
         `Este curso curto explica os pontos principais de ${title_pt.toLowerCase()}. Leia cada passo com atenção — há um questionário no final.`]);
    if (mh) L('image', ['The safe lifting technique', 'A técnica segura de levantamento'],
      ['1. Plan the lift and clear the route.\n2. Stand close to the load, feet apart.\n3. Bend your knees, keep your back straight.\n4. Get a firm grip, keep the load close to your waist.\n5. Lift smoothly with your legs. Do not twist.',
       '1. Planeje o levantamento e libere o caminho.\n2. Fique perto da carga, com os pés afastados.\n3. Dobre os joelhos e mantenha as costas retas.\n4. Segure firme e mantenha a carga junto à cintura.\n5. Levante devagar, com a força das pernas. Não gire o corpo.'], 'storage://training-media/demo/lifting.png');
    const quiz = L('quiz', ['Quiz', 'Questionário'], ['Answer every question. You need 80% to pass.', 'Responda a todas as perguntas. É preciso 80% para ser aprovado.']);
    const qs = mh ? [
      [['What should you do before lifting a load?', 'O que você deve fazer antes de levantar uma carga?'], [['Lift it quickly', 'Levantar rápido'], ['Plan the lift and check the route', 'Planejar o levantamento e verificar o caminho'], ['Ask someone to watch', 'Pedir para alguém olhar']], 1],
      [['Where should you keep the load while carrying it?', 'Onde você deve manter a carga enquanto a carrega?'], [['Close to your waist', 'Junto à cintura'], ['At arm’s length', 'Com os braços esticados'], ['Above your head', 'Acima da cabeça']], 0],
      [['Which part of your body should do the work?', 'Que parte do corpo deve fazer a força?'], [['Your back', 'As costas'], ['Your arms only', 'Só os braços'], ['Your legs', 'As pernas']], 2],
    ] : [
      [['Who is responsible for safety at work?', 'Quem é responsável pela segurança no trabalho?'], [['Only managers', 'Só os gestores'], ['Everyone', 'Todos'], ['Only the safety team', 'Só a equipe de segurança']], 1],
      [['If you are unsure about a task, you should…', 'Se tiver dúvida sobre uma tarefa, você deve…'], [['Guess', 'Adivinhar'], ['Stop and ask your supervisor', 'Parar e perguntar ao supervisor'], ['Ask a visitor', 'Perguntar a um visitante']], 1],
    ];
    qs.forEach(([[prompt, prompt_pt], ans, right], qi) => {
      const q = { id: uid(), lesson_id: quiz.id, prompt, prompt_pt, explanation: null, position: qi + 1 }; D.questions.push(q);
      ans.forEach(([option_text, option_text_pt], oi) => D.answer_options.push({ id: uid(), question_id: q.id, option_text, option_text_pt, position: oi + 1, is_correct: oi === right }));
    });
    L('acknowledgement', ['Confirm completion', 'Confirmar conclusão'], ['Confirm that you completed this training.', 'Confirme que você concluiu este treinamento.']);
  });

  // assignments with a realistic mix of statuses
  D.assignments = []; D.completions = []; D.attempts = []; D.training_acknowledgements = []; D.assignment_due_extensions = [];
  const emps = D.employee_directory.filter(e => e.auth_user_id && e.app_role !== 'admin');
  const vOf = i => D.course_versions[i];
  const plan = [
    // [employeeIndex, courseIndex, kind, dueOffsetDays, completedDaysAgo, score]
    [0, 0, 'not_started', 12], [0, 1, 'in_progress', 5], [0, 2, 'done', -100, 120, 100], [0, 3, 'overdue', -6], [0, 4, 'done_unsigned', -20, 3, 90],
    [1, 0, 'done', -50, 60, 100], [1, 1, 'done', -30, 340, 85], [1, 2, 'overdue', -15], [1, 3, 'in_progress', 9],
    [2, 0, 'done', -10, 15, 100], [2, 1, 'failed', 4], [2, 3, 'done', -40, 400, 90],
    [3, 0, 'done', -80, 90, 100], [3, 2, 'done', -12, 20, 100], [3, 4, 'not_started', 20],
    [4, 0, 'overdue', -3], [4, 2, 'done', -70, 80, 100], [4, 4, 'done', -60, 70, 95],
    [5, 1, 'done', -90, 100, 90], [5, 3, 'done', -88, 99, 100], [5, 4, 'done', -60, 62, 85],
    [6, 0, 'done', -8, 9, 100], [6, 1, 'in_progress', 14], [6, 2, 'not_started', 25],
    [7, 2, 'done', -30, 33, 100], [7, 0, 'done', -30, 33, 100],
    [8, 0, 'done', -5, 7, 100], [8, 1, 'done', -100, 350, 90], [8, 3, 'overdue', -2], [8, 4, 'not_started', 30],
    [9, 1, 'done', -20, 25, 95], [9, 3, 'done', -20, 24, 100], [9, 0, 'in_progress', 3],
    [10, 0, 'not_started', 18], [10, 2, 'done', -40, 50, 100],
    [11, 0, 'done', -15, 18, 100], [11, 4, 'overdue', -9], [11, 2, 'done', -15, 17, 100],
  ];
  plan.forEach(([ei, ci, kind, due, ago, score], k) => {
    const e = emps[ei]; if (!e) return; const v = vOf(ci);
    const a = { id: uid(), course_version_id: v.id, user_id: e.auth_user_id, assigned_by: D.profiles[0].id, assigned_at: iso(now - (60 + k) * day), due_at: iso(now + due * day), required: true,
      status: kind.startsWith('done') ? 'completed' : kind === 'overdue' ? 'not_started' : kind };
    D.assignments.push(a);
    if (kind === 'failed') D.attempts.push({ id: uid(), assignment_id: a.id, attempt_number: 1, score: 50, passed: false });
    if (kind.startsWith('done')) {
      D.attempts.push({ id: uid(), assignment_id: a.id, attempt_number: 1, score, passed: true });
      const c = { id: uid(), assignment_id: a.id, user_id: e.auth_user_id, course_version_id: v.id, completed_at: iso(now - ago * day), score, valid_until: iso(now - ago * day + 365 * day), certificate_ref: 'AN-' + (24000 + k) };
      D.completions.push(c);
      if (kind === 'done') D.training_acknowledgements.push({ id: uid(), completion_id: c.id, employee_name: e.full_name, employee_id: e.employee_id, course_title: D.courses[ci].title, course_version: 1, acknowledged_at: c.completed_at, record_ref: 'ACK-' + (51000 + k) });
    }
  });
  const ext = D.assignments.find(a => a.status === 'in_progress');
  D.assignment_due_extensions.push({ id: uid(), assignment_id: ext.id, old_due_at: iso(now - 2 * day), new_due_at: ext.due_at, changed_at: iso(now - 3 * day) });

  const me = emps[0].auth_user_id;
  D.notifications = [
    { id: uid(), user_id: me, kind: 'training_assigned', title: 'New training assigned', body: 'You have been assigned Manual Handling.', created_at: iso(now - day), read_at: null },
    { id: uid(), user_id: me, kind: 'deadline_extended', title: 'Training deadline extended', body: 'Food Safety Level 2: your deadline was changed from ' + new Date(now - 2 * day).toLocaleDateString('en-GB') + ' to ' + new Date(now + 5 * day).toLocaleDateString('en-GB'), created_at: iso(now - 3 * day), read_at: null },
  ];
  D.audit_logs = [
    ['assign_training', { course: 'Manual Handling', employee: 'Aisha Khan' }, 1], ['create_course', { title: 'Forklift Refresher' }, 2], ['update_due_date', { employee: 'Aisha Khan' }, 3],
    ['create_employee', { employee: 'Kacper Zielinski' }, 5], ['update_permissions', { employee: 'Chloe Evans' }, 8],
  ].map(([action, details, d]) => ({ id: uid(), actor_id: D.profiles[0].id, action, entity_type: 'employee', entity_id: null, details, created_at: iso(now - d * day) }));
  D.user_permissions = [['view_reports'], ['assign_training'], ['manage_courses'], ['view_history']].map(([k]) => ({ user_id: D.employee_directory.find(e => e.app_role === 'trainer').auth_user_id, permission_key: k, allowed: true }));
  D.user_department_access = []; D.user_course_access = [];
  return D;
}

const LIFT_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300"><rect width="640" height="300" fill="#eef4ff"/><g font-family="Arial" font-size="15" fill="#0b1f3a" text-anchor="middle">
<g transform="translate(110,40)"><circle cx="0" cy="20" r="16" fill="#0b1f3a"/><path d="M0 36 L0 110 M0 60 L-28 92 M0 60 L28 92 M0 110 L-22 175 M0 110 L22 175" stroke="#0b1f3a" stroke-width="9" stroke-linecap="round"/><rect x="-36" y="150" width="72" height="44" rx="5" fill="#2563eb"/><text y="232">1. Plan</text></g>
<g transform="translate(320,40)"><circle cx="0" cy="60" r="16" fill="#0b1f3a"/><path d="M0 76 L0 130 M0 95 L-26 150 M0 95 L26 150 M0 130 L-30 160 L-24 196 M0 130 L30 160 L24 196" stroke="#0b1f3a" stroke-width="9" stroke-linecap="round" fill="none"/><rect x="-34" y="150" width="68" height="44" rx="5" fill="#2563eb"/><text y="232">2. Bend knees</text></g>
<g transform="translate(530,40)"><circle cx="0" cy="20" r="16" fill="#0b1f3a"/><path d="M0 36 L0 110 M0 60 L-26 98 M0 60 L26 98 M0 110 L-18 190 M0 110 L18 190" stroke="#0b1f3a" stroke-width="9" stroke-linecap="round"/><rect x="-34" y="88" width="68" height="44" rx="5" fill="#2563eb"/><text y="232">3. Keep it close</text></g></g>
<path d="M200 140 h40 M410 140 h40" stroke="#12805c" stroke-width="6" marker-end="url(#a)"/><defs><marker id="a" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6z" fill="#12805c"/></marker></defs></svg>`);

export function createDemoClient() {
  const D = seed();
  const SKEY = 'an_demo_user';
  let user = null; try { const id = sessionStorage.getItem(SKEY); user = id ? { id } : null; } catch {}

  const relations = {
    courses: r => ({ ...r, course_versions: D.course_versions.filter(v => v.course_id === r.id).map(v => ({ ...v })) }),
    assignments: r => ({ ...r, course_versions: verWithCourse(r.course_version_id) }),
    completions: r => ({ ...r, course_versions: verWithCourse(r.course_version_id) }),
    employee_directory: r => ({ ...r, departments: pickName(D.departments, r.department_id), job_roles: pickName(D.job_roles, r.job_role_id), shifts: pickName(D.shifts, r.shift_id) }),
    lessons: r => ({ ...r, questions: D.questions.filter(q => q.lesson_id === r.id).map(q => ({ ...q, answer_options: D.answer_options.filter(o => o.question_id === q.id).map(({ is_correct, ...o }) => o) })) }),
  };
  const verWithCourse = id => { const v = D.course_versions.find(x => x.id === id); return v ? { ...v, courses: { ...D.courses.find(c => c.id === v.course_id) } } : null; };
  const pickName = (list, id) => { const x = list.find(y => y.id === id); return x ? { name: x.name } : null; };
  const scoped = table => {
    if (table === 'answer_keys') return D.answer_options.map(o => ({ option_id: o.id, is_correct: o.is_correct }));
    const me = D.profiles.find(p => p.id === user?.id), staff = me && me.app_role !== 'employee';
    let rows = D[table] || [];
    if (!staff && ['assignments', 'completions', 'notifications', 'training_acknowledgements'].includes(table)) rows = rows.filter(r => (r.user_id || D.completions.find(c => c.id === r.completion_id)?.user_id) === user?.id);
    if (table === 'notifications') rows = rows.filter(r => r.user_id === user?.id);
    return rows;
  };

  function query(table) {
    const st = { op: 'select', filters: [], order: null, limit: null, single: false, payload: null, returning: false };
    const q = {
      select() { if (st.op !== 'select') st.returning = true; return q; },
      eq(c, v) { st.filters.push(r => r[c] === v); return q; },
      in(c, v) { st.filters.push(r => v.includes(r[c])); return q; },
      order(c, o = {}) { st.order = [c, o.ascending !== false]; return q; },
      limit(n) { st.limit = n; return q; },
      single() { st.single = true; return q; },
      insert(p) { st.op = 'insert'; st.payload = p; return q; },
      update(p) { st.op = 'update'; st.payload = p; return q; },
      upsert(p) { st.op = 'insert'; st.payload = p; return q; },
      delete() { st.op = 'delete'; return q; },
      then(res, rej) { return Promise.resolve(run()).then(res, rej); },
    };
    function run() {
      D[table] = D[table] || [];
      const match = r => st.filters.every(f => f(r));
      if (st.op === 'insert') {
        const rows = (Array.isArray(st.payload) ? st.payload : [st.payload]).map(p => ({ id: uid(), created_at: iso(Date.now()), assigned_at: iso(Date.now()), ...p }));
        if (table === 'employee_directory' && rows.some(r => D.employee_directory.some(e => e.employee_id === r.employee_id))) return { data: null, error: { message: 'Employee ID already exists' } };
        D[table].push(...rows);
        if (table === 'courses') rows.forEach(r => { r.current_version = 1; });
        return { data: st.single ? rows[0] : rows, error: null };
      }
      if (st.op === 'update') { D[table].filter(match).forEach(r => Object.assign(r, st.payload)); return { data: null, error: null }; }
      if (st.op === 'delete') { D[table] = D[table].filter(r => !match(r)); return { data: null, error: null }; }
      let rows = scoped(table).filter(match).map(r => (relations[table] ? relations[table](r) : { ...r }));
      if (st.order) { const [c, asc] = st.order; rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)); }
      if (st.limit) rows = rows.slice(0, st.limit);
      if (st.single) return rows[0] ? { data: rows[0], error: null } : { data: null, error: { message: 'Not found' } };
      return { data: rows, error: null };
    }
    return q;
  }

  const meEmp = () => D.employee_directory.find(e => e.auth_user_id === user?.id);
  const rpcs = {
    admin_log: a => { D.audit_logs.unshift({ id: uid(), actor_id: user?.id, action: a.p_action, entity_type: a.p_entity_type, entity_id: a.p_entity_id, details: a.p_details, created_at: iso(Date.now()) }); },
    submit_quiz: ({ p_assignment_id, p_answers }) => {
      const a = D.assignments.find(x => x.id === p_assignment_id), v = D.course_versions.find(x => x.id === a.course_version_id);
      const qids = Object.keys(p_answers), right = qids.filter(q => D.answer_options.find(o => o.id === p_answers[q])?.is_correct).length;
      const score = Math.round(right / qids.length * 100), passed = score >= v.passing_score, n = D.attempts.filter(x => x.assignment_id === a.id).length + 1;
      D.attempts.push({ id: uid(), assignment_id: a.id, attempt_number: n, score, passed });
      if (passed) { a.status = 'completed'; D.completions.push({ id: uid(), assignment_id: a.id, user_id: a.user_id, course_version_id: v.id, completed_at: iso(Date.now()), score, valid_until: iso(Date.now() + v.validity_days * day), certificate_ref: 'AN-' + Math.floor(30000 + Math.random() * 9999) }); }
      else a.status = 'failed';
      return { score, passed };
    },
    acknowledge_training_completion: ({ p_completion_id }) => {
      const c = D.completions.find(x => x.id === p_completion_id), e = D.employee_directory.find(x => x.auth_user_id === c.user_id), v = D.course_versions.find(x => x.id === c.course_version_id);
      D.training_acknowledgements.push({ id: uid(), completion_id: c.id, employee_name: e.full_name, employee_id: e.employee_id, course_title: D.courses.find(x => x.id === v.course_id).title, course_version: v.version, acknowledged_at: iso(Date.now()), record_ref: 'ACK-' + Math.floor(60000 + Math.random() * 9999) });
    },
    complete_my_employee_profile: a => Object.assign(meEmp(), { full_name: a.p_full_name, department_id: a.p_department_id, job_role_id: a.p_job_role_id, shift_id: a.p_shift_id, profile_completed: true }),
    update_assignment_due_with_extension: ({ p_assignment_id, p_new_due_at }) => {
      const a = D.assignments.find(x => x.id === p_assignment_id);
      D.assignment_due_extensions.push({ id: uid(), assignment_id: a.id, old_due_at: a.due_at, new_due_at: p_new_due_at, changed_at: iso(Date.now()) });
      a.due_at = p_new_due_at; if (a.status === 'failed') a.status = 'in_progress';
    },
    cancel_employee_invite: ({ p_employee_id }) => { D.employee_directory.find(e => e.id === p_employee_id).invite_cancelled_at = iso(Date.now()); },
    admin_save_quiz_question: function ({ p_lesson_id, p_question_id, p_prompt, p_explanation, p_options }) {
      let q = D.questions.find(x => x.id === p_question_id);
      if (!q) { q = { id: uid(), lesson_id: p_lesson_id, position: D.questions.filter(x => x.lesson_id === p_lesson_id).length + 1 }; D.questions.push(q); }
      Object.assign(q, { prompt: p_prompt, prompt_pt: arguments[0].p_prompt_pt ?? null, explanation: p_explanation });
      D.answer_options = D.answer_options.filter(o => o.question_id !== q.id);
      p_options.forEach((o, i) => D.answer_options.push({ id: uid(), question_id: q.id, option_text: o.text, option_text_pt: o.text_pt || null, is_correct: o.correct, position: i + 1 }));
    },
    admin_delete_question: ({ p_question_id }) => { D.questions = D.questions.filter(q => q.id !== p_question_id); },
  };
  const listeners = [];
  return {
    from: query,
    rpc: async (name, args) => { const f = rpcs[name]; if (!f) return { data: null, error: { message: 'Not available in demo: ' + name } }; return { data: f(args) ?? null, error: null }; },
    functions: { invoke: async (name, { body }) => {
      if (name === 'invite-employee') D.employee_directory.push({ id: uid(), auth_user_id: null, employee_id: 'EMP-' + Date.now().toString().slice(-4), full_name: 'Pending registration', email: body.email, app_role: 'employee', active: true, profile_completed: false, invited_at: iso(Date.now()) });
      if (name === 'admin-create-login') { const e = D.employee_directory.find(x => x.id === body.employee_id); const id = uid(); D.profiles.push({ id, full_name: e.full_name, email: e.email, app_role: e.app_role, active: true }); e.auth_user_id = id; }
      if (name === 'admin-set-employee-active') { const e = D.employee_directory.find(x => x.id === body.employee_id); e.active = body.active; }
      return { data: { ok: true }, error: null };
    } },
    storage: { from: () => ({
      upload: async () => ({ data: {}, error: null }),
      createSignedUrl: async path => ({ data: { signedUrl: path.includes('lifting') ? LIFT_SVG : 'data:text/plain,demo' }, error: null }),
    }) },
    auth: {
      async signInWithPassword({ email }) {
        const p = D.profiles.find(x => x.email === String(email).toLowerCase());
        if (!p) return { error: { message: 'Invalid login credentials' } };
        user = { id: p.id, email: p.email }; try { sessionStorage.setItem(SKEY, p.id); } catch {} return { data: { user }, error: null };
      },
      async signUp() { return { data: {}, error: { message: 'Sign-up is not available in the demo.' } }; },
      async getUser() { return { data: { user } }; },
      async getSession() { return { data: { session: user ? { user } : null } }; },
      async signOut() { user = null; try { sessionStorage.removeItem(SKEY); } catch {} return {}; },
      async resetPasswordForEmail() { return { error: null }; },
      async updateUser() { return { error: null }; },
      onAuthStateChange(fn) { listeners.push(fn); return { data: { subscription: { unsubscribe() {} } } }; },
    },
  };
}
