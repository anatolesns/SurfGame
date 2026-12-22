const icon = (paths: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  share: icon('<path d="M12 15V4M8 7.5L12 4l4 3.5M7 11H5v9h14v-9h-2"/>'),
  keep: icon('<path d="M12 4v11M8 11.5l4 3.5 4-3.5M5 15v5h14v-5"/>'),
  kept: icon('<path d="M5 12.5l5 5L19 7"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  sound: icon(
    '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  ),
  muted: icon('<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>'),
  expand: icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
} as const;
