/**
 * Maps plain-language symptoms / intents → `specialty` query for GET /doctor/
 * (`Profile.specialization ILIKE %token%`). Longer phrases are matched first
 * so e.g. "throat infection" wins over "infection".
 */

export type BrowseParams = {
  q: string;
  specialty: string;
  /** Human-readable hint when an intent drove the specialty filter */
  intentHint: string | null;
};

/** Specialty grid label → API token (robust ILIKE against common titles). */
export const GRID_TO_API_SPECIALTY: Record<string, string> = {
  All: '',
  Physician: 'Physician',
  ENT: 'ENT',
  Dermatology: 'Dermatolog',
  Pediatrics: 'Pediatr',
  Neurology: 'Neurolog',
  Gastro: 'Gastro',
  Cardiology: 'Cardio',
  Orthopedic: 'Orthop',
  Gynecology: 'Gynec',
  Sexologist: 'Sexolog',
  Nephrologist: 'Nephro',
  Pulmonologist: 'Pulmon',
  Dentist: 'Dent',
  Eye: 'Ophthalm',
  Diabetologist: 'Diabet',
  Cancer: 'Oncolog',
  Urologist: 'Urolog',
};

type IntentRow = { keyword: string; apiToken: string; hint: string };

function norm(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\u2019']/g, "'")
    .replace(/parkinsons/g, "parkinson's");
}

/** Ordered groups: symptom/intent keywords → ILIKE token + short label for UI */
const INTENT_ROWS: IntentRow[] = [
  // Physician
  ...['general physician', 'fever', 'cold', 'cough', 'body pain', 'infection'].map((keyword) => ({
    keyword,
    apiToken: 'Physician',
    hint: 'General Physician',
  })),
  // ENT
  ...[
    'ent specialist',
    'ear pain',
    'sinus',
    'throat infection',
    'hearing loss',
    'tonsillitis',
    'ent',
  ].map((keyword) => ({
    keyword,
    apiToken: 'ENT',
    hint: 'ENT',
  })),
  // Dermatology
  ...[
    'dermatologist',
    'acne',
    'pimples',
    'skin rash',
    'eczema',
    'fungal infection',
    'dermatology',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Dermatolog',
    hint: 'Dermatology',
  })),
  // Pediatrics
  ...[
    'pediatrician',
    'child fever',
    'cold in kids',
    'vaccination',
    'growth issues',
    'infection in kids',
    'pediatrics',
    'kids',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Pediatr',
    hint: 'Pediatrics',
  })),
  // Neurology
  ...[
    'neurologist',
    'migraine',
    'epilepsy',
    'stroke',
    'nerve pain',
    "parkinson's",
    'parkinsons',
    'neurology',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Neurolog',
    hint: 'Neurology',
  })),
  // Gastro
  ...[
    'gastroenterologist',
    'acidity',
    'stomach pain',
    'ulcer',
    'constipation',
    'diarrhea',
    'gastro',
    'stomach',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Gastro',
    hint: 'Gastroenterology',
  })),
  // Cardiology
  ...[
    'cardiologist',
    'cardiac arrest',
    'heart attack',
    'high bp',
    'blood pressure',
    'hypertension',
    'arrhythmia',
    'heart failure',
    'chest pain',
    'cardiology',
    'heart',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Cardio',
    hint: 'Cardiology',
  })),
  // Orthopedic
  ...[
    'orthopedic',
    'fracture',
    'joint pain',
    'back pain',
    'arthritis',
    'ligament injury',
    'bone',
    'knee pain',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Orthop',
    hint: 'Orthopedics',
  })),
  // Gynecology
  ...[
    'gynecologist',
    'pcos',
    'period pain',
    'pregnancy care',
    'infertility',
    'hormonal imbalance',
    'gynecology',
    'pregnancy',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Gynec',
    hint: 'Gynecology',
  })),
  // Urology
  ...[
    'urologist',
    'kidney stone',
    'urine infection',
    'uti',
    'prostate issue',
    'prostate',
    'blood in urine',
    'bladder problem',
    'bladder',
    'urology',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Urolog',
    hint: 'Urology',
  })),
  // Nephrology
  ...[
    'nephrologist',
    'kidney failure',
    'chronic kidney disease',
    'ckd',
    'dialysis',
    'protein in urine',
    'kidney infection',
    'nephrology',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Nephro',
    hint: 'Nephrology',
  })),
  // Pulmonology
  ...[
    'pulmonologist',
    'asthma',
    'copd',
    'lung infection',
    'tuberculosis',
    'tb',
    'breathing problem',
    'shortness of breath',
    'pulmonology',
    'lungs',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Pulmon',
    hint: 'Pulmonology',
  })),
  // Dentist
  ...[
    'dentist',
    'tooth pain',
    'cavity',
    'gum disease',
    'root canal',
    'tooth sensitivity',
    'dental',
    'teeth',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Dent',
    hint: 'Dental',
  })),
  // Eye
  ...[
    'ophthalmologist',
    'eye infection',
    'cataract',
    'vision problem',
    'dry eyes',
    'glaucoma',
    'eye doctor',
    'eyesight',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Ophthalm',
    hint: 'Eye / Ophthalmology',
  })),
  // Diabetology
  ...[
    'diabetologist',
    'type 1 diabetes',
    'type 2 diabetes',
    'high blood sugar',
    'low blood sugar',
    'diabetic neuropathy',
    'diabetes',
    'sugar',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Diabet',
    hint: 'Diabetology',
  })),
  // Oncology
  ...[
    'oncologist',
    'lung cancer',
    'breast cancer',
    'blood cancer',
    'skin cancer',
    'prostate cancer',
    'cancer',
    'tumor',
    'oncology',
  ].map((keyword) => ({
    keyword,
    apiToken: 'Oncolog',
    hint: 'Oncology',
  })),
];

