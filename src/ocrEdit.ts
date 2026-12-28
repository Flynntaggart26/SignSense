// Pure helpers for correcting recognized page text without losing passage
// identities, highlights, or cards that point at a passage.
export type LineEdit = {newIndex: number; oldIndex: number | null};

export const normalizeOcrLines = (value: string): string[] =>
  String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

// Match unchanged lines first (longest common subsequence), then pair the
// remaining old/new lines positionally inside each changed block. A corrected
// typo keeps its passage id; inserting or deleting a line never shifts ids
// onto neighbouring lines.
export function planLineEdits(oldLines: readonly string[], newLines: readonly string[]): LineEdit[] {
  const n = oldLines.length;
  const m = newLines.length;
  const dp: Uint32Array[] = Array.from({length: n + 1}, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = oldLines[i] === newLines[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const anchors: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (oldLines[i] === newLines[j]) {
      anchors.push([i, j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }

  const result: LineEdit[] = [];
  let oldStart = 0;
  let newStart = 0;
  const addGap = (oldEnd: number, newEnd: number) => {
    const oldCount = oldEnd - oldStart;
    const newCount = newEnd - newStart;
    const count = Math.max(oldCount, newCount);
    for (let k = 0; k < count; k++) {
      const newIndex = k < newCount ? newStart + k : null;
      const oldIndex = k < oldCount ? oldStart + k : null;
      if (newIndex !== null) result.push({newIndex, oldIndex});
    }
  };
  for (const [anchorOld, anchorNew] of anchors) {
    addGap(anchorOld, anchorNew);
    result.push({newIndex: anchorNew, oldIndex: anchorOld});
    oldStart = anchorOld + 1;
    newStart = anchorNew + 1;
  }
  addGap(n, m);
  return result.sort((a, b) => a.newIndex - b.newIndex);
}
