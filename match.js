/* AI Jawab matcher: plain keyword matching, no AI and no network. A question on a page is compared with each approved answer's
   question and variants; the best match is suggested, never inserted on its own. */
(function (root) {
  'use strict';
  var STOP = new Set('a an and are as at be by can do does for from has have how if in is it its of on or our please provide the their there this to we what when where which who will with you your yes no describe explain list any all'.split(' '));
  // Words that mean the same thing in security questionnaires. Each group is reduced to its first word.
  var SAME = [['mfa', '2fa', 'multifactor', 'multi-factor', 'two-factor', 'twofactor', 'otp'], ['encrypt', 'encryption', 'encrypted', 'cipher'],
    ['backup', 'backups', 'back-up'], ['incident', 'breach', 'breaches', 'incidents'], ['vendor', 'supplier', 'subprocessor', 'sub-processor', 'third-party', 'thirdparty'],
    ['gdpr', 'dpa', 'uk-gdpr'], ['ai', 'artificial', 'ml', 'model', 'models', 'machine-learning'], ['policy', 'policies'], ['train', 'training', 'awareness'],
    ['access', 'permissions', 'privileges', 'rbac'], ['retain', 'retention', 'retained', 'delete', 'deletion'], ['pentest', 'penetration', 'pen-test'],
    ['iso27001', 'iso-27001', '27001'], ['soc2', 'soc-2'], ['iso42001', 'iso-42001', '42001'], ['bias', 'fairness', 'discrimination'], ['logs', 'logging', 'audit-trail'], ['customer', 'client', 'clients', 'customers', 'user', 'users'], ['data', 'information', 'records', 'personal'],
    ['rest', 'stored', 'storage', 'store'], ['transit', 'sent', 'transmitted', 'transfer', 'transmission'], ['staff', 'employees', 'employee', 'personnel', 'workforce'],
    ['login', 'logins', 'sign-in', 'signin', 'authentication', 'authenticate']];
  var CANON = {};
  SAME.forEach(function (g) { g.forEach(function (w) { CANON[w] = g[0]; }); });
  function stem(w) { return w.replace(/(ing|ed|es|s)$/, ''); }
  function tokens(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, '').replace(/iso\s?27001/g, 'iso27001').replace(/iso\s?42001/g, 'iso42001').replace(/soc\s?2/g, 'soc2')
      .replace(/[^a-z0-9\- ]+/g, ' ').split(/\s+/).filter(Boolean);
    var out = new Set();
    t.forEach(function (w) { if (STOP.has(w)) return; var c = CANON[w] || CANON[stem(w)] || stem(w); if (c.length > 1) out.add(c); });
    return out;
  }
  function score(qTokens, entry) {
    var best = 0;
    [entry.question].concat(entry.variants || []).forEach(function (v) {
      var e = tokens(v); if (!e.size || !qTokens.size) return;
      var shared = 0; e.forEach(function (w) { if (qTokens.has(w)) shared++; });
      var s = (2 * shared) / (e.size + qTokens.size);          // how much the two questions share, from 0 to 1
      if (s > best) best = s;
    });
    (entry.keywords || []).forEach(function (k) { if (tokens(k).size && Array.from(tokens(k)).every(function (w) { return qTokens.has(w); })) best = Math.min(1, best + 0.15); });
    return best;
  }
  function suggest(question, library, min) {
    var q = tokens(question), ranked = [];
    (library || []).forEach(function (e) { var s = score(q, e); if (s >= (min || 0.35)) ranked.push({ entry: e, score: s }); });
    return ranked.sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
  }
  function overdue(entry, today) {
    return !!(entry.reviewBy && entry.reviewBy < (today || new Date().toISOString().slice(0, 10)));
  }
  root.AIJawabMatch = { tokens: tokens, suggest: suggest, overdue: overdue };
})(typeof window !== 'undefined' ? window : globalThis);
