export interface FuzzyMatchResult {
  startIndex: number;
  endIndex: number;
  originalText: string;
  score: number;
  startLine: number;
}

export class FuzzyMatcher {
  static findMatch(fileContent: string, searchBlock: string): FuzzyMatchResult | null {
    const fileLines = fileContent.split(/\r?\n/);
    const searchLines = searchBlock.split(/\r?\n/);
    const normalize = (str: string) => str.replace(/\s+/g, '');
    const normalizedSearch = normalize(searchBlock);

    const meaningful = searchLines.filter((l) => l.trim().length > 0);
    if (meaningful.length === 0) return null;
    const anchorLine = meaningful[0].trim();

    const candidates: number[] = [];
    for (let i = 0; i < fileLines.length; i++) {
      if (this.lineSimilarity(fileLines[i].trim(), anchorLine) > 0.4) candidates.push(i);
    }
    candidates.sort(
      (a, b) =>
        this.lineSimilarity(fileLines[b].trim(), anchorLine) - this.lineSimilarity(fileLines[a].trim(), anchorLine),
    );

    let best: FuzzyMatchResult | null = null;
    let bestScore = 0;
    const anchorOffset = searchLines.indexOf(meaningful[0]);

    for (const anchorIdx of candidates.slice(0, 20)) {
      const startIdx = anchorIdx - anchorOffset;
      if (startIdx < 0) continue;
      const maxWindow = Math.max(searchLines.length * 5, 20);
      for (let length = 1; length <= maxWindow; length++) {
        const endIdx = startIdx + length;
        if (endIdx > fileLines.length) break;
        const block = fileLines.slice(startIdx, endIdx).join('\n');
        const normalizedBlock = normalize(block);
        const similarity = this.calculateSimilarity(normalizedSearch, normalizedBlock);
        if (similarity > bestScore && similarity > 0.7) {
          bestScore = similarity;
          best = {
            startIndex: this.charIndex(fileLines, startIdx),
            endIndex: -1,
            originalText: block,
            score: 1 - similarity,
            startLine: startIdx + 1,
          };
        }
        if (normalizedBlock.length > normalizedSearch.length * 1.5) break;
      }
    }
    return best;
  }

  private static calculateSimilarity(s1: string, s2: string): number {
    if (s1 === s2) return 1;
    if (Math.max(s1.length, s2.length) === 0) return 1;
    const bigrams = (s: string) => {
      const set = new Set<string>();
      for (let i = 0; i < s.length - 1; i++) set.add(s.substring(i, i + 2));
      return set;
    };
    const b1 = bigrams(s1);
    const b2 = bigrams(s2);
    if (b1.size + b2.size === 0) return 0;
    const inter = [...b1].filter((x) => b2.has(x)).length;
    return (2 * inter) / (b1.size + b2.size);
  }

  private static lineSimilarity(a: string, b: string): number {
    return this.calculateSimilarity(a.replace(/\s+/g, ''), b.replace(/\s+/g, ''));
  }

  private static charIndex(lines: string[], lineIndex: number): number {
    let index = 0;
    for (let i = 0; i < lineIndex; i++) index += lines[i].length + 1;
    return index;
  }
}