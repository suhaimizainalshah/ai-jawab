/* Matching test: the same question in other words is found, and a question with the opposite meaning carries a warning.
   Run: node tests/match.test.js */
'use strict';
require('../match.js');
const M = globalThis.AIJawabMatch;
let failures = 0;
function check(label, cond) { console.log((cond ? 'PASS' : 'FAIL') + ' ' + label); if (!cond) failures++; }
const top = (page, saved) => M.suggest(page, [{ question: saved, answer: 'x' }])[0];

for (const [page, saved] of [
  ['Are you certified to ISO/IEC 27001?', 'Do you hold ISO 27001 certification?'],
  ['Do you use two factor authentication?', 'Is MFA required?'],
  ['Which third parties process our data?', 'List your sub-processors that process data'],
  ['When was your last pen test?', 'Do you carry out penetration testing?'],
  ['How is data used?', 'How do you use data?'],
  ['Do you use artificial intelligence?', 'Do you use AI?'],
  ['Les accès sont-ils contrôlés ?', 'Les accès sont-ils contrôlés ?']
]) { const m = top(page, saved); check('finds: ' + page, m && !m.caution); }

for (const [page, saved] of [
  ['Do you delete customer data after the contract ends?', 'Do you retain customer data after the contract ends?'],
  ['Do you retain customer data after the contract ends?', 'Is customer data deleted after the contract ends?'],
  ['Are you not certified to ISO 27001?', 'Are you certified to ISO 27001?']
]) { const m = top(page, saved); check('warns: ' + page, !m || (m.score < 1 && m.caution)); }

const staff = top('Do you train staff on AI and customer data?', 'Do you use customer data to train AI models?');
check('shows the word that differs', staff && staff.extra.includes('staff'));
const opt = top('Can customers opt out of AI training?', 'Can customers opt in to AI training?');
check('shows opt out against opt in', opt && opt.score < 1 && opt.extra.includes('out'));
const time = top('Do you report incidents within 24 hours?', 'Do you report incidents within 72 hours?');
check('shows the number that differs', time && time.extra.includes('24') && time.missing.includes('72'));
check('an unrelated question has no match', !top('What is your company address?', 'Is customer data encrypted at rest?'));
check('best match comes first', M.suggest('Is data encrypted at rest?', [{ question: 'Is data encrypted in transit?', answer: 'a' }, { question: 'Is data encrypted at rest?', answer: 'b' }])[0].entry.answer === 'b');

if (failures) { console.error(failures + ' failure(s)'); process.exit(1); }
console.log('All matching checks passed.');
