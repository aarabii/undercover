/** True when a word is too long to sit whole in a narrow box at a large size. */
export const hasLongWord = (text: string) => text.split(/[\s-]/).some((part) => part.length > 9);
