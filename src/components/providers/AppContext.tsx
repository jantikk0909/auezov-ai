"use client";

import { isVisitor } from "@/lib/browser/visitor";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from "react";
import { Locale, UserRole } from "@/types/platform";
import { UI_DICT } from "@/lib/i18n/dictionaries";

export interface ClientUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  xp: number;
  level: string;
}

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (key: string) => string;
  liteMode: boolean;
  setLiteMode: (v: boolean) => void;
  a11yMode: boolean;
  setA11yMode: (v: boolean) => void;
  boardMode: boolean;
  setBoardMode: (v: boolean) => void;
  kuiPlaying: boolean;
  toggleKui: () => void;
  kuiVolume: number;
  setKuiVolume: (vol: number) => void;
  user: ClientUser | null;
  refreshUser: () => Promise<void>;
  defenseModalOpen: boolean;
  setDefenseModalOpen: (v: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

// Пентатоническая партитура традиционного шынгыстауского қоңыр күй (D-G строй домбры)
const DOMBRA_NOTES = [
  { lead: 293.66, drone: 146.83, dur: 0.45 }, // D4 + D3
  { lead: 329.63, drone: 146.83, dur: 0.35 }, // E4
  { lead: 392.0, drone: 196.0, dur: 0.55 },   // G4 + G3
  { lead: 440.0, drone: 196.0, dur: 0.4 },    // A4
  { lead: 392.0, drone: 146.83, dur: 0.35 },  // G4
  { lead: 329.63, drone: 146.83, dur: 0.45 }, // E4
  { lead: 293.66, drone: 146.83, dur: 0.7 },  // D4
  { lead: 261.63, drone: 146.83, dur: 0.4 },  // C4
  { lead: 293.66, drone: 196.0, dur: 0.85 }   // D4 cadence
];

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("kz");
  const [liteMode, setLiteModeState] = useState(false);
  const [a11yMode, setA11yModeState] = useState(false);
  const [boardMode, setBoardModeState] = useState(false);
  const [kuiPlaying, setKuiPlaying] = useState(false);
  const [kuiVolume, setKuiVolumeState] = useState(0.35);
  const [user, setUser] = useState<ClientUser | null>(null);
  const [defenseModalOpen, setDefenseModalOpen] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const kuiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volumeRef = useRef(0.35);
  const stepIdxRef = useRef(0);

  const refreshUser = useCallback(async () => {
    if (isVisitor) return;
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    try {
      const savedLoc = localStorage.getItem("auezov_locale") as Locale | null;
      if (savedLoc === "kz" || savedLoc === "ru") setLocaleState(savedLoc);
      if (localStorage.getItem("auezov_lite") === "1") setLiteModeState(true);
      if (localStorage.getItem("auezov_a11y") === "1") setA11yModeState(true);
      if (localStorage.getItem("auezov_board") === "1") setBoardModeState(true);
      const savedVol = localStorage.getItem("auezov_kui_vol");
      if (savedVol !== null) {
        const parsed = Math.max(0, Math.min(1, Number(savedVol)));
        setKuiVolumeState(parsed);
        volumeRef.current = parsed;
      }
    } catch {
      // ignore storage errors
    }
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale === "kz" ? "kk" : "ru";
    html.setAttribute("data-lite", liteMode ? "true" : "false");
    html.setAttribute("data-a11y", a11yMode ? "true" : "false");
    html.setAttribute("data-board", boardMode ? "true" : "false");
  }, [locale, liteMode, a11yMode, boardMode]);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
    try {
      localStorage.setItem("auezov_locale", loc);
    } catch {}
  };

  const setLiteMode = (v: boolean) => {
    setLiteModeState(v);
    try {
      localStorage.setItem("auezov_lite", v ? "1" : "0");
    } catch {}
  };

  const setA11yMode = (v: boolean) => {
    setA11yModeState(v);
    try {
      localStorage.setItem("auezov_a11y", v ? "1" : "0");
    } catch {}
  };

  const setBoardMode = (v: boolean) => {
    setBoardModeState(v);
    try {
      localStorage.setItem("auezov_board", v ? "1" : "0");
    } catch {}
  };

  const pluckString = useCallback((ctx: AudioContext, freq: number, gainPeak: number, duration: number) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // Тёплый деревянный тембр домбры (треугольная + обертон с резонансом корпуса)
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = "sawtooth";
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.18;

    osc.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  }, []);

  const scheduleNextKuiNote = useCallback(() => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    const item = DOMBRA_NOTES[stepIdxRef.current % DOMBRA_NOTES.length];
    stepIdxRef.current += 1;

    const vol = volumeRef.current * 0.22;
    if (vol > 0.002) {
      pluckString(ctx, item.lead, vol, item.dur * 1.35);
      pluckString(ctx, item.drone, vol * 0.65, item.dur * 1.5);
    }

    kuiTimerRef.current = setTimeout(scheduleNextKuiNote, item.dur * 1000);
  }, [pluckString]);

  const toggleKui = useCallback(() => {
    setKuiPlaying((prev) => {
      const next = !prev;
      if (next) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        if (audioCtxRef.current.state === "suspended") {
          audioCtxRef.current.resume();
        }
        scheduleNextKuiNote();
      } else {
        if (kuiTimerRef.current) {
          clearTimeout(kuiTimerRef.current);
          kuiTimerRef.current = null;
        }
      }
      try {
        localStorage.setItem("auezov_kui_on", next ? "1" : "0");
      } catch {}
      return next;
    });
  }, [scheduleNextKuiNote]);

  const setKuiVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setKuiVolumeState(clamped);
    volumeRef.current = clamped;
    try {
      localStorage.setItem("auezov_kui_vol", String(clamped));
    } catch {}
  };

  useEffect(() => {
    return () => {
      if (kuiTimerRef.current) clearTimeout(kuiTimerRef.current);
    };
  }, []);

  const t = useCallback(
    (key: string) => UI_DICT[locale][key] || key,
    [locale]
  );

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t,
        liteMode,
        setLiteMode,
        a11yMode,
        setA11yMode,
        boardMode,
        setBoardMode,
        kuiPlaying,
        toggleKui,
        kuiVolume,
        setKuiVolume,
        user,
        refreshUser,
        defenseModalOpen,
        setDefenseModalOpen
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
