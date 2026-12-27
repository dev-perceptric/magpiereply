import type { AppMessage } from './chatwoot.js';

// What a customer can send besides text, in words for a note or for Magpie.
const NAMES: Record<string, string> = {
  image: 'a photo',
  audio: 'a voice note',
  video: 'a video',
  file: 'a file',
  location: 'a location',
  contact: 'a contact card',
};

// "a photo and a file". Null when nothing was attached.
export function attachmentNames(messages: AppMessage[]): string | null {
  const kinds = messages.flatMap(message => (message.attachments ?? []).map(attachment => NAMES[attachment.file_type] ?? 'an attachment'));
  const names = [...new Set(kinds)];
  if (names.length === 0) return null;
  return names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
