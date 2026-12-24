// The reader's language, and a rough guess at what language a post is in.
// The guess only decides whether to offer "Translate"; the real detection
// happens when it's translated.

/** Offered in Settings. A browser set to anything else still works. */
export const LANGUAGES = [
  "en", "ar", "zh", "nl", "fr", "de", "ha", "hi", "ig", "it", "ja", "ko", "pcm", "pl", "pt", "ru", "es", "sw", "tr", "tw", "uk", "yo", "zu",
];

export function languageName(code: string): string {
  if (code === "pcm") return "Nigerian Pidgin";
  try {
    return new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }).of(code) ?? "another language";
  } catch {
    return "another language";
  }
}

const SCRIPTS: [RegExp, string][] = [
  [/[\u3040-\u30ff]/, "ja"],
  [/[\uac00-\ud7af]/, "ko"],
  [/[\u4e00-\u9fff]/, "zh"],
  [/[\u0600-\u06ff]/, "ar"],
  [/[\u0900-\u097f]/, "hi"],
  [/[\u1200-\u137f]/, "am"],
  [/[іїєґ]/i, "uk"],
  [/[\u0400-\u04ff]/, "ru"],
];

const words = (s: string) => new Set(s.split(" "));
const COMMON: Record<string, Set<string>> = {
  en: words("the is are was you your this that what which who how of and to it for with better best would should have ever has they not do does in on my we be can if than when why more most i he she his her from at all will just"),
  pcm: words("dey wetin abeg una don sabi wahala oga pikin naim sef wey dem comot chop haba nawa fit abi oya shey"),
  es: words("el los las una que es son por para con pero muy más como mejor quién cuál qué esto eso está mi tu sus del al yo porque nunca siempre"),
  fr: words("le les des une est sont que qui pour avec mais très plus comme meilleur meilleure quel quelle ce cette ça je tu nous vous du au pas dans sur"),
  pt: words("os uma que é são por para com mas muito mais como melhor quem qual isso este está meu seu do da não você eu em ao"),
  de: words("der die das ein eine ist sind und oder aber sehr mehr wie besser wer was welche ich du wir ihr nicht mit für von zu auf"),
  it: words("il gli una che è sono per con ma molto più come meglio chi quale questo quello mio tuo del della non io di nel"),
  nl: words("de het een is zijn en of maar heel meer als beter wie wat welke ik jij wij niet met voor van te op"),
  sw: words("na ni ya wa kwa nani gani bora zaidi hii hiyo sana lakini mimi wewe yako yangu kama au si katika"),
  yo: words("ni ti kí àti jẹ́ ṣe pé mo wọn fún bí náà ọ̀rọ̀ kò tó rẹ gbogbo"),
  ha: words("da ne ce shi ina kai mai wannan amma sosai menene wane yana suna ba kuma"),
  tr: words("bir ve bu mi için çok daha ama ile ne kim en iyi değil ben sen"),
  pl: words("i nie to jest na się że w z do jak ale kto co lepszy bardzo dla"),
};

/** null = can't tell (a name, one word, an emoji). */
export function guessLanguage(text: string): string | null {
  for (const [re, lang] of SCRIPTS) if (re.test(text)) return lang;
  const tokens = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  let best: string | null = null;
  let bestHits = 0;
  let tied = false;
  for (const [lang, set] of Object.entries(COMMON)) {
    const hits = tokens.filter((t) => set.has(t)).length;
    if (hits > bestHits) {
      best = lang;
      bestHits = hits;
      tied = false;
    } else if (hits === bestHits && hits > 0) tied = true;
  }
  return bestHits >= 2 && !tied ? best : null;
}

/** Whether a reader of `reader` would want this translated. */
export function needsTranslation(text: string, reader: string): boolean {
  const guess = guessLanguage(text);
  if (guess) return guess !== reader;
  // Unsure: most posts are English, so offer it to everyone else.
  return reader !== "en" && (text.match(/\p{L}{2,}/gu) ?? []).length >= 2;
}

const KEY = "tot-language";
const listeners = new Set<() => void>();

export function subscribeLanguage(fn: () => void) {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
}

/** null = follow the browser. */
export function savedLanguage(): string | null {
  try {
    const v = localStorage.getItem(KEY);
    return v && /^[a-z]{2,3}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveLanguage(code: string | null) {
  try {
    if (code) localStorage.setItem(KEY, code);
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: it just won't stick.
  }
  listeners.forEach((fn) => fn());
}

export function browserLanguage(): string {
  const base = (navigator.language || "en").toLowerCase().split("-")[0];
  return /^[a-z]{2,3}$/.test(base) ? base : "en";
}

export const readerLanguage = () => savedLanguage() ?? browserLanguage();
