const koreanTerms = [
  '씨발', '시발', '씨팔', '시팔', '쌍년', '쌍놈', '병신', '개새끼', '개쌔끼', '씹새끼', '씹년',
  'ㅅㅂ', 'ㅆㅂ', 'ㅂㅅ', 'ㅈㄹ', '지랄', '좆', '좃', '존나', '존내', '느금마', '미친놈', '미친년', '썅',
];
const englishTerms = ['fuck', 'fucks', 'fucked', 'fucker', 'fucking', 'shit', 'shits', 'shitty', 'bitch', 'bitches', 'bastard', 'asshole', 'motherfucker'];
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const terms = [
  ...koreanTerms.map((term) => ({ term: normalize(term), wholeWord: false })),
  ...englishTerms.map((term) => ({ term, wholeWord: true })),
];
const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
const asciiWordChar = /[A-Za-z0-9]/;
const allowedKorean = ['시발점', '시발역', '시발지'];

export function maskChatProfanity(text: string): string {
  const segments = [...segmenter.segment(text)];
  const positions: number[] = [];
  const condensed = segments.map(({ segment }, index) => {
    const clean = normalize(segment);
    for (let i = 0; i < clean.length; i++) positions.push(index);
    return clean;
  }).join('');
  const masked = new Set<number>();

  for (const { term, wholeWord } of terms) {
    for (let offset = condensed.indexOf(term); offset !== -1; offset = condensed.indexOf(term, offset + term.length)) {
      const start = segments[positions[offset]].index;
      const end = segments[positions[offset + term.length - 1] + 1]?.index ?? text.length;
      if (wholeWord && (asciiWordChar.test(text.charAt(start - 1)) || asciiWordChar.test(text.charAt(end)))) continue;
      if (term === '시발' && allowedKorean.some((word) => text.startsWith(word, start))) continue;
      for (let i = offset; i < offset + term.length; i++) masked.add(positions[i]);
    }
  }
  return masked.size ? segments.map(({ segment }, index) => masked.has(index) ? '*' : segment).join('') : text;
}

// Use at the write boundary for every user chat channel, including future whispers.
export function prepareChatText(text: string): string {
  return maskChatProfanity(text.trim().slice(0, 120));
}
