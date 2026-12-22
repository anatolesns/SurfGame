// A long computation that can be left, then resumed, at each `yield`.
export type Steps<T> = Generator<void, T, void>;

// All at once, where nobody waits for the next frame.
export function complete<T>(steps: Steps<T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

// A few milliseconds at a time, leaving the thread to the game in between.
export async function inSlices<T>(steps: Steps<T>): Promise<T> {
  let step = steps.next();
  while (!step.done) {
    const end = performance.now() + 3;
    while (!step.done && performance.now() < end) step = steps.next();
    await new Promise((resolve) => setTimeout(resolve, 8));
  }
  return step.value;
}
