'use strict';
var $ = function (id) { return document.getElementById(id); };
function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
async function library() { var r = await chrome.storage.local.get('answers'); return r.answers || []; }
async function tab() { var t = await chrome.tabs.query({ active: true, currentWindow: true }); return t[0]; }
$('lib').addEventListener('click', function (e) { e.preventDefault(); chrome.runtime.openOptionsPage(); });
$('scan').addEventListener('click', async function () {
  var lib = await library(), t = await tab();
  if (!lib.length) { $('status').textContent = 'Your library is empty. Add your approved answers first, then check the page again.'; return; }
  try {
    await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, files: ['match.js', 'content.js'] });
    var runs = await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, func: function (l) { return window.__aiJawab.scan(l); }, args: [lib] });
    show(runs, t.id);
  } catch (err) {
    $('status').textContent = 'This page can’t be checked (browser pages and the Chrome Web Store are off-limits to extensions).';
  }
});
$('clear').addEventListener('click', async function () {
  var t = await tab(); await chrome.scripting.executeScript({ target: { tabId: t.id, allFrames: true }, func: function () { if (window.__aiJawab) window.__aiJawab.clear(); } });
  $('results').textContent = ''; $('clear').hidden = true; $('status').textContent = 'Suggestions hidden.';
});
function show(runs, tabId) {
  var box = $('results'); box.textContent = '';
  var all = [];
  runs.forEach(function (r) { (r.result || []).forEach(function (q) { all.push({ frame: r.frameId, q: q }); }); });
  var matched = all.filter(function (x) { return x.q.matches.length; });
  $('status').textContent = all.length ? (matched.length + ' of ' + all.length + ' questions on this page have an approved answer. Check each one before inserting.') : 'No form questions found on this page.';
  $('clear').hidden = !matched.length;
  matched.forEach(function (x) {
    var m = x.q.matches[0], d = el('div', 'q');
    d.appendChild(el('p', 'ask', x.q.question));
    d.appendChild(el('p', 'ans' + (m.overdue ? ' old' : ''), m.answer));
    var meta = el('p', 'muted', Math.round(m.score * 100) + '% match with “' + m.question + '”');
    if (m.overdue) { meta.appendChild(document.createTextNode(' ')); meta.appendChild(el('span', 'due', 'Due for review')); }
    d.appendChild(meta);
    var b = el('button', 'btn go', 'Insert'); b.type = 'button';
    b.addEventListener('click', async function () {
      var r = await chrome.scripting.executeScript({ target: { tabId: tabId, frameIds: [x.frame] }, func: function (i, v) { return window.__aiJawab.insert(i, v); }, args: [x.q.index, m.answer] });
      b.textContent = r[0] && r[0].result ? 'Inserted' : 'Choose it yourself'; b.disabled = true;
    });
    d.appendChild(b); box.appendChild(d);
  });
}
