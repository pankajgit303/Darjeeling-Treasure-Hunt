import { useCallback } from 'react';
import { useQuestStore } from '../store/questStore';
import { AdventureMode, DifficultyLevel, LanguageCode } from '../types/quest';
import {
  normalizeLanguage,
  translate,
  translateAdventureMode,
  translateDifficulty,
  TranslationKey,
} from './translations';

export function useTranslation() {
  const playerLang = useQuestStore((s) => s.player?.language);
  const preferredLang = useQuestStore((s) => s.preferredLanguage);
  const language: LanguageCode = normalizeLanguage(playerLang || preferredLang || 'en');

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(language, key, vars),
    [language]
  );

  const tDiff = useCallback(
    (difficulty: DifficultyLevel) => translateDifficulty(language, difficulty),
    [language]
  );

  const tMode = useCallback(
    (mode: AdventureMode, short = false) => translateAdventureMode(language, mode, short),
    [language]
  );

  return { language, t, tDiff, tMode };
}
