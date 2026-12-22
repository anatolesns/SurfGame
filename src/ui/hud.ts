import { type ScoredMove } from '@src/score/judge';
import { build, formatPoints, formatSeconds, pick } from '@src/ui/dom';
import { ICONS } from '@src/ui/icons';

export interface HudFrame {
  points: number;
  multiplier: number;
  comboLeft: number;
  flow: number;
  tubeSeconds: number;
  // At stake until the surfer comes out.
  tubePoints: number;
  // How close the foam is behind, in [0, 1].
  danger: number;
  // Closeness of the perfect moment to stand up, in [0, 1]. Undefined when it is not the time.
  stand: number | undefined;
}

export interface Hud {
  readonly element: HTMLElement;
  show(): void;
  hide(): void;
  update(frame: HudFrame, dt: number): void;
  // Shouts the name of a move, or any short message when `points` is missing.
  shout(name: string, points?: Pick<ScoredMove, 'total' | 'multiplier'>): void;
  // Markup written by the game, with keys inside <kbd>.
  hint(markup: string | undefined): void;
}

const FLOW_WAVE = 'M3 13 q 12 -14 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0';

const markup = `
  <section class="layer hud" aria-label="Vague en cours">
    <div class="score">
      <p class="figure" data-points>0</p>
      <svg class="flow" viewBox="0 0 200 26" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
        <path class="rail" d="${FLOW_WAVE}"/>
        <path class="fill" d="${FLOW_WAVE}" pathLength="100" stroke-dasharray="0 200"/>
      </svg>
      <div class="combo">
        <span class="figure" data-multiplier>×1</span>
        <span class="fuse"><i></i></span>
      </div>
    </div>
    <div class="barrel">
      <p>Tube</p>
      <p class="figure" data-tube>0,0 s</p>
      <p data-stake></p>
    </div>
    <div class="stand">
      <svg viewBox="-66 -66 132 132" aria-hidden="true">
        <circle r="40" fill="rgb(4 34 45 / 55%)" stroke="#fff4e2" stroke-width="4"/>
        <circle data-ring r="64" fill="none" stroke="#ffc555" stroke-width="6"/>
        <path d="M-13 6 L0 -10 L13 6" fill="none" stroke="#fff4e2" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <p><span class="for-keys"><kbd>Espace</kbd></span> Debout !</p>
    </div>
    <div class="moves" aria-live="polite"></div>
    <p class="hint"></p>
    <div class="corner">
      <button type="button" id="pause" aria-label="Pause">${ICONS.pause}</button>
    </div>
  </section>`;

export function createHud(pause: () => void): Hud {
  const element = build(markup);
  const points = pick(element, '[data-points]', HTMLElement);
  const multiplier = pick(element, '[data-multiplier]', HTMLElement);
  const combo = pick(element, '.combo', HTMLElement);
  const fuse = pick(element, '.fuse i', HTMLElement);
  const flow = pick(element, '.flow .fill', SVGPathElement);
  const barrel = pick(element, '.barrel', HTMLElement);
  const tube = pick(element, '[data-tube]', HTMLElement);
  const stake = pick(element, '[data-stake]', HTMLElement);
  const stand = pick(element, '.stand', HTMLElement);
  const ring = pick(element, '[data-ring]', SVGCircleElement);
  const moves = pick(element, '.moves', HTMLElement);
  const hint = pick(element, '.hint', HTMLElement);
  pick(element, '#pause', HTMLButtonElement).addEventListener('click', pause);

  let shown = 0;
  let tubeText = '';
  let pointsText = '';

  return {
    element,
    show() {
      shown = 0;
      moves.replaceChildren();
      element.classList.add('on');
    },
    hide: () => element.classList.remove('on'),
    update(frame, dt) {
      // The counter runs after the score, faster when it is far behind.
      shown += (frame.points - shown) * Math.min(1, dt * 7);
      if (frame.points - shown < 6) shown = frame.points;
      const nextPoints = formatPoints(shown);
      if (nextPoints !== pointsText) points.textContent = pointsText = nextPoints;

      combo.classList.toggle('on', frame.multiplier > 1);
      if (frame.multiplier > 1) multiplier.textContent = `×${frame.multiplier}`;
      fuse.style.transform = `scaleX(${frame.comboLeft.toFixed(3)})`;
      flow.setAttribute('stroke-dasharray', `${(frame.flow * 100).toFixed(1)} 200`);

      const inTube = frame.tubeSeconds > 0.35;
      barrel.classList.toggle('on', inTube);
      if (inTube) {
        const nextTube = formatSeconds(frame.tubeSeconds);
        if (nextTube !== tubeText) {
          tube.textContent = tubeText = nextTube;
          stake.textContent = `${formatPoints(frame.tubePoints)} points si vous ressortez`;
        }
      }
      element.style.setProperty('--danger', frame.danger.toFixed(2));

      stand.classList.toggle('on', frame.stand !== undefined);
      if (frame.stand !== undefined) {
        ring.setAttribute('r', (64 - 20 * frame.stand).toFixed(1));
      }
    },
    shout(name, gained) {
      const move = build(`<div class="move"><p class="figure">${name}</p></div>`);
      if (gained) {
        const combined = gained.multiplier > 1 ? ` <b>×${gained.multiplier}</b>` : '';
        move.append(build(`<p class="points">+ ${formatPoints(gained.total)}${combined}</p>`));
      }
      move.addEventListener('animationend', () => move.remove());
      // One shout at a time: the last move is the one that matters.
      moves.replaceChildren(move);
    },
    hint(content) {
      hint.classList.toggle('on', content !== undefined);
      if (content !== undefined) hint.innerHTML = content;
    },
  };
}
