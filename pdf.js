// AN Training Hub — PDF certificates and reports
import { S, L, fmt, pick, toast, empByUser, deptName, statusText, completionOf, courseTitle } from './core.js';

let jsPDFCls = null;
async function newDoc() {
  if (!jsPDFCls) jsPDFCls = (await import('https://cdn.jsdelivr.net/npm/jspdf@2.5.2/+esm')).jsPDF;
  return new jsPDFCls({ orientation: 'landscape', unit: 'mm', format: 'a4' });
}
// Helvetica only knows Latin-1 characters
const T = v => String(v == null || v === '' ? '—' : v).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
function save(doc, name) {
  const url = URL.createObjectURL(doc.output('blob'));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const NAVY = [11, 31, 58], BLUE = [37, 99, 235], GREY = [102, 112, 133];

export async function certificatesPDF(ids) {
  ids = [...new Set(ids)].filter(id => S.co.some(c => c.id === id));
  if (!ids.length) return toast(L('No certificates selected.', 'Nenhum certificado selecionado.'), true);
  toast(L('Preparing PDF…', 'Preparando o PDF…'));
  const doc = await newDoc(), W = 297, cx = W / 2;
  ids.forEach((id, i) => {
    if (i) doc.addPage();
    const c = S.co.find(x => x.id === id), e = empByUser(c.user_id) || (c.user_id === S.p.id ? S.me : null);
    const ack = S.ack.find(a => a.completion_id === c.id);
    const title = pick(c.course_versions?.courses, 'title') || ack?.course_title || 'Training';
    const name = e?.full_name || ack?.employee_name || '—', empId = e?.employee_id || ack?.employee_id || '—';
    const ver = c.course_versions?.version || ack?.course_version || 1;
    // frame
    doc.setFillColor(...NAVY); doc.rect(0, 0, W, 16, 'F'); doc.rect(0, 194, W, 16, 'F');
    doc.setDrawColor(...BLUE); doc.setLineWidth(0.6); doc.rect(10, 22, W - 20, 166);
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    doc.text('APPLIED NUTRITION', 14, 10.5); doc.setFont('helvetica', 'normal'); doc.text('Training & Development', W - 14, 10.5, { align: 'right' });
    doc.setTextColor(...BLUE); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text(T(L('CERTIFICATE OF COMPLETION', 'CERTIFICADO DE CONCLUSÃO')), cx, 44, { align: 'center' });
    doc.setTextColor(...GREY); doc.setFont('helvetica', 'normal'); doc.setFontSize(12);
    doc.text(T(L('This certifies that', 'Certifica-se que')), cx, 60, { align: 'center' });
    doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(30); doc.text(T(name), cx, 76, { align: 'center' });
    doc.setDrawColor(220, 226, 235); doc.line(cx - 70, 81, cx + 70, 81);
    doc.setTextColor(...GREY); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.text(T('Employee ID: ' + empId), cx, 88, { align: 'center' });
    doc.setFontSize(12); doc.text(T(L('has successfully completed', 'concluiu com sucesso')), cx, 101, { align: 'center' });
    doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
    doc.text(doc.splitTextToSize(T(title), 220), cx, 115, { align: 'center' });
    // details row
    const cols = [[L('Completed', 'Concluído'), fmt(c.completed_at)], [L('Score', 'Nota'), (c.score ?? '—') + '%'], [L('Valid until', 'Válido até'), fmt(c.valid_until)], [L('Version', 'Versão'), 'v' + ver], ['Ref', c.certificate_ref || '—']];
    cols.forEach(([k, v], n) => {
      const x = 38 + n * 55.25;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GREY); doc.text(T(k.toUpperCase()), x, 141, { align: 'center' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...NAVY); doc.text(T(v), x, 148, { align: 'center' });
    });
    doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...GREY);
    if (ack) {
      doc.setTextColor(18, 128, 92); doc.setFont('helvetica', 'bold');
      doc.text(T(L('ELECTRONICALLY SIGNED', 'ASSINADO ELETRONICAMENTE')), cx, 166, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setTextColor(...GREY);
      doc.text(T(`${ack.employee_name || name}  ·  ${fmt(ack.acknowledged_at)}  ·  Record ID ${ack.record_ref || '—'}`), cx, 172, { align: 'center' });
    } else doc.text(T(L('Electronic signature pending.', 'Assinatura eletrônica pendente.')), cx, 168, { align: 'center' });
    doc.setTextColor(255, 255, 255); doc.setFontSize(8); doc.text('AN Training Hub', cx, 203, { align: 'center' });
  });
  save(doc, ids.length === 1 ? 'Certificate.pdf' : L('Certificates.pdf', 'Certificados.pdf'));
}

/* table report — rows are assignments */
export async function reportPDF(rows, title) {
  const doc = await newDoc(); let y = 0, page = 1;
  const cols = [['ID', 14, 18], [L('Employee', 'Funcionário'), 34, 40], [L('Department', 'Departamento'), 77, 34], [L('Training', 'Treinamento'), 114, 66], ['Status', 183, 30], [L('Due', 'Prazo'), 215, 26], [L('Score', 'Nota'), 243, 14], [L('Valid until', 'Validade'), 259, 26]];
  const head = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, 297, 24, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(T(title), 14, 11);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(T('APPLIED NUTRITION · ' + L('Generated', 'Gerado em') + ' ' + new Date().toLocaleString() + ' · ' + rows.length + ' ' + L('records', 'registros')), 14, 18);
    y = 33; doc.setTextColor(...GREY); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
    cols.forEach(([t, x]) => doc.text(T(t.toUpperCase()), x, y)); y += 2.5; doc.setDrawColor(220, 226, 235); doc.line(14, y, 283, y); y += 5.5;
    doc.setFont('helvetica', 'normal'); doc.setTextColor(...NAVY);
  };
  head();
  rows.forEach((a, i) => {
    if (y > 196) { doc.setFontSize(7); doc.setTextColor(...GREY); doc.text(String(page++), 283, 205, { align: 'right' }); doc.addPage(); head(); }
    const e = empByUser(a.user_id) || {}, c = completionOf(a) || {};
    if (i % 2) { doc.setFillColor(247, 249, 252); doc.rect(12, y - 4, 273, 6.2, 'F'); }
    doc.setFontSize(7.5); doc.setTextColor(...NAVY);
    const vals = [e.employee_id, e.full_name, e.department_id ? deptName(e.department_id) : '—', courseTitle(a), statusText(a), fmt(a.due_at), c.score != null ? c.score + '%' : '—', fmt(c.valid_until)];
    vals.forEach((v, n) => { const [, x, w] = cols[n]; doc.text(doc.splitTextToSize(T(v), w)[0], x, y); });
    y += 6.2;
  });
  if (!rows.length) { doc.setFontSize(11); doc.text(T(L('No records.', 'Sem registros.')), 14, y + 4); }
  doc.setFontSize(7); doc.setTextColor(...GREY); doc.text(String(page), 283, 205, { align: 'right' });
  save(doc, T(title).replace(/[^\w-]+/g, '-').replace(/-+/g, '-') + '.pdf');
}

