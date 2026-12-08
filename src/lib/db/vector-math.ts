// Векторная математика (1536 измерений) и морфологический нормализатор казахского/русского текста

const KAZAKH_SUFFIXES = [
  "ларының", "лерінің", "дарының", "дерінің", "тарының", "терінің",
  "ларына", "леріне", "дарына", "деріне", "ғандықтан", "гендіктен",
  "дағы", "дегі", "тағы", "тегі", "ның", "нің", "дың", "дің", "тың", "тің",
  "мен", "бен", "пен", "нан", "нен", "дан", "ден", "тан", "тен",
  "лар", "лер", "дар", "дер", "тар", "тер", "ға", "ге", "қа", "ке",
  "ны", "ні", "ды", "ді", "ты", "ті", "да", "де", "та", "те", "ы", "і"
];

const RUSSIAN_SUFFIXES = [
  "ами", "ями", "ого", "его", "ому", "ему", "ыми", "ими",
  "ов", "ев", "ей", "ам", "ям", "ах", "ях", "ом", "ем", "ой", "ей", "ую", "юю",
  "а", "я", "у", "ю", "е", "и", "ы", "о"
];

export function normalizeToken(raw: string): string {
  let word = raw.toLowerCase().trim();
  if (word.length <= 3) return word;

  for (const suf of KAZAKH_SUFFIXES) {
    if (word.length - suf.length >= 3 && word.endsWith(suf)) {
      word = word.slice(0, -suf.length);
      break;
    }
  }
  for (const suf of RUSSIAN_SUFFIXES) {
    if (word.length - suf.length >= 4 && word.endsWith(suf)) {
      word = word.slice(0, -suf.length);
      break;
    }
  }
  return word;
}

export function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .map(normalizeToken);
}

/**
 * Детерминированный семантический хэш-эмбеддинг размерности 1536 для мгновенной автономной индексации
 * (совместим по размерности с gemini-embedding-2 outputDimensionality: 1536)
 */
export function buildDeterministicEmbedding1536(text: string, dim = 1536): number[] {
  const vec = new Float32Array(dim);
  const tokens = tokenizeNormalized(text);

  for (const token of tokens) {
    // Word-level + character 3-gram projection for Kazakh morphological resilience
    const grams = [token];
    for (let i = 0; i <= token.length - 3; i++) {
      grams.push(token.slice(i, i + 3));
    }
    for (const g of grams) {
      let h1 = 2166136261;
      let h2 = 16777619;
      for (let c = 0; c < g.length; c++) {
        const code = g.charCodeAt(c);
        h1 ^= code;
        h1 = Math.imul(h1, 16777619);
        h2 ^= code * 31;
        h2 = Math.imul(h2, 2654435761);
      }
      const idx1 = Math.abs(h1) % dim;
      const idx2 = Math.abs(h2) % dim;
      const sign = (h1 & 1) === 0 ? 1 : -1;
      vec[idx1] += sign * (g === token ? 2.5 : 0.9);
      vec[idx2] += -sign * 0.6;
    }
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const out = new Array<number>(dim);
  for (let i = 0; i < dim; i++) {
    out[i] = Number((vec[i] / norm).toFixed(5));
  }
  return out;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

export function computeLevelFromXp(xp: number): {
  kz: string;
  ru: string;
  nextThreshold: number;
} {
  if (xp >= 500) {
    return { kz: "Абайтанушы", ru: "Абаевед-исследователь", nextThreshold: 1000 };
  }
  if (xp >= 200) {
    return { kz: "Әдебиет зерттеушісі", ru: "Исследователь литературы", nextThreshold: 500 };
  }
  return { kz: "Жас оқырман", ru: "Юный читатель", nextThreshold: 200 };
}
