import assert from 'node:assert/strict';
import test from 'node:test';
import { maskChatProfanity, prepareChatText } from './chatFilter';

test('masks common Korean and English profanity, including symbols and spaces inserted inside words', () => {
  assert.equal(prepareChatText('  비속어 테스트: 시발, ㅅ.ㅂ, F.U.C.K  '), '비속어 테스트: **, *.*, *.*.*.*');
  assert.equal(maskChatProfanity('🎲 병 신, 씨발, ＳＨＩＴ'), '🎲 * *, **, ****');
});

test('preserves allowed Korean terms, longer English words and emoji', () => {
  assert.equal(maskChatProfanity('시발점에서 시작! classic, assignment, shitake 🎲'), '시발점에서 시작! classic, assignment, shitake 🎲');
  assert.equal(prepareChatText('   '), '');
  assert.equal(prepareChatText('조각'.repeat(80)).length, 120);
});