/* register of completions with signature references */
export async function registerPDF(completions) {
  const doc = await newDoc(); let y = 0;
  const cols = [['ID', 14], [L('Employee', 'Funcionário'), 36], [L('Training', 'Treinamento'), 90], [L('Version', 'Versão'), 168], [L('Completed', 'Concluído'), 184], [L('Score', 'Nota'), 212], [L('Signature record', 'Registro da assinatura'), 228]];
  const head = () => {
    doc.setFillColor(...NAVY); doc.rect(0, 0, 297, 24, 'F'); doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(T(L('Training completion register', 'Registro geral de treinamentos')), 14, 11);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(T('APPLIED NUTRITION · ' + new Date().toLocaleString()), 14, 18);
    y = 33; doc.setTextColor(...GREY); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); cols.forEach(([t, x]) => doc.text(T(t.toUpperCase()), x, y));
    y += 2.5; doc.setDrawColor(220, 226, 235); doc.line(14, y, 283, y); y += 5.5; doc.setFont('helvetica', 'normal');
  };
  head();
  completions.forEach(c => {
    if (y > 196) { doc.addPage(); head(); }
    const e = empByUser(c.user_id) || {}, ack = S.ack.find(a => a.completion_id === c.id);
    doc.setFontSize(7.5); doc.setTextColor(...NAVY);
    [e.employee_id, e.full_name, pick(c.course_versions?.courses, 'title'), 'v' + (c.course_versions?.version || 1), fmt(c.completed_at), (c.score ?? '—') + '%', ack ? ack.record_ref + ' · ' + fmt(ack.acknowledged_at) : L('Pending', 'Pendente')]
      .forEach((v, n) => doc.text(doc.splitTextToSize(T(v), n === 2 ? 74 : 50)[0], cols[n][1], y));
    y += 6.2;
  });
  save(doc, 'Training-Register.pdf');
}
