// Reliable Synchronous Mandarin Audio Player:
// Statically imports pre-generated native Mandarin neural MP3 clips as data URIs
// so audio.play() runs synchronously inside click handlers (iPad Safari safe, zero 403s, works offline).

import { AUDIO_MAP } from '../data/audio/index.js';

let currentAudio = null;
let activePlayToken = 0;

export function stopSpeaking() {
  activePlayToken += 1;
  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.onplay = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function playAudioKey(audioKey, { rate = 1.0, fallbackText = '', onStart, onEnd } = {}) {
  stopSpeaking();
  const token = activePlayToken;

  const dataUri = audioKey ? AUDIO_MAP[audioKey] : null;
  if (!dataUri) {
    if (fallbackText) {
      return speakFreeText(fallbackText, { rate, onStart, onEnd });
    }
    onEnd?.();
    return false;
  }

  const audio = new Audio(dataUri);
  audio.playbackRate = rate;
  currentAudio = audio;

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (token === activePlayToken) {
      currentAudio = null;
      onEnd?.();
    }
  };

  audio.onplay = () => {
    if (token === activePlayToken) {
      onStart?.();
    }
  };

  audio.onended = finishOnce;
  audio.onerror = finishOnce;

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      finishOnce();
    });
  }

  return true;
}

// Plays an ordered sequence of { id, audioKey, text } items cleanly from start to finish
export function playAudioSequence(items, { rate = 1.0, pauseMs = 260, onItemStart, onComplete } = {}) {
  stopSpeaking();
  const sessionToken = activePlayToken;
  let index = 0;

  function step() {
    if (sessionToken !== activePlayToken) return;
    if (index >= items.length) {
      onComplete?.();
      return;
    }

    const item = items[index];
    index += 1;
    onItemStart?.(item.id);

    const dataUri = item.audioKey ? AUDIO_MAP[item.audioKey] : null;
    if (!dataUri) {
      setTimeout(() => {
        if (sessionToken === activePlayToken) step();
      }, pauseMs);
      return;
    }

    const audio = new Audio(dataUri);
    audio.playbackRate = rate;
    currentAudio = audio;

    let advanced = false;
    const advanceOnce = () => {
      if (advanced) return;
      advanced = true;
      if (sessionToken !== activePlayToken) return;
      currentAudio = null;
      setTimeout(() => {
        if (sessionToken === activePlayToken) {
          step();
        }
      }, pauseMs);
    };

    audio.onended = advanceOnce;
    audio.onerror = advanceOnce;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        advanceOnce();
      });
    }
  }

  step();
  return () => stopSpeaking();
}

// Fallback Web Speech API for custom user-authored paragraphs in Writing Journal
export function speakChinese(text, { rate = 0.92, onStart, onEnd } = {}) {
  return speakFreeText(text, { rate, onStart, onEnd });
}

function speakFreeText(text, { rate = 0.92, onStart, onEnd } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    onEnd?.();
    return false;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const zhVoice =
    voices.find((v) => /zh[-_]CN/i.test(v.lang)) ||
    voices.find((v) => /^zh/i.test(v.lang));
  if (zhVoice) utterance.voice = zhVoice;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  setTimeout(() => {
    window.speechSynthesis.speak(utterance);
  }, 40);

  return true;
}
