// Filters over a grid that wraps along its columns.

function spread(
  source: Float32Array,
  columns: number,
  rows: number,
  radius: number,
  combine: (values: Float32Array, from: number, to: number) => number,
): Float32Array {
  const passed = new Float32Array(source.length);
  const line = new Float32Array(columns + 2 * radius);
  for (let row = 0; row < rows; row++) {
    const start = row * columns;
    for (let i = 0; i < line.length; i++) {
      line[i] = source[start + ((i - radius + columns) % columns)];
    }
    for (let i = 0; i < columns; i++) passed[start + i] = combine(line, i, i + 2 * radius);
  }
  const result = new Float32Array(source.length);
  const file = new Float32Array(rows + 2 * radius);
  for (let column = 0; column < columns; column++) {
    for (let i = 0; i < file.length; i++) {
      const row = Math.min(rows - 1, Math.max(0, i - radius));
      file[i] = passed[row * columns + column];
    }
    for (let i = 0; i < rows; i++) {
      result[i * columns + column] = combine(file, i, i + 2 * radius);
    }
  }
  return result;
}

export function localMaximum(
  source: Float32Array,
  columns: number,
  rows: number,
  radius: number,
): Float32Array {
  return spread(source, columns, rows, radius, (values, from, to) => {
    let best = values[from];
    for (let i = from + 1; i <= to; i++) if (values[i] > best) best = values[i];
    return best;
  });
}

export function blur(
  source: Float32Array,
  columns: number,
  rows: number,
  radius: number,
): Float32Array {
  return spread(source, columns, rows, radius, (values, from, to) => {
    let sum = 0;
    for (let i = from; i <= to; i++) sum += values[i];
    return sum / (to - from + 1);
  });
}
