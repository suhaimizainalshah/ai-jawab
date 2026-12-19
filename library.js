'use strict';
/* Evidence links are rendered as clickable links, so only http(s) URLs are
   ever kept. Anything else (javascript:, data:, file:, protocol-relative or
   malformed) is dropped, on import as well as on manual entry. */
function safeEvidenceUrl(u) {
  if (typeof u !== 'string') return null;
  try { var x = new URL(u.trim()); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : null; } catch (e) { return null; }
}
function cleanEvidence(list) {
  if (!Array.isArray(list)) return [];
  return list.map(function (e) {
    if (!e || typeof e !== 'object') return null;
    var url = safeEvidenceUrl(e.url);
    return url ? { label: typeof e.label === 'string' ? e.label : '', url: url } : null;
  }).filter(Boolean);
}
var $ = function (id) { return document.getElementById(id); }, answers = [], current = null;
async function load() { answers = (await chrome.storage.local.get('answers')).answers || []; list(); }
async function save() { await chrome.storage.local.set({ answers: answers }); }
function say(t) { $('msg').textContent = t; }
function list() {
  var box = $('list'), q = $('find').value.trim().toLowerCase(); box.textContent = '';
  var shown = answers.filter(function (a) { return !q || (a.question + ' ' + a.answer + ' ' + (a.variants || []).join(' ')).toLowerCase().indexOf(q) > -1; });
  if (!answers.length) { var e = document.createElement('p'); e.className = 'empty'; e.textContent = 'No answers yet. Add your first one, or import a library.'; box.appendChild(e); return; }
  shown.forEach(function (a) {
    var d = document.createElement('div'); d.className = 'item'; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-current', String(current === a.id));
    var h = document.createElement('h3'); h.textContent = a.question; d.appendChild(h);
    var p = document.createElement('p'); p.textContent = (AIJawabMatch.overdue(a) ? 'Due for review · ' : '') + (a.answer || '').slice(0, 110);
    d.appendChild(p);
    var open = function () { edit(a.id); }; d.addEventListener('click', open); d.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } });
    box.appendChild(d);
  });
}
function edit(id) {
  var a = answers.find(function (x) { return x.id === id; }) || {}; current = a.id || null;
  $('form-title').textContent = current ? 'Edit answer' : 'Add an answer'; $('del').hidden = !current;
  $('question').value = a.question || ''; $('variants').value = (a.variants || []).join('\n'); $('answer').value = a.answer || '';
  $('evidence').value = (a.evidence || []).map(function (e) { return (e.label ? e.label + ' ' : '') + e.url; }).join('\n');
  $('owner').value = a.owner || ''; $('reviewBy').value = a.reviewBy || ''; list(); $('question').focus();
}
$('new').addEventListener('click', function () { edit(null); });
$('find').addEventListener('input', list);
$('form').addEventListener('submit', async function (e) {
  e.preventDefault();
  if (!$('question').value.trim() || !$('answer').value.trim()) { say('Add the question and your approved answer, then save.'); return; }
  var evidence = cleanEvidence($('evidence').value.split('\n').map(function (l) { var m = l.trim().match(/^(.*?)\s*(https?:\/\/\S+)$/); return m ? { label: m[1], url: m[2] } : null; }));
  var a = { id: current || ('a' + Date.now().toString(36)), question: $('question').value.trim(), variants: $('variants').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
    answer: $('answer').value.trim(), evidence: evidence, owner: $('owner').value.trim(), reviewBy: $('reviewBy').value, updated: new Date().toISOString().slice(0, 10) };
  var i = answers.findIndex(function (x) { return x.id === a.id; }); if (i > -1) answers[i] = a; else answers.unshift(a);
  await save(); current = a.id; list(); say('Answer saved.');
});
$('del').addEventListener('click', async function () {
  if (!current || !confirm('Delete this answer? This can’t be undone.')) return;
  answers = answers.filter(function (x) { return x.id !== current; }); await save(); edit(null); say('Answer deleted.');
});
$('export').addEventListener('click', function () {
  var blob = new Blob([JSON.stringify({ app: 'AI Jawab', version: 1, exported: new Date().toISOString(), answers: answers }, null, 2)], { type: 'application/json' });
  var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ai-jawab-library.json'; a.click(); URL.revokeObjectURL(a.href); say('Library exported.');
});
$('import').addEventListener('change', async function () {
  var f = this.files[0]; if (!f) return;
  try {
    var data = JSON.parse(await f.text()), list2 = Array.isArray(data) ? data : data.answers;
    if (!Array.isArray(list2)) throw new Error('no answers');
    var ok = list2.filter(function (a) { return a && typeof a.question === 'string' && typeof a.answer === 'string'; }).map(function (a) { var b = Object.assign({ id: 'a' + Math.random().toString(36).slice(2, 9) }, a); b.evidence = cleanEvidence(a.evidence); return b; });
    answers = ok.concat(answers.filter(function (x) { return !ok.some(function (o) { return o.id === x.id; }); })); await save(); list();
    say('Imported ' + ok.length + ' answers.');
  } catch (err) { say('That file isn’t an AI Jawab library. Export one from this page to see the format.'); }
  this.value = '';
});
load();
