/** Under which name a text of the menus has been recorded: small letters and hyphens, nothing else. "Pas de l'Orage" is pas-de-lorage. */
export const wordId = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f'\u2019]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
