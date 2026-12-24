/* AI Jawab matcher: plain keyword matching, no AI and no network. A question on a page is compared with each approved answer's
   question and variants; the best match is suggested, never inserted on its own. */
(function (root) {
  'use strict';
  var STOP = new Set('a an and are as at be by can do does for from has have how if in is it its of on or our please provide the their there this to us we was were what when where whether which who will with you your yes no describe explain list any all'.split(' '));
  // Words that mean the same thing in security questionnaires. Each group is reduced to its first word.
  var SAME = [['mfa', '2fa', 'multifactor', 'multi-factor', 'two-factor', 'twofactor', 'otp'], ['encrypt', 'encryption', 'encrypted', 'cipher'],
    ['backup', 'backups', 'back-up'], ['incident', 'breach', 'breaches', 'incidents'], ['vendor', 'supplier', 'subprocessor', 'sub-processor', 'third-party', 'thirdparty'],
    ['gdpr', 'dpa', 'uk-gdpr'], ['ai', 'ml', 'model', 'models'], ['policy', 'policies'], ['train', 'training', 'awareness'],
    ['access', 'permissions', 'privileges', 'rbac'], ['retain', 'retention', 'retained', 'keep', 'kept'], ['delete', 'deletion', 'erase', 'erasure', 'destroy', 'destruction'],
    ['pentest', 'penetration', 'pen-test'],
    ['iso27001', 'iso-27001', '27001'], ['soc2', 'soc-2'], ['iso42001', 'iso-42001', '42001'], ['bias', 'fairness', 'discrimination'], ['logs', 'logging', 'audit-trail'], ['customer', 'client', 'clients', 'customers', 'user', 'users'], ['data', 'information', 'records', 'personal'],
    ['rest', 'stored', 'storage', 'store'], ['transit', 'sent', 'transmitted', 'transfer', 'transmission'], ['staff', 'employees', 'employee', 'personnel', 'workforce'],
    ['login', 'logins', 'sign-in', 'signin', 'authentication', 'authenticate']];
  var CANON = {};
  function stem(w) { return (w.length < 4 ? w : w.replace(/(ing|ed|es|s)$/, '')).replace(/e$/, ''); }      // use, used and using all become "us"
  SAME.forEach(function (g) { g.forEach(function (w) { CANON[w] = g[0]; }); });
  SAME.forEach(function (g) { g.forEach(function (w) { var s = stem(w); if (!CANON[s]) CANON[s] = g[0]; }); });
  // The same thing written as separate words or with a slash, joined before the text is split into words.
  var PHRASES = [[/\biso(\s?\/\s?iec)?[\s-]?(27001|42001)\b/g, 'iso$2'], [/\bsoc[\s-]?2\b/g, 'soc2'], [/\b(multi|two|2)[\s-]factor( authentication)?\b/g, 'mfa'],
    [/\bmfa authentication\b/g, 'mfa'], [/\bthird[\s-]part(y|ies)\b/g, 'vendor'], [/\bsub[\s-]processors?\b/g, 'vendor'], [/\bpen(etration)?[\s-]test(s|ing)?\b/g, 'pentest'],
    [/\bmachine[\s-]learning\b/g, 'ai'], [/\bartificial intelligence\b/g, 'ai'], [/\bback[\s-]ups?\b/g, 'backup'], [/\bsign[\s-]ins?\b/g, 'login'], [/\baudit[\s-]trails?\b/g, 'logs'], [/\bcarr(y|ied) out\b/g, ' ']];
  // Words that turn a question round. A yes or no answer to one version is the wrong answer to the other.
  var NOT = new Set('not never without except unless cannot cant dont doesnt isnt arent wont didnt havent hasnt prohibit prohibited forbid forbidden'.split(' '));
  var OPPOSITE = [['retain', 'delete'], ['allow', 'block']];
  /* Each meaningful word in a text: its shared form, and the word as written (so differences can be shown to you). */
  function words(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, '');
    PHRASES.forEach(function (p) { t = t.replace(p[0], p[1]); });
    t = t.replace(/[^\p{L}\p{N}\- ]+/gu, ' ').split(/\s+/).map(function (w) { return w.replace(/^-+|-+$/g, ''); }).filter(Boolean);
    var out = new Map();
    t.forEach(function (w) { if (STOP.has(w)) return; var c = NOT.has(w) ? 'not' : CANON[w] || CANON[stem(w)] || stem(w); if ((c.length > 1 || /\d/.test(c)) && !out.has(c)) out.set(c, w); });
    return out;
  }
  function tokens(text) { return new Set(words(text).keys()); }
  function score(qTokens, entry) {
    var best = 0, wording = entry.question;
    [entry.question].concat(entry.variants || []).forEach(function (v) {
      var e = tokens(v); if (!e.size || !qTokens.size) return;
      var shared = 0; e.forEach(function (w) { if (qTokens.has(w)) shared++; });
      var s = (2 * shared) / (e.size + qTokens.size);          // how much the two questions share, from 0 to 1
      if (s > best) { best = s; wording = v; }
    });
    (entry.keywords || []).forEach(function (k) { if (tokens(k).size && Array.from(tokens(k)).every(function (w) { return qTokens.has(w); })) best = Math.min(1, best + 0.15); });
    return { score: best, wording: wording };
  }
  /* What the page asks that your saved question does not, and the other way round. A high match can still hide the one word that matters. */
  function compare(question, wording) {
    var p = words(question), s = words(wording), extra = [], missing = [], caution = '';
    p.forEach(function (w, c) { if (!s.has(c)) extra.push(w); });
    s.forEach(function (w, c) { if (!p.has(c)) missing.push(w); });
    if (p.has('not') !== s.has('not')) caution = 'One of these questions is worded as a negative and the other is not, so a yes or no may need to change.';
    OPPOSITE.forEach(function (o) { [o, [o[1], o[0]]].forEach(function (x) {
      if (p.has(x[0]) && !s.has(x[0]) && s.has(x[1]) && !p.has(x[1])) caution = 'This page asks about “' + p.get(x[0]) + '”, but your saved question is about “' + s.get(x[1]) + '”. The answer may be the opposite.';
    }); });
    return { extra: extra, missing: missing, caution: caution };
  }
  function suggest(question, library, min) {
    var q = tokens(question), ranked = [];
    (library || []).forEach(function (e) { var r = score(q, e); if (r.score >= (min || 0.35)) ranked.push(Object.assign({ entry: e, score: r.score, wording: r.wording }, compare(question, r.wording))); });
    return ranked.sort(function (a, b) { return (b.score - a.score) || (a.extra.length - b.extra.length); }).slice(0, 3);
  }
  function overdue(entry, today) {
    return !!(entry.reviewBy && entry.reviewBy < (today || new Date().toISOString().slice(0, 10)));
  }
  /* The differences in one plain sentence, or nothing if the two questions use the same words. */
  function differences(m) {
    var parts = [];
    if (m.extra.length) parts.push('Only on this page: ' + m.extra.join(', ') + '.');
    if (m.missing.length) parts.push('Only in your saved question: ' + m.missing.join(', ') + '.');
    return parts.join(' ');
  }
  root.AIJawabMatch = { tokens: tokens, suggest: suggest, overdue: overdue, differences: differences };
})(typeof window !== 'undefined' ? window : globalThis);
