import { DEFAULT_PROFILE, DEFAULT_SETTINGS, INITIAL_HISTORY } from '../data/seed';
import { MatchRecord, UserProfile, UserSettings } from '../types/game';

const KEYS = {
  profile: 'jogak_profile_v1',
  settings: 'jogak_settings_v1',
  history: 'jogak_history_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadProfile(): UserProfile {
  const saved = safeRead<Partial<UserProfile>>(KEYS.profile, {});
  const migratedNickname =
    saved.nickname === '픽셀조각' ? DEFAULT_PROFILE.nickname : saved.nickname;
  return {
    ...DEFAULT_PROFILE,
    ...saved,
    nickname: migratedNickname || DEFAULT_PROFILE.nickname,
    id: 'me',
    stats: {
      daifugo: { ...DEFAULT_PROFILE.stats.daifugo, ...saved.stats?.daifugo },
      doudizhu: { ...DEFAULT_PROFILE.stats.doudizhu, ...saved.stats?.doudizhu },
      yacht: { ...DEFAULT_PROFILE.stats.yacht, ...saved.stats?.yacht },
    },
  };
}

export function saveProfile(profile: UserProfile) {
  safeWrite(KEYS.profile, profile);
}

export function loadSettings(): UserSettings {
  const saved = safeRead<Partial<UserSettings>>(KEYS.settings, {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: UserSettings) {
  safeWrite(KEYS.settings, settings);
}

export function loadHistory(): MatchRecord[] {
  const saved = safeRead<MatchRecord[] | null>(KEYS.history, null);
  return Array.isArray(saved) ? saved : INITIAL_HISTORY;
}

export function saveHistory(history: MatchRecord[]) {
  safeWrite(KEYS.history, history.slice(0, 30));
}
