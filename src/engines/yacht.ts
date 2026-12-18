export type YachtCategory =
  | 'ones'
  | 'twos'
  | 'threes'
  | 'fours'
  | 'fives'
  | 'sixes'
  | 'choice'
  | 'fourOfAKind'
  | 'fullHouse'
  | 'smallStraight'
  | 'largeStraight'
  | 'yacht';

export const UPPER_CATEGORIES: { id: YachtCategory; label: string; hint: string }[] = [
  { id: 'ones', label: '에이스 (1)', hint: '1의 합계' },
  { id: 'twos', label: '듀스 (2)', hint: '2의 합계' },
  { id: 'threes', label: '트레이 (3)', hint: '3의 합계' },
  { id: 'fours', label: '포스 (4)', hint: '4의 합계' },
  { id: 'fives', label: '파이브 (5)', hint: '5의 합계' },
  { id: 'sixes', label: '식스 (6)', hint: '6의 합계' },
];

export const LOWER_CATEGORIES: { id: YachtCategory; label: string; hint: string }[] = [
  { id: 'choice', label: '초이스', hint: '모든 눈 합계' },
  { id: 'fourOfAKind', label: '포카드', hint: '같은 눈 4개 이상, 총합' },
  { id: 'fullHouse', label: '풀하우스', hint: '3개+2개 (또는 5개), 총합' },
  { id: 'smallStraight', label: 'S. 스트레이트', hint: '연속 4개 · 15점' },
  { id: 'largeStraight', label: 'L. 스트레이트', hint: '연속 5개 · 30점' },
  { id: 'yacht', label: '요트', hint: '같은 눈 5개 · 50점' },
];

export const ALL_CATEGORIES: YachtCategory[] = [
  ...UPPER_CATEGORIES.map((c) => c.id),
  ...LOWER_CATEGORIES.map((c) => c.id),
];

export type YachtScoreSheet = Partial<Record<YachtCategory, number>>;

export function rollDie(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export function calculateYachtScore(category: YachtCategory, dice: number[]): number {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  let sum = 0;
  for (const d of dice) {
    counts[d]++;
    sum += d;
  }
  const freq = counts.slice(1).filter((c) => c > 0).sort((a, b) => b - a);
  const uniq = new Set(dice);

  switch (category) {
    case 'ones':
      return counts[1] * 1;
    case 'twos':
      return counts[2] * 2;
    case 'threes':
      return counts[3] * 3;
    case 'fours':
      return counts[4] * 4;
    case 'fives':
      return counts[5] * 5;
    case 'sixes':
      return counts[6] * 6;
    case 'choice':
      return sum;
    case 'fourOfAKind':
      return freq[0] >= 4 ? sum : 0;
    case 'fullHouse':
      return (freq[0] === 3 && freq[1] === 2) || freq[0] === 5 ? sum : 0;
    case 'smallStraight': {
      const has = (arr: number[]) => arr.every((n) => uniq.has(n));
      return has([1, 2, 3, 4]) || has([2, 3, 4, 5]) || has([3, 4, 5, 6]) ? 15 : 0;
    }
    case 'largeStraight': {
      const has = (arr: number[]) => arr.every((n) => uniq.has(n));
      return has([1, 2, 3, 4, 5]) || has([2, 3, 4, 5, 6]) ? 30 : 0;
    }
    case 'yacht':
      return freq[0] === 5 ? 50 : 0;
  }
}

export function getUpperSum(sheet: YachtScoreSheet): number {
  return UPPER_CATEGORIES.reduce((acc, c) => acc + (sheet[c.id] ?? 0), 0);
}

export function getUpperBonus(sheet: YachtScoreSheet): number {
  return getUpperSum(sheet) >= 63 ? 35 : 0;
}

export function getTotalScore(sheet: YachtScoreSheet): number {
  const upper = getUpperSum(sheet);
  const bonus = upper >= 63 ? 35 : 0;
  const lower = LOWER_CATEGORIES.reduce((acc, c) => acc + (sheet[c.id] ?? 0), 0);
  return upper + bonus + lower;
}

export function chooseBotYachtLocks(dice: number[], sheet: YachtScoreSheet): boolean[] {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  dice.forEach((d) => counts[d]++);

  // Keep large straight or yacht immediately
  if (calculateYachtScore('yacht', dice) === 50 && sheet.yacht === undefined) {
    return [true, true, true, true, true];
  }
  if (calculateYachtScore('largeStraight', dice) === 30 && sheet.largeStraight === undefined) {
    return [true, true, true, true, true];
  }

  // Find most frequent face (prefer higher on tie)
  let bestFace = 1;
  let bestCount = 0;
  for (let f = 1; f <= 6; f++) {
    if (counts[f] > bestCount || (counts[f] === bestCount && f > bestFace)) {
      bestFace = f;
      bestCount = counts[f];
    }
  }

  if (bestCount >= 3) {
    return dice.map((d) => d === bestFace);
  }

  // Chase straight if 4 sequential unique values
  if (sheet.largeStraight === undefined || sheet.smallStraight === undefined) {
    const windows = [
      [1, 2, 3, 4],
      [2, 3, 4, 5],
      [3, 4, 5, 6],
    ];
    for (const w of windows) {
      if (w.every((n) => dice.includes(n))) {
        const used = new Set<number>();
        return dice.map((d) => {
          if (w.includes(d) && !used.has(d)) {
            used.add(d);
            return true;
          }
          return false;
        });
      }
    }
  }

  if (bestCount === 2) {
    return dice.map((d) => d === bestFace);
  }

  // Otherwise keep 5s and 6s
  return dice.map((d) => d >= 5);
}

export function chooseBotYachtCategory(dice: number[], sheet: YachtScoreSheet): YachtCategory | null {
  const open = ALL_CATEGORIES.filter((c) => sheet[c] === undefined);
  if (open.length === 0) return null;
  let bestCat = open[0];
  let bestWeight = -999;

  for (const cat of open) {
    const pts = calculateYachtScore(cat, dice);
    let weight = pts;
    // Slight preference to fill high-value specials when hit, and preserve yacht/choice when 0
    if (cat === 'yacht' && pts === 50) weight += 40;
    if (cat === 'largeStraight' && pts === 30) weight += 18;
    if (cat === 'choice' && pts < 22) weight -= 10;
    if (cat === 'yacht' && pts === 0) weight -= 12;
    if (cat === 'ones' && pts === 0) weight += 4;
    if (weight > bestWeight) {
      bestWeight = weight;
      bestCat = cat;
    }
  }
  return bestCat;
}
