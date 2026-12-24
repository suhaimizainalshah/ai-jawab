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
  /* Labels such as "Response" name the box, not the question, so the search goes on. */
  var GENERIC = /^(your |supplier |vendor )?(answer|response|repl(y|ies)|comments?|notes?|details?|explanation|enter (your )?(answer|response|text)( here)?|type here|select|choose|please select)[\s:*.…]*$/i;
  function useful(t) { t = (t || '').replace(/\s+/g, ' ').trim(); return t && !GENERIC.test(t) && /\p{L}{2}/u.test(t) ? t : ''; }
  function byIds(el, attr) { return (el.getAttribute(attr) || '').split(/\s+/).filter(Boolean).map(function (id) { return text(document.getElementById(id)); }).join(' '); }
  function rowQuestion(field) {
    var row = field.closest('tr'); if (!row) return '';
    /* The longest cell of writing in the row: the first is often only a number, such as 1.1 */
    return Array.from(row.querySelectorAll('th, td')).filter(function (c) { return !c.contains(field) && !c.querySelector('input, textarea, select'); }).map(function (c) { return useful(text(c)); })
      .sort(function (a, b) { return b.length - a.length; })[0] || '';
  }
  function above(field) {
    /* Text just before the field, or just before the boxes that hold it, up to three levels. Stops at text that belongs to another field. */
    for (var el = field, up = 0; el && el !== document.body && up < 4; el = el.parentElement, up++) {
      for (var prev = el.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.hasAttribute('data-ai-jawab') || /^(SCRIPT|STYLE)$/.test(prev.tagName)) continue;
        if (prev.matches('input, textarea, select') || prev.querySelector('input, textarea, select')) return '';
        var t = useful(text(prev)); if (t) return t;
      }
    }
    return '';
  }
  function questionFor(field) {
    var l = field.id && document.querySelector('label[for="' + CSS.escape(field.id) + '"]'), p = field.closest('label'), fs = field.closest('fieldset'), lg = fs && fs.querySelector('legend');
    return (useful(l && text(l)) || useful(byIds(field, 'aria-labelledby')) || useful(field.getAttribute('aria-label')) || useful(p && text(p)) || useful(lg && text(lg)) ||
      rowQuestion(field) || above(field) || useful(field.placeholder)).slice(0, 400);
  }
  /* Yes or no questions are often sets of round buttons. The question belongs to the set, and each button is one possible answer. */
  function optionText(o) { return ((o.labels && o.labels[0] && text(o.labels[0])) || o.getAttribute('aria-label') || byIds(o, 'aria-labelledby') || text(o) || o.value || (o.nextSibling && o.nextSibling.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function choiceSets() {
    var sets = [], seen = [];
    document.querySelectorAll('input[type="radio"], [role="radio"]').forEach(function (o) {
      if (o.disabled || o.getAttribute('aria-disabled') === 'true' || seen.indexOf(o) > -1) return;
      var group = o.closest('[role="radiogroup"], fieldset'), all;
      if (o.name) all = Array.from(document.querySelectorAll('input[type="radio"]')).filter(function (x) { return x.name === o.name && x.form === o.form; });
      else if (group) all = Array.from(group.querySelectorAll('[role="radio"]'));
      else return;
      all.forEach(function (x) { seen.push(x); });
      var box = o; while (box.parentElement && !all.every(function (x) { return box.contains(x); })) box = box.parentElement;     // the smallest box that holds every button
      if (!all.length || !box.getBoundingClientRect().height) return;
      var lg = group && group.querySelector('legend');
      var q = useful(lg && text(lg)) || useful(group && byIds(group, 'aria-labelledby')) || useful(group && group.getAttribute('aria-label')) || rowQuestion(all[0]) || above(all[0]);
      if (q) sets.push({ field: box, options: all, question: q.slice(0, 400) });
    });
    return sets;
  }
  function fields() {
    return Array.from(document.querySelectorAll('textarea, input[type="text"], input:not([type]), [contenteditable="true"], select'))
      .filter(function (f) { var r = f.getBoundingClientRect(); return (r.width > 0 || r.height > 0) && !f.disabled && !f.readOnly && !f.closest('[data-ai-jawab]'); });
  }
  function current(item) { var f = item.field; return item.options || f.tagName === 'SELECT' ? '' : (f.isContentEditable ? text(f) : f.value || '').trim(); }
  /* Puts an answer in. Returns '' if it worked, or the reason it did not. */
  function setValue(item, value) {
    var field = item.field, first = value.trim().toLowerCase().split(/[.,;:\n]/)[0].trim();
    if (!field.isConnected) return 'The page has changed. Check the page again.';
    if (item.options) {
      var pick = item.options.filter(function (o) { return optionText(o).toLowerCase() === first; });
      if (pick.length !== 1) return 'No option matches that answer: choose one yourself.';
      pick[0].click(); return '';
    }
    if (field.isContentEditable) { field.textContent = value; }
    else if (field.tagName === 'SELECT') {
      var opt = Array.from(field.options).find(function (o) { return o.text.trim().toLowerCase() === first; });
      if (!opt) return 'No option matches that answer: choose one yourself.';
      field.value = opt.value;
    } else {
      if (field.maxLength > 0 && value.length > field.maxLength) return 'Too long: this field takes ' + field.maxLength + ' characters and the answer has ' + value.length + '.';
      var proto = field.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value').set.call(field, value);     // so forms built with frameworks notice the change
    }
    field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true }));
    return '';
  }
  var CSS_TEXT = ':host{all:initial}.chip{font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#13234f;background:#e6f3f0;border:1px solid #0f7b6c;border-radius:999px;padding:4px 9px;margin:4px 0;cursor:pointer}' +
    '.chip:focus-visible,.btn:focus-visible{outline:3px solid #13234f;outline-offset:2px}.chip.old{background:#fff4dc;border-color:#b26a00}' +
    '.pop{font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#13234f;background:#fff;border:1px solid #c9d3dc;border-radius:12px;padding:12px 14px;margin-top:6px;max-width:34rem;box-shadow:0 8px 24px rgba(19,35,79,.12)}' +
    '.pop p{margin:0 0 8px}.meta{color:#52617a;font-size:12px}.warn{color:#8a5200;font-size:12px;font-weight:600}.row{display:flex;gap:8px;margin-top:10px}' +
    '.btn{font:600 13px system-ui,sans-serif;border-radius:8px;padding:6px 12px;cursor:pointer;border:1px solid #13234f;background:#fff;color:#13234f}.btn.go{background:#13234f;color:#fff}a{color:#0f5f54}';
  function chipFor(item) {
    var host = document.createElement('div'); host.setAttribute('data-ai-jawab', ''); host.style.display = 'block';
    /* Closed, and real clicks only: the page cannot read your answers here or press the buttons for you. */
    var root = host.attachShadow({ mode: 'closed' }), at = 0, pop = null;
    root.innerHTML = '<style>' + CSS_TEXT + '</style>';
    var chip = document.createElement('button'); chip.type = 'button'; root.appendChild(chip);
    function label() {
      var m = item.matches[at], old = AIJawabMatch.overdue(m.entry), check = old || m.caution;
      chip.className = 'chip' + (check ? ' old' : '');
      chip.textContent = (m.caution ? 'Similar question, check the wording' : old ? 'Approved answer, due for review' : 'Approved answer available') + ' (' + Math.round(m.score * 100) + '% match)';
      chip.setAttribute('aria-expanded', String(!!pop));
    }
    function close() { if (pop) pop.remove(); pop = null; chip.setAttribute('aria-expanded', 'false'); }
    function open() {
      var m = item.matches[at], e = m.entry, old = AIJawabMatch.overdue(e), diff = AIJawabMatch.differences(m), more = at + 1 < item.matches.length;
      pop = document.createElement('div'); pop.className = 'pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Suggested answer');
      function line(cls, t) { var p = document.createElement('p'); p.className = cls; p.textContent = t; pop.appendChild(p); return p; }
      line('meta', 'Matches your saved question: “' + m.wording + '”' + (diff ? ' ' + diff : ''));
      line('ans', e.answer);
      if (m.caution) line('warn', m.caution);
      if (old) line('warn', 'Review date passed (' + e.reviewBy + '): check it is still true before inserting.');
      line('meta', e.owner ? 'Approved by ' + e.owner + '.' : 'No approver recorded.');
      var ev = line('ev meta', (e.evidence || []).length ? 'Evidence: ' : 'No evidence linked.');
      (e.evidence || []).forEach(function (x, i) { if (i) ev.appendChild(document.createTextNode(', ')); var u = safeUrl(x && x.url); if (u) { var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = x.label || u; ev.appendChild(a); } else { var s = document.createElement('span'); s.textContent = (x && x.label) || 'link removed (not an http/https address)'; ev.appendChild(s); } });
      var row = document.createElement('div'); row.className = 'row'; pop.appendChild(row);
      function button(cls, t, act) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = t; b.addEventListener('click', function (v) { if (v.isTrusted) act(); }); row.appendChild(b); return b; }
      var go = button('btn go', current(item) ? 'Replace the text already there' : 'Insert this answer', function () { var why = setValue(item, e.answer); close(); chip.textContent = why || 'Inserted. Check it before you submit.'; });
      button('btn', more ? 'Show the next match' : 'Not this one', function () { close(); if (more) { at++; open(); label(); } else host.remove(); });
      root.appendChild(pop); chip.setAttribute('aria-expanded', 'true'); go.focus();
    }
    chip.addEventListener('click', function (v) { if (!v.isTrusted) return; if (pop) close(); else open(); });
    label();
    var cell = item.field.closest('tr') === item.field ? item.field.lastElementChild : /^(TD|TH)$/.test(item.field.tagName) ? item.field : null;
    if (cell) cell.appendChild(host); else item.field.insertAdjacentElement('afterend', host);
  }
  function clear() { document.querySelectorAll('[data-ai-jawab]').forEach(function (h) { h.remove(); }); found = []; }
  function scan(library) {
    clear();
    var items = fields().map(function (f) { return { field: f, question: questionFor(f) }; }).filter(function (x) { return x.question; }).concat(choiceSets());
    items.sort(function (a, b) { return a.field.compareDocumentPosition(b.field) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });      // in the order of the page
    items.forEach(function (item) { item.index = found.length; item.matches = AIJawabMatch.suggest(item.question, library); found.push(item); });
    found.forEach(function (item) { if (item.matches.length) chipFor(item); });
    return found.map(function (x) { return { index: x.index, question: x.question, filled: !!current(x), matches: x.matches.map(function (m) { return { question: m.wording, answer: m.entry.answer, owner: m.entry.owner || '', score: m.score, caution: m.caution, differences: AIJawabMatch.differences(m), overdue: AIJawabMatch.overdue(m.entry) }; }) }; });
  }
  function insert(index, value) { var x = found[index]; if (!x) return 'The page has changed. Check the page again.'; var why = setValue(x, value); if (!why) x.field.scrollIntoView({ block: 'center', behavior: 'smooth' }); return why; }
  window.__aiJawab = { scan: scan, insert: insert, clear: clear };
})();
