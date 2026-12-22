import { build, pick } from '@src/ui/dom';
import { ICONS } from '@src/ui/icons';

// Sharing, sound and full screen, next to the menus.
export interface Corner {
  readonly element: HTMLElement;
  show(visible: boolean): void;
}

export function createCorner(startsMuted: boolean, mute: (muted: boolean) => void): Corner {
  const element = build(`
    <div class="corner tools">
      <!-- Shown by the host of a published page, when the player may share it. -->
      <claude-share hidden>
        <button type="button" aria-label="Partager">${ICONS.share}</button>
      </claude-share>
      <button type="button" id="sound"></button>
      <button type="button" id="expand" aria-label="Plein écran">${ICONS.expand}</button>
    </div>`);
  const sound = pick(element, '#sound', HTMLButtonElement);
  const expand = pick(element, '#expand', HTMLButtonElement);
  let muted = startsMuted;

  function draw(): void {
    sound.innerHTML = muted ? ICONS.muted : ICONS.sound;
    sound.setAttribute('aria-label', muted ? 'Remettre le son' : 'Couper le son');
  }

  function toggleSound(): void {
    muted = !muted;
    draw();
    mute(muted);
  }

  // Refused inside some frames: the page then keeps its size.
  function toggleScreen(): void {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    change.catch(() => undefined);
  }

  draw();
  expand.hidden = !document.fullscreenEnabled;
  sound.addEventListener('click', toggleSound);
  expand.addEventListener('click', toggleScreen);
  // By letter, not by position: M sits elsewhere on a French keyboard.
  addEventListener('keydown', ({ key, repeat, ctrlKey, metaKey }) => {
    if (repeat || ctrlKey || metaKey) return;
    if (key.toLowerCase() === 'm') toggleSound();
    if (key.toLowerCase() === 'f' && document.fullscreenEnabled) toggleScreen();
  });
  return { element, show: (visible) => element.classList.toggle('on', visible) };
}
