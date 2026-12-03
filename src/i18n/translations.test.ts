import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACHIEVEMENT_BADGES,
  DARJEELING_LOCATIONS,
  FESTIVAL_REWARDS,
} from '../data/darjeelingLocations';
import {
  LOCATION_TRANSLATIONS,
  getLocalizedCulturalHighlight,
  getLocalizedHint,
  getLocalizedHistorySummary,
  getLocalizedRiddle,
} from './locationTranslations';
import {
  BADGE_TRANSLATIONS,
  REWARD_TRANSLATIONS,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  TranslationKey,
  normalizeLanguage,
  translate,
  translateAdventureMode,
  translateDifficulty,
} from './translations';

test('all 4 supported languages share identical translation keys with non-empty text', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  assert.ok(enKeys.length > 100);

  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = TRANSLATIONS[lang];
    const keys = Object.keys(dict).sort();
    assert.deepEqual(keys, enKeys, `Language ${lang} keys must match EN exactly`);
    for (const key of enKeys) {
      const val = dict[key as TranslationKey];
      assert.equal(typeof val, 'string');
      assert.ok(val.trim().length > 0, `Translation ${lang}.${key} must not be empty`);
    }
  }
});

test('interpolation preserves placeholders and replaces variables cleanly across all languages', () => {
  const placeholderRegex = /\{\{(\w+)\}\}/g;
  const enKeys = Object.keys(TRANSLATIONS.en) as TranslationKey[];

  for (const key of enKeys) {
    const enTokens = Array.from(TRANSLATIONS.en[key].matchAll(placeholderRegex))
      .map((m) => m[1])
      .sort();
    for (const lang of SUPPORTED_LANGUAGES) {
      const langTokens = Array.from(TRANSLATIONS[lang][key].matchAll(placeholderRegex))
        .map((m) => m[1])
        .sort();
      assert.deepEqual(
        langTokens,
        enTokens,
        `Placeholder tokens mismatch for ${lang}.${key}`
      );
    }
  }

  for (const lang of SUPPORTED_LANGUAGES) {
    const formatted = translate(lang, 'riddle.clueCost', { num: 2, cost: 10 });
    assert.ok(formatted.includes('2'));
    assert.ok(formatted.includes('10'));
    assert.ok(!formatted.includes('{{'));
  }
});

test('normalizeLanguage falls back safely to en for invalid codes', () => {
  assert.equal(normalizeLanguage('en'), 'en');
  assert.equal(normalizeLanguage('bn'), 'bn');
  assert.equal(normalizeLanguage('hi'), 'hi');
  assert.equal(normalizeLanguage('ne'), 'ne');
  assert.equal(normalizeLanguage('fr'), 'en');
  assert.equal(normalizeLanguage(null), 'en');
  assert.equal(normalizeLanguage(undefined), 'en');
});

test('difficulty and adventure mode translators return localized strings for all 4 languages', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    assert.ok(translateDifficulty(lang, 'Easy').trim().length > 0);
    assert.ok(translateDifficulty(lang, 'Hard').trim().length > 0);
    assert.ok(translateDifficulty(lang, 'Extreme').trim().length > 0);
    assert.ok(translateAdventureMode(lang, 'Solo Adventure').trim().length > 0);
    assert.ok(translateAdventureMode(lang, 'Team Adventure', true).trim().length > 0);
    assert.ok(translateAdventureMode(lang, 'Expedition Challenge').trim().length > 0);
  }
  assert.notEqual(translate('bn', 'nav.home'), translate('en', 'nav.home'));
  assert.notEqual(translate('hi', 'nav.home'), translate('en', 'nav.home'));
  assert.notEqual(translate('ne', 'nav.home'), translate('en', 'nav.home'));
});

test('all 6 badges and 4 festival rewards have localized copy in all 4 languages', () => {
  for (const lang of SUPPORTED_LANGUAGES) {
    for (const badge of ACHIEVEMENT_BADGES) {
      const entry = BADGE_TRANSLATIONS[lang]?.[badge.id];
      assert.ok(entry?.title?.trim().length, `Missing badge title ${lang}.${badge.id}`);
      assert.ok(entry?.description?.trim().length, `Missing badge desc ${lang}.${badge.id}`);
    }
    for (const reward of FESTIVAL_REWARDS) {
      const entry = REWARD_TRANSLATIONS[lang]?.[reward.id];
      assert.ok(entry?.tier?.trim().length, `Missing reward tier ${lang}.${reward.id}`);
      assert.ok(entry?.title?.trim().length, `Missing reward title ${lang}.${reward.id}`);
      assert.ok(entry?.description?.trim().length, `Missing reward desc ${lang}.${reward.id}`);
    }
  }
});

test('all 20 default Darjeeling destinations have BN, HI, NE riddles, 3 clues, and history summaries', () => {
  for (const loc of DARJEELING_LOCATIONS) {
    for (const lang of ['bn', 'hi', 'ne'] as const) {
      const entry = LOCATION_TRANSLATIONS[lang][loc.id];
      assert.ok(entry, `Missing ${lang} translation for ${loc.id}`);
      assert.ok(getLocalizedRiddle(loc, 'Hard', lang).trim().length > 10);
      assert.equal(entry.hints.length, 3);
      for (let i = 0; i < 3; i++) {
        assert.ok(getLocalizedHint(loc, i, lang).trim().length > 5);
      }
      assert.ok(getLocalizedHistorySummary(loc, lang).trim().length > 10);
      assert.ok(getLocalizedCulturalHighlight(loc, lang).trim().length > 5);
    }
  }
});
