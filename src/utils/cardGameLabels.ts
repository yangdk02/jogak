const cardTerms: Record<string, string> = {
  페어: '두 장',
  트리플: '세 장',
  포카드: '네 장',
  풀하우스: '세 장 + 두 장',
  스트레이트: '연속패',
  연페어: '연속 짝패',
  소조커: '흑백 조커',
  대조커: '색깔 조커',
};

// Saved matches also use these labels. Translate at display time so older clients
// can continue to recognize the original action and evaluate the same state.
export function displayCardPlay(label: string, bidding = false): string {
  if (label === '패스') return bidding ? '입찰 안 함' : '넘기기';
  return label.replace(/연페어|페어|트리플(?!\+1)|포카드|풀하우스|스트레이트|소조커|대조커/g, (term) => cardTerms[term]);
}
