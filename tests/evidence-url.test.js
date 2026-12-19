/* Evidence URL scheme test: javascript:/data: evidence URLs must be rejected
   and http/https accepted, in both the import path (library.js) and the
   render path (content.js). Run: node tests/evidence-url.test.js */
'use strict';
const fs = require('fs');
const path = require('path');

function extract(file, name) {
  const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error(name + ' not found in ' + file);
  let depth = 0, i = src.indexOf('{', start);
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('unbalanced braces for ' + name + ' in ' + file);
}
const lib = extract('library.js', 'safeEvidenceUrl') + '\n' + extract('library.js', 'cleanEvidence');
const safeEvidenceUrl = new Function(lib + '\nreturn safeEvidenceUrl;')();
const cleanEvidence = new Function(lib + '\nreturn cleanEvidence;')();
const safeUrl = new Function(extract('content.js', 'safeUrl') + '\nreturn safeUrl;')();

let failures = 0;
function check(label, cond) { console.log((cond ? 'PASS' : 'FAIL') + ' ' + label); if (!cond) failures++; }

for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', '  javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', 'file:///etc/passwd', '//evil.example/x', 'not a url', '', 42, null]) {
  check('library rejects ' + JSON.stringify(bad), safeEvidenceUrl(bad) === null);
  check('content rejects ' + JSON.stringify(bad), safeUrl(bad) === null);
}
for (const good of ['https://example.com/evidence', 'http://example.com/a?b=c']) {
  check('library accepts ' + good, safeEvidenceUrl(good) === good);
  check('content accepts ' + good, safeUrl(good) === good);
}
const cleaned = cleanEvidence([
  { label: 'ok', url: 'https://example.com/x' },
  { label: 'bad', url: 'javascript:alert(1)' },
  { label: 'bad2', url: 'data:text/html,hi' },
  'nonsense',
  { url: 'https://example.com/y' }
]);
check('import keeps only http/https evidence', cleaned.length === 2 && cleaned[0].url === 'https://example.com/x' && cleaned[1].label === '');
check('import handles non-array evidence', cleanEvidence('x').length === 0 && cleanEvidence(undefined).length === 0);

if (failures) { console.error(failures + ' failure(s)'); process.exit(1); }
console.log('All evidence URL checks passed.');
