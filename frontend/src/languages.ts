import type { LanguageItem, SupportTier } from './types'

const DOCUMENTED_SET = new Set(['hi', 'mr', 'bn', 'gu', 'ta', 'te', 'kn', 'ml', 'pa', 'or', 'en', 'as', 'ne', 'ur'])

const entry = (
  code: string,
  bcp47: string,
  name: string,
  native_name: string,
  script: string,
  direction: 'ltr' | 'rtl',
  tier: 1 | 2,
  region_hint: string
): LanguageItem => {
  const support: SupportTier = DOCUMENTED_SET.has(code) ? 'documented' : 'experimental'
  return {
    code,
    bcp47,
    name,
    native_name,
    script,
    direction,
    tier,
    region_hint,
    capabilities: {
      asr_gemini: support,
      asr_auto_detect: support === 'documented',
      mt_gemini: support,
      tts_mode: 'browser',
      tts_browser_dependent: true,
      verified_live: false,
    },
  }
}

// Mirrors backend/app/languages.py as an offline-safe catalog before /api/languages resolves.
export const FALLBACK_LANGUAGES: LanguageItem[] = [
  entry('hi', 'hi-IN', 'Hindi', 'हिन्दी', 'Devanagari', 'ltr', 1, 'North & Central India'),
  entry('mr', 'mr-IN', 'Marathi', 'मराठी', 'Devanagari', 'ltr', 1, 'Maharashtra & Goa'),
  entry('bn', 'bn-IN', 'Bengali', 'বাংলা', 'Bengali', 'ltr', 1, 'West Bengal & Tripura'),
  entry('gu', 'gu-IN', 'Gujarati', 'ગુજરાતી', 'Gujarati', 'ltr', 1, 'Gujarat'),
  entry('ta', 'ta-IN', 'Tamil', 'தமிழ்', 'Tamil', 'ltr', 1, 'Tamil Nadu & Puducherry'),
  entry('te', 'tel-IN'.replace('tel', 'te'), 'Telugu', 'తెలుగు', 'Telugu', 'ltr', 1, 'Andhra Pradesh & Telangana'),
  entry('kn', 'kn-IN', 'Kannada', 'ಕನ್ನಡ', 'Kannada', 'ltr', 1, 'Karnataka'),
  entry('ml', 'ml-IN', 'Malayalam', 'മലയാളം', 'Malayalam', 'ltr', 1, 'Kerala & Lakshadweep'),
  entry('pa', 'pa-IN', 'Punjabi', 'ਪੰਜਾਬੀ', 'Gurmukhi', 'ltr', 1, 'Punjab & Chandigarh'),
  entry('or', 'or-IN', 'Odia', 'ଓଡ଼ିଆ', 'Odia', 'ltr', 1, 'Odisha'),
  entry('en', 'en-IN', 'English', 'English', 'Latin', 'ltr', 1, 'Pan-India'),
  entry('as', 'as-IN', 'Assamese', 'অসমীয়া', 'Bengali-Assamese', 'ltr', 2, 'Assam'),
  entry('ne', 'ne-NP', 'Nepali', 'नेपाली', 'Devanagari', 'ltr', 2, 'Sikkim & North Bengal'),
  entry('ur', 'ur-IN', 'Urdu', 'اردو', 'Perso-Arabic', 'rtl', 2, 'Pan-India'),
  entry('brx', 'brx-IN', 'Bodo', 'बड़ो', 'Devanagari', 'ltr', 2, 'Assam (Bodoland)'),
  entry('doi', 'doi-IN', 'Dogri', 'डोगरी', 'Devanagari', 'ltr', 2, 'Jammu & Himachal'),
  entry('ks', 'ks-IN', 'Kashmiri', 'کٲشُر', 'Perso-Arabic', 'rtl', 2, 'Kashmir'),
  entry('kok', 'kok-IN', 'Konkani', 'कोंकणी', 'Devanagari', 'ltr', 2, 'Goa & Konkan Coast'),
  entry('mai', 'mai-IN', 'Maithili', 'मैथिली', 'Devanagari', 'ltr', 2, 'Bihar & Jharkhand'),
  entry('mni', 'mni-IN', 'Manipuri', 'ꯃꯤꯇꯩꯂꯣꯟ', 'Meitei Mayek', 'ltr', 2, 'Manipur'),
  entry('sa', 'sa-IN', 'Sanskrit', 'संस्कृतम्', 'Devanagari', 'ltr', 2, 'Classical / Pan-India'),
  entry('sat', 'sat-IN', 'Santali', 'ᱥᱟᱱᱛᱟᱲᱤ', 'Ol Chiki', 'ltr', 2, 'Jharkhand, Odisha & WB'),
  entry('sd', 'sd-IN', 'Sindhi', 'سنڌي', 'Perso-Arabic', 'rtl', 2, 'Gujarat, Maharashtra & Rajasthan'),
]

export function findLanguage(list: LanguageItem[], code: string | null | undefined): LanguageItem | undefined {
  if (!code) return undefined
  return list.find((item) => item.code === code)
}

export function languageLabel(list: LanguageItem[], code: string | null | undefined): string {
  if (!code) return 'Unknown'
  return findLanguage(list, code)?.name ?? code
}

export function languageNativeLabel(list: LanguageItem[], code: string | null | undefined): string {
  if (!code) return 'Unknown'
  return findLanguage(list, code)?.native_name ?? code
}
