import { publicPath } from "@/lib/browser/visitor";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ExhibitEntity, Locale } from "@/types/platform";
import scripts from "./narration.json";

const recordedScripts: Partial<Record<string, Record<Locale, string>>> = scripts;

export function useMuseumNarration(locale: Locale) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const cancelPlayback = useRef<(() => void) | null>(null);
  const [subtitleText, setSubtitleText] = useState("");
  const [guideSpeaking, setGuideSpeaking] = useState(false);

  const cancel = useCallback(() => {
    cancelPlayback.current?.();
    cancelPlayback.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const stop = useCallback(() => {
    cancel();
    setGuideSpeaking(false);
    setSubtitleText("");
  }, [cancel]);

  const narrate = useCallback((exhibit: ExhibitEntity, onFinished?: () => void) => {
    cancel();
    const script = recordedScripts[exhibit.id]?.[locale];
    const title = locale === "kz" ? exhibit.title_kz : exhibit.title_ru;
    const description = locale === "kz" ? exhibit.description_kz : exhibit.description_ru;
    const text = script ?? `${title}. ${description}`;
    const audio = audioRef.current;
    let active = true;
    let fallbackStarted = false;
    let browserSpeech: SpeechSynthesis | undefined;
    let readingTimer: number | undefined;

    cancelPlayback.current = () => {
      active = false;
      window.clearTimeout(readingTimer);
      if (audio) {
        audio.onended = null;
        audio.onerror = null;
        audio.pause();
      }
      browserSpeech?.cancel();
    };

    const finish = () => {
      if (!active) return;
      cancel();
      setGuideSpeaking(false);
      onFinished?.();
    };

    const showText = () => {
      if (!active) return;
      setGuideSpeaking(false);
      if (onFinished) {
        const readingTime = Math.max(4500, text.split(/\s+/).length * 350);
        readingTimer = window.setTimeout(finish, readingTime);
      }
    };

    const fallback = () => {
      if (!active || fallbackStarted) return;
      fallbackStarted = true;
      const lang = locale === "kz" ? "kk-KZ" : "ru-RU";
      const synth = window.speechSynthesis;
      const voice = synth?.getVoices().find((option) => option.lang.split(/[-_]/)[0] === lang.slice(0, 2));
      if (!voice) {
        showText();
        return;
      }

      browserSpeech = synth;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.voice = voice;
      utterance.rate = 0.92;
      utterance.onend = finish;
      utterance.onerror = showText;
      synth.speak(utterance);
    };

    setSubtitleText(text);
    setGuideSpeaking(true);
    if (script && audio) {
      audio.src = publicPath(`/audio/museum/${exhibit.id}-${locale}.mp3`);
      audio.onended = finish;
      audio.onerror = fallback;
      // Non-fatal when media playback is unavailable on the device.
      audio.play().catch(fallback);
    } else {
      fallback();
    }
  }, [locale, cancel]);

  return { audioRef, guideSpeaking, narrate, stop, subtitleText };
}
