import { build, pick } from '@src/ui/dom';

export interface PauseScreen {
  readonly element: HTMLElement;
  show(music: number, effects: number): void;
  hide(): void;
}

interface Handlers {
  resume(): void;
  restart(): void;
  home(): void;
  setVolumes(music: number, effects: number): void;
}

const markup = `
  <section class="layer pause" aria-label="Pause">
    <h2>Pause</h2>
    <div class="row">
      <button type="button" class="big" id="resume">Continuer</button>
      <button type="button" class="soft" id="restart">Nouvelle vague</button>
      <button type="button" class="soft" id="leave">Accueil</button>
    </div>
    <div class="sliders">
      <label for="music">Musique <input type="range" id="music" min="0" max="1" step="0.05"></label>
      <label for="effects">Océan <input type="range" id="effects" min="0" max="1" step="0.05"></label>
    </div>
  </section>`;

export function createPause({ resume, restart, home, setVolumes }: Handlers): PauseScreen {
  const element = build(markup);
  const music = pick(element, '#music', HTMLInputElement);
  const effects = pick(element, '#effects', HTMLInputElement);
  const resumeButton = pick(element, '#resume', HTMLButtonElement);
  resumeButton.addEventListener('click', resume);
  pick(element, '#restart', HTMLButtonElement).addEventListener('click', restart);
  pick(element, '#leave', HTMLButtonElement).addEventListener('click', home);
  for (const slider of [music, effects]) {
    slider.addEventListener('input', () => setVolumes(music.valueAsNumber, effects.valueAsNumber));
  }
  return {
    element,
    show(musicVolume, effectsVolume) {
      music.valueAsNumber = musicVolume;
      effects.valueAsNumber = effectsVolume;
      element.classList.add('on');
      resumeButton.focus({ preventScroll: true });
    },
    hide: () => element.classList.remove('on'),
  };
}
