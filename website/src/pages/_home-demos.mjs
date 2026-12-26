// The people on the homepage, and the inbox list in its feature cards. They copy the app's own screens. The people and businesses are examples.
import { brand, icon } from '../kit.mjs';

// Customer photos in assets/faces/.
const FACES = {
  maya: 1130626, jordan: 91227, priya: 3763188, leo: 2379004, sam: 1516680, ana: 2381069,
  keren: 1036623, hana: 1065084, noah: 1222271, nina: 415829, kofi: 614810, ines: 1181686,
};
export const face = (person, channel = '', cls = '') => `<span class="av${cls ? ` ${cls}` : ''}"><img src="/assets/faces/${FACES[person]}.webp" alt="" width="160" height="160">${channel ? `<b>${channel === 'Phone' ? icon('call') : brand(channel)}</b>` : ''}</span>`;
export const MAGPIE_FACE = '<span class="av mp"><svg aria-hidden="true"><use href="#m"/></svg></span>';

// An inbox list. Rows come in one after another.
const label = (text, tone = '') => `<span class="lbl${tone ? ` ${tone}` : ''}">${text}</span>`;
const CHATS = [
  ['priya', 'Messenger', 'Priya Nair', '2m', 'I want to talk to a manager', label('Handed off', 'w')],
  ['maya', 'WhatsApp', 'Maya Chen', '4m', 'I think I was charged twice', label('Magpie drafted', 'g')],
  ['jordan', 'Instagram', 'Jordan Lee', '9m', 'Can I return a bag of beans?', label('Solved by Magpie', 'g')],
  ['leo', 'Email', 'Leo Garcia', '16m', 'My card was declined', label('Magpie drafted', 'g')],
  ['noah', 'Phone', 'Kofi Mensah', '21m', 'Wants to order for three cafes', label('Message taken', 'w')],
  ['ana', 'Telegram', 'Ana Silva', '26m', 'Do you sell to cafes?', label('Wholesale')],
];
const chatRow = ([person, channel, name, time, text, state], i) => `<div class="chatrow${i ? '' : ' on'}" style="--n:${i}">${face(person, channel)}<p><b>${name}<small>${time}</small></b><span>${text}</span></p>${state}</div>`;
export const inboxList = `<div class="inbox-list"><p class="list-top"><b>All open</b><span class="on">Everyone</span><span>Mine</span><span>Unassigned</span></p>${CHATS.map(chatRow).join('')}</div>`;