/** Longest keywords first so specific phrases beat short words */
const INTENT_SORTED = [...INTENT_ROWS].sort((a, b) => b.keyword.length - a.keyword.length);

function matchIntent(search: string): IntentRow | null {
  const s = norm(search);
  if (!s) return null;
  const terms = s.split(' ').filter(Boolean);
  for (const row of INTENT_SORTED) {
    const k = norm(row.keyword);
    if (!k) continue;
    const isShortToken = k.length <= 3;
    const exactWordMatch = terms.includes(k);
    if (
      s === k ||
      s.includes(k) ||
      (k.includes(s) && s.length >= 3) ||
      (isShortToken && exactWordMatch)
    ) {
      return row;
    }
  }
  return null;
}

/**
 * When the search box is empty, use the specialty grid.
 * When the user types text, symptom intents override the grid; otherwise `q` + grid specialty apply.
 */
export function resolveBrowseParams(searchRaw: string, gridSpecialty: string): BrowseParams {
  const search = searchRaw.trim();
  if (!search) {
    const spec =
      !gridSpecialty || gridSpecialty === 'All'
        ? ''
        : GRID_TO_API_SPECIALTY[gridSpecialty] ?? gridSpecialty;
    return { q: '', specialty: spec, intentHint: null };
  }
  const hit = matchIntent(search);
  if (hit) {
    return { q: '', specialty: hit.apiToken, intentHint: hit.hint };
  }
  const spec =
    !gridSpecialty || gridSpecialty === 'All'
      ? ''
      : GRID_TO_API_SPECIALTY[gridSpecialty] ?? gridSpecialty;
  return { q: search, specialty: spec, intentHint: null };
}

export type SearchSuggestion = { id: string; label: string; keyword: string; specialtyToken: string };

/** Suggestion chips while typing: match intent keywords by prefix / substring */
export function getSearchSuggestions(partialRaw: string, limit = 10): SearchSuggestion[] {
  const partial = norm(partialRaw);
  if (partial.length < 1) return [];
  const terms = partial.split(' ').filter(Boolean);
  const out: SearchSuggestion[] = [];
  const seen = new Set<string>();
  for (const row of INTENT_SORTED) {
    const k = norm(row.keyword);
    if (!k) continue;
    const isShortToken = k.length <= 3;
    const exactWordMatch = terms.includes(k);
    if (
      k.includes(partial) ||
      partial.includes(k) ||
      k.startsWith(partial) ||
      partial.startsWith(k) ||
      (isShortToken && exactWordMatch)
    ) {
      const key = `${row.apiToken}:${row.keyword}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id: `${row.keyword}|${row.hint}`,
        label: `${row.keyword} · ${row.hint}`,
        keyword: row.keyword,
        specialtyToken: row.apiToken,
      });
      if (out.length >= limit) break;
    }
  }
  return out;
}
