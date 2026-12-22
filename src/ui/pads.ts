import { build, pick } from '@src/ui/dom';

// Thumb controls drawn on touch screens.
export interface Pads {
  readonly element: HTMLElement;
  show(visible: boolean): void;
  update(stick: { x: number; y: number; popping: boolean }): void;
}

export function createPads(): Pads {
  const element = build(`
    <div class="pads" aria-hidden="true">
      <div class="stick"><i></i></div>
      <div class="pop">Sauter</div>
    </div>`);
  const thumb = pick(element, 'i', HTMLElement);
  const pop = pick(element, '.pop', HTMLElement);
  return {
    element,
    show: (visible) => element.classList.toggle('on', visible),
    update({ x, y, popping }) {
      thumb.style.transform = `translate(${(x * 32).toFixed(1)}px, ${(-y * 32).toFixed(1)}px)`;
      pop.classList.toggle('held', popping);
    },
  };
}
