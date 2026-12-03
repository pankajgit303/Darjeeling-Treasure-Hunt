import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, X } from 'lucide-react';
import { translate } from '../i18n/translations';
import { useTranslation } from '../i18n/useTranslation';
import { useQuestStore } from '../store/questStore';
import { LanguageCode } from '../types/quest';
import { normalizeDifficulty } from '../utils/questLogic';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
  retryPrompt?: string;
}

const ASSISTANT_LOGO_SRC = '/assets/aistudio/Screenshot_2026-12-03_171820_85f9718d.png';

const AssistantLogo: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <span
    className={`inline-flex items-center justify-center rounded-full bg-white overflow-hidden ${className}`}
  >
    <img
      src={ASSISTANT_LOGO_SRC}
      alt="Cloudspire AI Bot"
      className="w-full h-full object-contain p-1 select-none"
      draggable={false}
    />
  </span>
);

export const QuestBotWidget: React.FC = () => {
  const { language, t } = useTranslation();
  const {
    questBotOpen,
    setQuestBotOpen,
    locations,
    selectedLocationId,
    activeRiddle,
    solvedRiddleIds,
    stamps,
    player,
    playerCoords,
    preferredDifficulty,
    preferredLanguage,
    updateAdventureSettings,
    completeDailyChallenge,
  } = useQuestStore();

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const activeLanguage: LanguageCode = player?.language || preferredLanguage || language || 'en';
  const welcomeText = translate(activeLanguage, 'bot.welcome');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'assistant', text: welcomeText },
  ]);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const activeDifficulty = normalizeDifficulty(player?.difficulty || preferredDifficulty || 'Hard');
  const selectedLocation = locations.find((l) => l.id === selectedLocationId) || locations[0];
  const isLocationUnlocked = Boolean(
    selectedLocation &&
      (stamps.some((s) => s.locationId === selectedLocation.id) ||
        solvedRiddleIds.includes(selectedLocation.id))
  );

  useEffect(() => {
    if (!questBotOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuestBotOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [questBotOpen, setQuestBotOpen]);

  useEffect(() => {
    if (!questBotOpen || !scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
  }, [questBotOpen, messages, sending]);

  const sendMessage = async (textToSend: string, isRetry = false) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const priorCleanMessages = messages.filter((m) => !m.isError && !m.retryPrompt);
    const historyToSend = priorCleanMessages
      .slice(1) // omit static initial welcome greeting
      .slice(-8)
      .map(({ role, text }) => ({ role, text }));

    if (isRetry && historyToSend.length > 0 && historyToSend[historyToSend.length - 1].role === 'user' && historyToSend[historyToSend.length - 1].text === clean) {
      historyToSend.pop();
    }

    const baseMessages = isRetry
      ? priorCleanMessages
      : [...priorCleanMessages, { role: 'user' as const, text: clean }];
    setMessages(baseMessages);
    if (!isRetry) {
      setInput('');
    }
    setSending(true);

    try {
      const activeRiddleForLocation =
        activeRiddle && activeRiddle.locationId === selectedLocationId ? activeRiddle : null;

      const res = await fetch('/api/questbot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          language: activeLanguage,
          activeLocationId: selectedLocationId,
          isUnlocked: isLocationUnlocked,
          unlockedCount: stamps.length,
          difficulty: activeDifficulty,
          activeRiddlePrompt: activeRiddleForLocation?.prompt || '',
          hintsRevealed: activeRiddleForLocation?.hintsRevealed || [],
          playerCoords,
          history: historyToSend,
        }),
      });
      const rawText = await res.text();
      let data: { reply?: string; error?: string; retryable?: boolean } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as typeof data) : {};
      } catch {
        data = {};
      }
      if (!res.ok) {
        const fallbackText =
          res.status === 404
            ? 'Cloudspire AI Guide endpoint (/api/questbot/chat) was not found (HTTP 404). Ensure the backend server is running.'
            : `Cloudspire AI Guide is temporarily unreachable (HTTP ${res.status}).`;
        setMessages([
          ...baseMessages,
          {
            role: 'assistant',
            text: data.error || fallbackText,
            isError: true,
            retryPrompt: data.retryable === false ? undefined : clean,
          },
        ]);
      } else {
        setMessages([
          ...baseMessages,
          {
            role: 'assistant',
            text: data.reply || 'I received an empty response. Please try asking again.',
          },
        ]);
        completeDailyChallenge('questbot');
      }
    } catch {
      setMessages([
        ...baseMessages,
        {
          role: 'assistant',
          text: 'Connection interrupted reaching Cloudspire AI Guide. Please retry in a moment.',
          isError: true,
          retryPrompt: clean,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const quickChips = isLocationUnlocked
    ? [
        t('bot.chipAbout', { name: selectedLocation?.name || t('common.mystery') }),
        t('bot.chipWeather'),
        t('bot.chipVerify'),
      ]
    : [t('bot.chipClue'), t('bot.chipHeritage'), t('bot.chipVerify')];

  return (
    <>
      {questBotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-2.5 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('bot.title')}
          onClick={() => setQuestBotOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[#FFB800]/45 bg-[#F5F1E8] dark:bg-[#0B1416] shadow-2xl overflow-hidden flex flex-col max-h-[86dvh] transition-all duration-200"
          >
            <div className="px-4 py-3.5 bg-[#102E2A] text-[#F5F1E8] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                  <AssistantLogo className="w-9 h-9" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{t('bot.title')}</p>
                  <p className="text-[11px] text-[#F5F1E8]/75 truncate">
                    {selectedLocation
                      ? isLocationUnlocked
                        ? t('bot.subtitleUnlocked', { name: selectedLocation.name })
                        : t('bot.subtitleMystery', { order: selectedLocation.order })
                      : t('bot.subtitleDefault')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <label htmlFor="questbot-lang" className="sr-only">
                  {t('settings.languageLabel')}
                </label>
                <select
                  id="questbot-lang"
                  value={activeLanguage}
                  onChange={(e) =>
                    updateAdventureSettings(
                      player?.adventureMode || 'Expedition Challenge',
                      player?.difficulty || preferredDifficulty || 'Hard',
                      e.target.value as LanguageCode
                    )
                  }
                  className="bg-[#030712]/60 text-[#F5F1E8] text-xs px-2 py-1 rounded border border-white/15"
                >
                  <option value="en">EN</option>
                  <option value="bn">বাংলা</option>
                  <option value="hi">हिन्दी</option>
                  <option value="ne">नेपाली</option>
                </select>
                <button
                  type="button"
                  onClick={() => setMessages([{ role: 'assistant', text: welcomeText }])}
                  disabled={sending || messages.length <= 1}
                  title={t('bot.resetAria')}
                  aria-label={t('bot.resetAria')}
                  className="p-1.5 rounded-lg hover:bg-white/10 disabled:opacity-40 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setQuestBotOpen(false)}
                  aria-label={t('bot.closeAria')}
                  className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={scrollContainerRef}
              className="p-3.5 sm:p-4 flex-1 min-h-[180px] sm:min-h-[260px] max-h-[50dvh] sm:max-h-[420px] overflow-y-auto space-y-3 text-xs sm:text-sm"
            >
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl max-w-[88%] leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-auto bg-[#102E2A] text-[#F5F1E8]'
                      : m.isError || m.retryPrompt
                        ? 'mr-auto bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/25'
                        : 'mr-auto bg-white dark:bg-[#102E2A]/45 text-[#030712] dark:text-[#F5F1E8] border border-[#102E2A]/10 dark:border-white/10'
                  }`}
                >
                  <p className="whitespace-pre-wrap">
                    {idx === 0 && m.role === 'assistant' && !m.isError ? welcomeText : m.text}
                  </p>
                  {m.retryPrompt && (
                    <button
                      type="button"
                      onClick={() => void sendMessage(m.retryPrompt!, true)}
                      disabled={sending}
                      className="mt-2 px-2.5 py-1 rounded-md bg-red-500 text-white text-[11px] font-semibold hover:bg-red-600 disabled:opacity-50"
                    >
                      {t('common.retry')}
                    </button>
                  )}
                </div>
              ))}
              {sending && (
                <div className="mr-auto p-3 rounded-xl bg-white/80 dark:bg-white/5 text-xs text-[#FFB800] font-medium animate-pulse">
                  {t('bot.thinking')}
                </div>
              )}
            </div>

            <div className="px-4 pb-2.5 flex flex-wrap gap-1.5 shrink-0">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(chip)}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#102E2A]/10 dark:bg-white/10 hover:bg-[#FFB800]/20 disabled:opacity-50 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-3.5 border-t border-[#102E2A]/15 dark:border-white/10 flex gap-2 shrink-0"
            >
              <label htmlFor="questbot-input" className="sr-only">
                {t('bot.placeholder')}
              </label>
              <input
                id="questbot-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('bot.placeholder')}
                className="flex-1 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm border border-[#102E2A]/20 dark:border-white/15 bg-white dark:bg-[#030712] focus:outline-none focus:ring-1 focus:ring-[#FFB800]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label={t('bot.sendAria')}
                className="px-3.5 py-2.5 rounded-lg bg-[#FFB800] text-[#030712] hover:bg-[#e5a600] disabled:opacity-50 font-semibold inline-flex items-center justify-center"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {!questBotOpen && (
        <div className="fixed bottom-[4.5rem] sm:bottom-20 right-3 sm:right-6 z-40">
          <button
            type="button"
            onClick={() => setQuestBotOpen(true)}
            aria-label={t('bot.openAria')}
            title={t('bot.openAria')}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white shadow-2xl ring-2 ring-[#FFB800]/75 hover:ring-[#FFB800] flex items-center justify-center hover:scale-105 transition-all overflow-hidden"
          >
            <AssistantLogo className="w-full h-full" />
          </button>
        </div>
      )}
    </>
  );
};
