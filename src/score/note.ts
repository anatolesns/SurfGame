// Surf contests grade each wave out of ten.
export function noteFor(points: number): number {
  return Math.min(10, Math.round(1000 * (1 - Math.exp(-points / 32000))) / 100);
}

const VERDICTS: readonly (readonly [note: number, verdict: string])[] = [
  [9.9, 'La vague parfaite'],
  [9, 'Session de légende'],
  [7.5, 'Vague d’anthologie'],
  [6, 'Très grande vague'],
  [4, 'Belle vague'],
  [2, 'Bon début'],
  [0, 'La mer a gagné'],
];

export function verdictFor(note: number): string {
  return VERDICTS.find(([least]) => note >= least)?.[1] ?? '';
}
