// A phone call answered by a voice agent, as the homepage and /voice/ show it. Its look is in assets/base.css.
// What it shows is what the product does today (docs/voice.md): it answers, takes a message and passes the caller on.
import { icon } from './kit.mjs';

const BARS = 34;
const photo = id => `<img src="/assets/faces/${id}.webp" alt="" width="160" height="160">`;
// Uneven bars, the same on every build.
const wave = `<span class="wave" aria-hidden="true">${Array.from({ length: BARS }, (_, i) => `<i style="--h:${22 + Math.round(Math.abs(Math.sin(i * 1.7) + Math.sin(i * 0.6)) * 38)}%;--n:${i}"></i>`).join('')}</span>`;

const LINES = [
  ['agent', 'Thanks for calling Fernbrook Home. This is June. How can I help?'],
  ['caller', 'My boiler stopped this morning. Can someone come today?'],
  ['agent', "I'm sorry to hear that. What's your address? I'll pass it to the person on call."],
];

// callCard({ lines, results: [[icon, text]] })
export function callCard({ lines = LINES, results = [['check', 'Message taken'], ['call', 'Passed to Tom Reyes']] } = {}) {
  const said = lines.map(([who, text], i) => `<p class="${who} said-line" style="--n:${i}"><b>${who === 'agent' ? 'June, voice agent' : 'Owen'}</b>${text}</p>`).join('');
  const done = results.map(([name, text]) => `<span>${icon(name)}${text}</span>`).join('');
  return `<div class="call"><div class="call-top"><span class="call-face">${photo(614810)}</span><p><b>Owen Clarke</b><small>Phone call</small></p>${wave}<time>0:42</time></div><div class="call-lines">${said}</div><div class="call-done">${done}</div></div>`;
}
