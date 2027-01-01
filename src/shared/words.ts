/** Under which name a text of the menus has been recorded: small letters and hyphens, nothing else. "Pas de l'Orage" is pas-de-lorage. */
export const wordId = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** a text at its first joint: a dot between two words, the end of a sentence, a comma. One piece if it has none */
export function partsOf(text: string): string[] {
  for (const joint of [/\s+·\s+/, /([.!?…]) +/, /, +/]) { const parts = text.split(joint).filter(wordId); if (parts.length > 1) return parts; }
  return [text];
}
/** The recordings that say a text, by their names: one for all of it, or those of its parts. None at all if a part is missing, for half a line would be odd */
export function spoken(text: string, has: (id: string) => boolean): string[] {
  const id = wordId(text), parts = has(id) ? [] : partsOf(text); if (parts.length < 2) return has(id) ? [id] : [];
  const said = parts.map(part => spoken(part, has)); return said.every(ids => ids.length) ? said.flat() : [];
}

// The Bullring has no takes of its own yet. Keep the printed words for the
// recording list and prefer them as soon as Rory has said them.
const prompts = new Map([
  ['For points', 'Jumps · Slides'], ['Just drive', 'Drive!'], ['Dodge', 'Dodge it'],
  ['Knock one over. Go for a jump while the rest fall.', 'Jump!'], ['Watch the wheels.', 'Dodge it'],
  ['Back to the shed', 'Back · The shed'], ['Change truck', 'Choose your truck'], ['Change car', 'Choose your car'],
  ['Made it!', 'Well done!'],
]);
export function menuWords(text: string, has: (id: string) => boolean): string[] {
  const exact = spoken(text, has); if (exact.length) return exact;
  const prompt = prompts.get(text) ?? (/^[2-5] trucks$/.test(text) ? 'Next stage' : '');
  return prompt ? spoken(prompt, has) : [];
}
