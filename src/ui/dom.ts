// Markup written in the code only: nothing typed by a player goes through here.
export function build(markup: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = markup.trim();
  const { firstElementChild } = template.content;
  if (!(firstElementChild instanceof HTMLElement)) throw new Error('Expected one element');
  return firstElementChild;
}

export function pick<T extends Element>(root: ParentNode, selector: string, type: new () => T): T {
  const found = root.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`Missing ${selector}`);
  return found;
}

const integers = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const notes = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const tenths = new Intl.NumberFormat('fr-FR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const formatPoints = (points: number) => integers.format(points);
export const formatNote = (note: number) => notes.format(note);
export const formatSeconds = (seconds: number) => `${tenths.format(seconds)} s`;
