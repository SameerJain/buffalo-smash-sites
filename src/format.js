// numbers and lists the way the pages write them

export function ordinal(n) {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;

  const last = n % 10;
  if (last === 1) return `${n}st`;
  if (last === 2) return `${n}nd`;
  if (last === 3) return `${n}rd`;
  return `${n}th`;
}

export function count(n, word, plural = `${word}s`) {
  return `${n} ${n === 1 ? word : plural}`;
}

// everyone tied on top of a count
export const topOf = (rows, valueOf) => rows.filter((row) => valueOf(row) === Math.max(...rows.map(valueOf)));
// more than a few names won't fit in a tile or a cell, so those read as a count and the popup has them
export const tiedNames = (names, most = 3) => (names.length > most ? `${names.length} tied` : names.join(', '));
// the first n of a sorted list, plus anyone level with the last of them
export const topWithTies = (rows, n, valueOf) => rows.filter((row, i) => i < n || (rows.length > n && valueOf(row) === valueOf(rows[n - 1])));
