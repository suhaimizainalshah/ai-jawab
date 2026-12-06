# AI Jawab: questionnaire answers

**AI Jawab** (*jawab*: "answer" in Malay and Indonesian, from the Arabic *jawāb*) helps you answer security, privacy and AI questionnaires
from customers and suppliers, using **your own approved answers**. It works entirely on your device: no AI, no cloud, no tracking.

1. Build your **answer library**: each approved answer, other ways the question is asked, links to evidence, who approved it, and a review date.
2. Open a questionnaire and click **Check this page**. AI Jawab finds the questions and shows a suggestion beside each one it can answer.
3. **You check and insert** each answer. Answers past their review date are marked "due for review".

It never invents an answer, never submits a form, and never fills a field on its own.

## How it matches
Plain keyword matching (`match.js`): common words are ignored, word endings are trimmed, and security terms that mean the same thing are
treated as one (for example MFA, 2FA and two-factor). A suggestion appears at 35% overlap or more; the score is shown so you can judge it.

## Install for testing
Chrome → `chrome://extensions` → turn on Developer mode → **Load unpacked** → choose this folder. Try it with `sample-library.json`
(Import in the library) on any form.

## Publishing to the Chrome Web Store
Zip the folder's contents (not the folder itself). Permissions to explain in the listing: `storage` (your library), `activeTab` and
`scripting` (to read the current page only when you click "Check this page"). Single purpose: filling questionnaires from approved answers.

## Files
| File | What it does |
| --- | --- |
| `manifest.json` | The extension's settings and permissions |
| `match.js` | Keyword matching, shared by the page helper and the library |
| `content.js` | Finds questions on the page, shows suggestions, inserts on request |
| `popup.html`, `popup.js` | The toolbar window: check the page, review and insert |
| `library.html`, `library.js` | Your answer library: add, edit, review dates, import and export |
| `ui.css` | Shared styles, light and dark |
| `icons/` | Toolbar and store icons |
| `sample-library.json` | Three example answers to try it with |
| `PRIVACY.md` | What it does and doesn't do with your data |

## Licence

MIT. See [LICENSE](LICENSE).
