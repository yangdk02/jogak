const cardTerms: Record<string, string> = {
  소조커: '흑백 조커',
  대조커: '색깔 조커',
};

// Saved matches also use these labels. Translate at display time so older clients
// can continue to recognize the original action and evaluate the same state.
export function displayCardPlay(label: string, bidding = false): string {
  if (label === '패스') return bidding ? '입찰 안 함' : '넘기기';
  return label.replace(/소조커|대조커/g, (term) => cardTerms[term]);
}
