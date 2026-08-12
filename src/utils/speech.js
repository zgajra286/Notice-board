export function speakText(text, lang = 'hi-IN', onStart, onEnd) {
  if (!('speechSynthesis' in window)) {
    alert('This browser does not support text-to-speech.');
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;

  if (onStart) utterance.onstart = onStart;
  if (onEnd) {
    utterance.onend = onEnd;
    utterance.onerror = onEnd;
  }

  window.speechSynthesis.speak(utterance);
}
