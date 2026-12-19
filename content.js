/* AI Jawab page helper. Injected only when you click "Check this page". Finds questions in forms, offers your approved answers next to
   each, and fills a field only when you press "Insert". Nothing leaves the page. */
(function () {
  'use strict';
  if (window.__aiJawab) return;
  var found = [];
  function text(el) { return el ? (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  /* Only http(s) evidence URLs become links. A stored or imported library
     could otherwise plant a javascript: link; anything else is shown as
     plain text, never as an href. */
  function safeUrl(u) {
    if (typeof u !== 'string') return null;
    try { var x = new URL(u.trim()); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : null; } catch (e) { return null; }
  }
  function questionFor(field) {
    var t = '';
    if (field.id) { var l = document.querySelector('label[for="' + CSS.escape(field.id) + '"]'); if (l) t = text(l); }
    if (!t && field.getAttribute('aria-labelledby')) t = field.getAttribute('aria-labelledby').split(/\s+/).map(function (id) { return text(document.getElementById(id)); }).join(' ');
    if (!t && field.getAttribute('aria-label')) t = field.getAttribute('aria-label');
    if (!t) { var p = field.closest('label'); if (p) t = text(p); }
    if (!t) { var fs = field.closest('fieldset'); if (fs && fs.querySelector('legend')) t = text(fs.querySelector('legend')); }
    if (!t) { var row = field.closest('tr'); if (row) { var c = row.querySelector('th, td'); if (c && !c.contains(field)) t = text(c); } }
    if (!t) { var prev = field.previousElementSibling; while (prev && !t) { t = text(prev); prev = prev.previousElementSibling; } }
    if (!t && field.placeholder) t = field.placeholder;
    return t.slice(0, 400);
  }
  function fields() {
    return Array.from(document.querySelectorAll('textarea, input[type="text"], input:not([type]), [contenteditable="true"], select'))
      .filter(function (f) { var r = f.getBoundingClientRect(); return (r.width > 0 || r.height > 0) && !f.disabled && !f.readOnly && !f.closest('[data-ai-jawab]'); });
  }
  function setValue(field, value) {
    if (field.isContentEditable) { field.textContent = value; }
    else if (field.tagName === 'SELECT') {
      var opt = Array.from(field.options).find(function (o) { return o.text.trim().toLowerCase() === value.trim().toLowerCase().split(/[.,;]/)[0]; });
      if (!opt) return false; field.value = opt.value;
    } else {
      var proto = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(field, value);     // so forms built with frameworks notice the change
    }
    field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  var CSS_TEXT = ':host{all:initial}.chip{font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#13234f;background:#e6f3f0;border:1px solid #0f7b6c;border-radius:999px;padding:4px 9px;margin:4px 0;cursor:pointer}' +
    '.chip:focus-visible,.btn:focus-visible{outline:3px solid #13234f;outline-offset:2px}.chip.old{background:#fff4dc;border-color:#b26a00}' +
    '.pop{font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#13234f;background:#fff;border:1px solid #c9d3dc;border-radius:12px;padding:12px 14px;margin-top:6px;max-width:34rem;box-shadow:0 8px 24px rgba(19,35,79,.12)}' +
    '.pop p{margin:0 0 8px}.meta{color:#52617a;font-size:12px}.warn{color:#8a5200;font-size:12px;font-weight:600}.row{display:flex;gap:8px;margin-top:10px}' +
    '.btn{font:600 13px system-ui,sans-serif;border-radius:8px;padding:6px 12px;cursor:pointer;border:1px solid #13234f;background:#fff;color:#13234f}.btn.go{background:#13234f;color:#fff}a{color:#0f5f54}';
  function chipFor(item) {
    var host = document.createElement('div'); host.setAttribute('data-ai-jawab', ''); host.style.display = 'block';
    var root = host.attachShadow({ mode: 'open' }), best = item.matches[0], old = AIJawabMatch.overdue(best.entry);
    root.innerHTML = '<style>' + CSS_TEXT + '</style>';
    var chip = document.createElement('button'); chip.type = 'button'; chip.className = 'chip' + (old ? ' old' : '');
    chip.textContent = (old ? 'Approved answer, due for review' : 'Approved answer available') + ' (' + Math.round(best.score * 100) + '% match)';
    chip.setAttribute('aria-expanded', 'false'); root.appendChild(chip);
    var pop = null;
    chip.addEventListener('click', function () {
      if (pop) { pop.remove(); pop = null; chip.setAttribute('aria-expanded', 'false'); return; }
      pop = document.createElement('div'); pop.className = 'pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Suggested answer');
      var e = best.entry;
      pop.innerHTML = '<p class="meta"></p><p class="ans"></p>' + (old ? '<p class="warn"></p>' : '') + '<p class="ev meta"></p><div class="row"><button class="btn go" type="button">Insert this answer</button><button class="btn" type="button">Not this one</button></div>';
      pop.querySelector('.meta').textContent = 'Matches your saved question: “' + e.question + '”';
      pop.querySelector('.ans').textContent = e.answer;
      if (old) pop.querySelector('.warn').textContent = 'Review date passed (' + e.reviewBy + '): check it is still true before inserting.';
      var ev = pop.querySelector('.ev');
      if ((e.evidence || []).length) { ev.textContent = 'Evidence: '; e.evidence.forEach(function (x, i) { if (i) ev.appendChild(document.createTextNode(', ')); var u = safeUrl(x && x.url); if (u) { var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = x.label || u; ev.appendChild(a); } else { var s = document.createElement('span'); s.textContent = (x && x.label) || 'link removed (not an http/https address)'; ev.appendChild(s); } }); }
      else ev.textContent = 'No evidence linked.';
      var btns = pop.querySelectorAll('.btn');
      btns[0].addEventListener('click', function () { if (setValue(item.field, e.answer)) { chip.textContent = 'Inserted. Check it before you submit.'; } else { chip.textContent = 'This field can’t take that answer: choose an option yourself.'; } pop.remove(); pop = null; });
      btns[1].addEventListener('click', function () { host.remove(); });
      root.appendChild(pop); chip.setAttribute('aria-expanded', 'true'); btns[0].focus();
    });
    item.field.insertAdjacentElement('afterend', host);
  }
  function clear() { document.querySelectorAll('[data-ai-jawab]').forEach(function (h) { h.remove(); }); found = []; }
  function scan(library) {
    clear();
    fields().forEach(function (f, i) {
      var q = questionFor(f); if (!q) return;
      var m = AIJawabMatch.suggest(q, library);
      var item = { index: found.length, field: f, question: q, matches: m };
      found.push(item);
      if (m.length) chipFor(item);
    });
    return found.map(function (x) { return { index: x.index, question: x.question, matches: x.matches.map(function (m) { return { id: m.entry.id, question: m.entry.question, answer: m.entry.answer, score: m.score, overdue: AIJawabMatch.overdue(m.entry) }; }) }; });
  }
  function insert(index, value) { var x = found[index]; if (!x) return false; var ok = setValue(x.field, value); if (ok) x.field.scrollIntoView({ block: 'center', behavior: 'smooth' }); return ok; }
  window.__aiJawab = { scan: scan, insert: insert, clear: clear };
})();
