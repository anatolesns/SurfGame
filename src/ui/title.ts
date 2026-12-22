import { GOALS } from '@src/game/goals';
import { type Save } from '@src/game/records';
import { type BoardDesign, type SurferLook } from '@src/surfer/types';
import { build, formatNote, formatPoints, pick } from '@src/ui/dom';
import { AMBIENCE_IDS, AMBIENCE_LABELS, type AmbienceId } from '@src/world/ambience';

export type RideMode = 'session' | 'balade';
export type Choices = Pick<Save, 'ambience' | 'board' | 'look'>;

export interface TitleScreen {
  readonly element: HTMLElement;
  show(save: Save): void;
  hide(): void;
}

interface Handlers {
  start(mode: RideMode): void;
  choose(changes: Partial<Choices>): void;
}

const SKIES: Record<AmbienceId, string> = {
  aube: '#4d78ab, #f3b08a 52%, #ffe0b4 60%, #2a7078 62%, #0f4150',
  zenith: '#2763bd, #a9d8f2 58%, #1fb4c0 61%, #075c8c',
  couchant: '#4a3a86, #f0795a 48%, #ffd27a 60%, #2a8a6c 62%, #0b3a48',
  nuit: '#050820, #17306a 58%, #0a3350 61%, #23e0d2',
};

const BOARDS: Record<BoardDesign, { label: string; deck: string; stripe: string }> = {
  corail: { label: 'Corail', deck: '#fff1dc', stripe: '#ff5c42' },
  lagune: { label: 'Lagune', deck: '#bff0ea', stripe: '#0b8f9c' },
  soleil: { label: 'Soleil', deck: '#ffc94f', stripe: '#d9502e' },
  ebene: { label: 'Ébène', deck: '#6b3d22', stripe: '#f0d9ae' },
};

const LOOKS: Record<SurferLook, string> = { teiki: 'Teiki', maeva: 'Maeva' };

const boardIcon = ({ deck, stripe }: { deck: string; stripe: string }) =>
  `<svg viewBox="0 0 24 44" width="20" height="38" aria-hidden="true"><path d="M12 1C19 9 21 17 21 25c0 8-4 15-6 18H9c-2-3-6-10-6-18C3 17 5 9 12 1z" fill="${deck}"/><path d="M12 3v40" stroke="${stripe}" stroke-width="4"/></svg>`;

const option = (group: string, id: string, label: string, content: string, wide = false) =>
  `<button type="button" id="${group}-${id}" data-group="${group}" data-id="${id}" aria-label="${label}" aria-pressed="false"${wide ? ' class="wide"' : ''}>${content}</button>`;

const boardLabels = Object.fromEntries(
  Object.entries(BOARDS).map(([id, { label }]) => [id, label]),
);
const LABELS: Record<keyof Choices, Record<string, string>> = {
  ambience: AMBIENCE_LABELS,
  board: boardLabels,
  look: LOOKS,
};

const markup = `
  <section class="layer title" aria-label="Accueil">
    <h1>Houle</h1>
    <div class="row">
      <button type="button" class="big" id="start-session">Surfer</button>
      <button type="button" class="soft" id="start-balade">Balade <small>sans chute</small></button>
    </div>
    <div class="choices">
      <fieldset data-choice="ambience">
        <legend>Ciel : <b></b></legend>
        <div class="options">
          ${AMBIENCE_IDS.map((id) =>
            option(
              'ambience',
              id,
              AMBIENCE_LABELS[id],
              `<span class="sky" style="background:linear-gradient(${SKIES[id]})"></span>`,
            ),
          ).join('')}
        </div>
      </fieldset>
      <fieldset data-choice="board">
        <legend>Planche : <b></b></legend>
        <div class="options">
          ${Object.entries(BOARDS)
            .map(([id, board]) => option('board', id, board.label, boardIcon(board)))
            .join('')}
        </div>
      </fieldset>
      <fieldset data-choice="look">
        <legend>Surfeur : <b></b></legend>
        <div class="options">
          ${Object.entries(LOOKS)
            .map(([id, label]) => option('look', id, label, label, true))
            .join('')}
        </div>
      </fieldset>
    </div>
    <p class="keys">
      <span><kbd>←</kbd><kbd>→</kbd> diriger</span>
      <span><kbd>↑</kbd> accélérer</span>
      <span><kbd>↓</kbd> freiner</span>
      <span><kbd>Espace</kbd> décoller</span>
    </p>
    <aside class="aside">
      <div class="best"></div>
      <ul class="goals"></ul>
    </aside>
  </section>`;

export function goalItems(goals: readonly { label: string }[], met: boolean): string {
  return goals.map(({ label }) => `<li${met ? ' class="met"' : ''}><i></i>${label}</li>`).join('');
}

export function createTitle({ start, choose }: Handlers): TitleScreen {
  const element = build(markup);
  const best = pick(element, '.best', HTMLElement);
  const goals = pick(element, '.goals', HTMLElement);
  pick(element, '#start-session', HTMLButtonElement).addEventListener('click', () =>
    start('session'),
  );
  pick(element, '#start-balade', HTMLButtonElement).addEventListener('click', () =>
    start('balade'),
  );

  // No button is focused at first, which would put a ring on the poster: these keys still start.
  addEventListener('keydown', ({ code, repeat }) => {
    if (repeat || (code !== 'Enter' && code !== 'Space')) return;
    const isFree = document.activeElement === document.body;
    if (isFree && element.classList.contains('on')) start('session');
  });

  function mark(choices: Choices): void {
    for (const [group, id] of Object.entries(choices)) {
      for (const button of element.querySelectorAll(`[data-group="${group}"]`)) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-id') === id));
      }
    }
    for (const field of element.querySelectorAll('[data-choice]')) {
      const group = field.getAttribute('data-choice');
      if (group !== 'ambience' && group !== 'board' && group !== 'look') continue;
      pick(field, 'b', HTMLElement).textContent = LABELS[group][choices[group]] ?? '';
    }
  }

  let chosen: Choices = { ambience: 'couchant', board: 'corail', look: 'teiki' };
  element.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) return;
    const button = target.closest('[data-group]');
    const group = button?.getAttribute('data-group');
    const id = button?.getAttribute('data-id');
    if (!group || !id) return;
    const changes: Partial<Choices> = { [group]: id };
    chosen = { ...chosen, ...changes };
    mark(chosen);
    choose(changes);
  });

  return {
    element,
    show(save) {
      const { ambience, board, look } = save;
      chosen = { ambience, board, look };
      mark(chosen);
      const left = GOALS.filter(({ id }) => !save.goals.includes(id));
      best.innerHTML =
        save.rides > 0
          ? `<span class="figure">${formatNote(save.bestNote)}</span><span>meilleure note, ${formatPoints(save.bestPoints)} points</span>`
          : '';
      const done = GOALS.length - left.length;
      goals.innerHTML =
        (done > 0 ? `<li class="met"><i></i>${done} défis réussis sur ${GOALS.length}</li>` : '') +
        goalItems(left.slice(0, 3), false);
      element.classList.add('on');
    },
    hide: () => element.classList.remove('on'),
  };
}
