export function resolveSpeechLanguage(preferredLanguage?:string, deviceLanguage?:string):string {
  const language = String(preferredLanguage || "").trim().toLowerCase();
  const languageMap:Record<string,string> = { english:"en-IN", malayalam:"ml-IN", hindi:"hi-IN", tamil:"ta-IN", arabic:"ar-SA", spanish:"es-ES", french:"fr-FR", german:"de-DE" };
  return languageMap[language] || (language.includes("-") ? language : deviceLanguage || "en-US");
}

type SpeechRecognitionResultEventLike = { results: ArrayLike<ArrayLike<{transcript:string}>> };
type SpeechRecognitionLike = { lang:string; interimResults:boolean; maxAlternatives:number; onresult:((event:SpeechRecognitionResultEventLike)=>void)|null; onerror:((event:any)=>void)|null; onend:(()=>void)|null; start:()=>void; stop:()=>void };
export function startVoiceCapture(onText:(text:string)=>void, onError:(message:string)=>void, onEnd:()=>void, preferredLanguage?:string):()=>void {
  const w = window as any;
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) { onError("Speech recognition is not supported in this browser or Android WebView. You can still use Listen for spoken responses."); return () => {}; }
  const recognition: SpeechRecognitionLike = new Recognition();
  recognition.lang = resolveSpeechLanguage(preferredLanguage, navigator.language);
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = event => { const text = event.results?.[0]?.[0]?.transcript || ""; if (text.trim()) onText(text.trim()); };
  recognition.onerror = event => onError(event?.error === "not-allowed" ? "Microphone permission was denied." : `Voice input failed: ${event?.error || "unknown error"}.`);
  recognition.onend = onEnd;
  try { recognition.start(); } catch { onError("Voice capture could not start. Try again."); }
  return () => { try { recognition.stop(); } catch { /* already stopped */ } };
}
