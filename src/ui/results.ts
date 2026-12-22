import { type Goal } from '@src/game/goals';
import { type Tally } from '@src/score/judge';
import { verdictFor } from '@src/score/note';
import { createAlbum } from '@src/ui/album';
import { build, formatNote, formatPoints, formatSeconds, pick } from '@src/ui/dom';
import { ICONS } from '@src/ui/icons';
import { goalItems } from '@src/ui/title';

export interface Outcome {
  tally: Tally;
  note: number;
  record: boolean;
  goals: readonly Goal[];
  // Picture of the best moment and its caption.
  print: HTMLCanvasElement | undefined;
  caption: string;
}

export interface ResultsScreen {
  readonly element: HTMLElement;
  show(outcome: Outcome): void;
  hide(): void;
}

interface Handlers {
  again(): void;
  home(): void;
}

const markup = `
  <section class="layer results" aria-label="Résultat">
    <figure class="print">
      <img alt="Photo du meilleur moment de la vague">
      <figcaption>
        <span class="figure" data-caption></span>
        <button type="button" id="keep"></button>
      </figcaption>
    </figure>
    <div class="sheet">
      <h2></h2>
      <p class="note"><span class="figure"></span><span data-extra></span></p>
      <dl class="stats"></dl>
      <ul class="goals"></ul>
      <div class="row">
        <button type="button" class="big" id="again">Reprendre une vague</button>
        <button type="button" class="soft" id="home">Accueil</button>
      </div>
    </div>
  </section>`;

export function createResults({ again, home }: Handlers): ResultsScreen {
  const element = build(markup);
  const image = pick(element, 'img', HTMLImageElement);
  const title = pick(element, 'h2', HTMLElement);
  const note = pick(element, '.note .figure', HTMLElement);
  const extra = pick(element, '[data-extra]', HTMLElement);
  const caption = pick(element, '[data-caption]', HTMLElement);
  const stats = pick(element, '.stats', HTMLElement);
  const goals = pick(element, '.goals', HTMLElement);
  const againButton = pick(element, '#again', HTMLButtonElement);
  const keepButton = pick(element, '#keep', HTMLButtonElement);
  const print = pick(element, '.print', HTMLElement);
  const album = createAlbum();
  let current: HTMLCanvasElement | undefined;

  function label(text: string, icon: string): void {
    keepButton.innerHTML = icon;
    keepButton.title = text;
    keepButton.setAttribute('aria-label', text);
  }

  againButton.addEventListener('click', again);
  pick(element, '#home', HTMLButtonElement).addEventListener('click', home);
  keepButton.addEventListener('click', async () => {
    const asked = current;
    const kept = asked && (await album.keep(asked));
    // Another ride may have ended since.
    if (asked !== current) return;
    if (kept) label('Photo gardée', ICONS.kept);
    else keepButton.hidden = !album.open;
  });

  const line = (label: string, value: string) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

  return {
    element,
    show({ tally, note: grade, record, goals: met, print: picture, caption: text }) {
      current = picture;
      print.hidden = !picture;
      if (picture) image.src = picture.toDataURL('image/jpeg', 0.92);
      caption.textContent = text;
      keepButton.hidden = !album.open;
      label('Garder la photo', ICONS.keep);
      title.textContent = verdictFor(grade);
      note.textContent = formatNote(grade);
      extra.textContent = record ? 'sur 10, record battu' : 'sur 10';
      const { bestMove } = tally;
      stats.innerHTML = [
        line('Points', formatPoints(tally.points)),
        line(
          'Meilleure figure',
          bestMove ? `${bestMove.name}, ${formatPoints(bestMove.total)}` : '-',
        ),
        line('Plus long tube', tally.longestTube > 0.7 ? formatSeconds(tally.longestTube) : '-'),
        line('Meilleure série', `×${tally.bestCombo}`),
        line('Vague', `${formatPoints(tally.meters)} m en ${formatSeconds(tally.seconds)}`),
      ].join('');
      goals.innerHTML = goalItems(met, true);
      element.classList.add('on');
      element.scrollTop = 0;
      // Not at once: the player may still be hitting the keys of the ride.
      setTimeout(() => againButton.focus({ preventScroll: true }), 700);
    },
    hide: () => element.classList.remove('on'),
  };
}
