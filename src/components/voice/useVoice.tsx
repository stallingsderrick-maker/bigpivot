"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Browser speech: SpeechRecognition (Chrome/Edge: sends audio to the browser vendor's
// speech service) for listening, speechSynthesis for talking back. No extra keys needed.
type Alt = { transcript: string };
type Result = ArrayLike<Alt> & { isFinal: boolean };
type RecEvent = { resultIndex: number; results: ArrayLike<Result> };
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: RecEvent) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
};
type RecCtor = new () => Recognition;

function recognitionCtor(): RecCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useDictation(opts: { onFinal: (text: string) => void; onInterim?: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  // Only rendered after the user opens a panel (client side), so reading window here is safe
  const [supported] = useState(() => !!recognitionCtor());
  const rec = useRef<Recognition | null>(null);
  const handlers = useRef(opts);
  useEffect(() => { handlers.current = opts; });

  const stop = useCallback(() => { rec.current?.stop(); }, []);
  const start = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) { setError("Voice needs Chrome or Edge."); return; }
    rec.current?.abort();
    const r = new Ctor();
    r.lang = "en-US";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      handlers.current.onInterim?.((finalText + interim).trim());
    };
    r.onerror = (e) => { if (e.error !== "no-speech" && e.error !== "aborted") setError(e.error === "not-allowed" ? "Allow microphone access in your browser to talk." : `Mic error: ${e.error}`); };
    r.onend = () => { setListening(false); if (finalText.trim()) handlers.current.onFinal(finalText.trim()); };
    rec.current = r;
    setError("");
    setListening(true);
    r.start();
  }, []);
  useEffect(() => () => rec.current?.abort(), []);
  return { supported, listening, start, stop, error };
}

// Turn a markdown reply into something pleasant to hear.
export function speakable(md: string) {
  const lines = md.split("\n").filter((l) => !/^\s*_?Demo brain/.test(l));
  const hasTable = lines.some((l) => /^\s*\|/.test(l));
  const text = lines
    .filter((l) => !/^\s*\|/.test(l))
    .join(". ")
    .replace(/\*\*|__|`|#+\s/g, "")
    .replace(/(^|\s)_([^_]+)_/g, "$1$2")
    .replace(/https?:\/\/\S+/g, "the link on screen")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[🔴🟠🔵✅⚠️🏅🎁💵🏢☕🔥⚡⏰🏆]/gu, "")
    .replace(/\s*\.\s*\./g, ".")
    .replace(/\s+/g, " ")
    .trim();
  return hasTable ? `${text} I've put the numbers in a table on screen.` : text;
}

export function useSpeaker() {
  const [speaking, setSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const cancel = useCallback(() => { if (supported) window.speechSynthesis.cancel(); setSpeaking(false); }, [supported]);
  const speak = useCallback((text: string, onDone?: () => void) => {
    if (!supported || !text) { onDone?.(); return; }
    const synth = window.speechSynthesis;
    synth.cancel();
    // Chrome cuts off long utterances, so speak sentence by sentence.
    const parts = text.match(/[^.!?]+[.!?]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
    const voice = synth.getVoices().find((v) => /en-US/i.test(v.lang) && /Google|Natural|Aria|Jenny|Samantha/i.test(v.name)) ?? synth.getVoices().find((v) => /en-US/i.test(v.lang));
    setSpeaking(true);
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p);
      if (voice) u.voice = voice;
      u.rate = 1.03;
      if (i === parts.length - 1) {
        u.onend = () => { setSpeaking(false); onDone?.(); };
        u.onerror = () => { setSpeaking(false); onDone?.(); };
      }
      synth.speak(u);
    });
  }, [supported]);
  useEffect(() => () => { if (supported) window.speechSynthesis.cancel(); }, [supported]);
  return { supported, speaking, speak, cancel };
}
