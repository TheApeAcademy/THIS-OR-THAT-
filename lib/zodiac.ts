// The database works the sign out (profiles.zodiac_sign, see migration 0132),
// so nobody's birthdate has to leave it. This only adds the symbol.
const SYMBOLS: Record<string, string> = {
  Capricorn: "♑", Aquarius: "♒", Pisces: "♓", Aries: "♈", Taurus: "♉", Gemini: "♊",
  Cancer: "♋", Leo: "♌", Virgo: "♍", Libra: "♎", Scorpio: "♏", Sagittarius: "♐",
};

export function getZodiacByName(name: string | null | undefined): { name: string; symbol: string } | null {
  return name && SYMBOLS[name] ? { name, symbol: SYMBOLS[name] } : null;
}
