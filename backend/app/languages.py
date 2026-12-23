"""Authoritative 23-language catalog with honest Gemini capability metadata.

Honesty invariants:
- `asr_gemini` / `mt_gemini` distinguish languages listed in Gemini's documented
  multilingual coverage (`documented`, 14 languages) from lower-resource scheduled
  Indian languages (`experimental`, 9 languages).
- `verified_live` remains `False` until tested against a live `GEMINI_API_KEY`.
- Browser `SpeechSynthesis` voice availability always depends on the user's device/OS.
"""
from dataclasses import dataclass

DOCUMENTED_CODES: frozenset[str] = frozenset(
    {"hi", "mr", "bn", "gu", "ta", "te", "kn", "ml", "pa", "or", "en", "as", "ne", "ur"}
)


@dataclass(frozen=True)
class LanguageSpec:
    code: str
    bcp47: str
    name: str
    native_name: str
    script: str
    direction: str
    tier: int
    region_hint: str

    def to_dict(self) -> dict:
        support = "documented" if self.code in DOCUMENTED_CODES else "experimental"
        return {
            "code": self.code,
            "bcp47": self.bcp47,
            "name": self.name,
            "native_name": self.native_name,
            "script": self.script,
            "direction": self.direction,
            "tier": self.tier,
            "region_hint": self.region_hint,
            "capabilities": {
                "asr_gemini": support,
                "asr_auto_detect": support == "documented",
                "mt_gemini": support,
                "tts_mode": "browser",
                "tts_browser_dependent": True,
                "verified_live": False,
            },
        }


LANGUAGES: tuple[LanguageSpec, ...] = (
    # Tier 1: Major Indian languages + English
    LanguageSpec("hi", "hi-IN", "Hindi", "हिन्दी", "Devanagari", "ltr", 1, "North & Central India"),
    LanguageSpec("mr", "mr-IN", "Marathi", "मराठी", "Devanagari", "ltr", 1, "Maharashtra & Goa"),
    LanguageSpec("bn", "bn-IN", "Bengali", "বাংলা", "Bengali", "ltr", 1, "West Bengal & Tripura"),
    LanguageSpec("gu", "gu-IN", "Gujarati", "ગુજરાતી", "Gujarati", "ltr", 1, "Gujarat"),
    LanguageSpec("ta", "ta-IN", "Tamil", "தமிழ்", "Tamil", "ltr", 1, "Tamil Nadu & Puducherry"),
    LanguageSpec("te", "te-IN", "Telugu", "తెలుగు", "Telugu", "ltr", 1, "Andhra Pradesh & Telangana"),
    LanguageSpec("kn", "kn-IN", "Kannada", "ಕನ್ನಡ", "Kannada", "ltr", 1, "Karnataka"),
    LanguageSpec("ml", "ml-IN", "Malayalam", "മലയാളം", "Malayalam", "ltr", 1, "Kerala & Lakshadweep"),
    LanguageSpec("pa", "pa-IN", "Punjabi", "ਪੰਜਾਬੀ", "Gurmukhi", "ltr", 1, "Punjab & Chandigarh"),
    LanguageSpec("or", "or-IN", "Odia", "ଓଡ଼ିଆ", "Odia", "ltr", 1, "Odisha"),
    LanguageSpec("en", "en-IN", "English", "English", "Latin", "ltr", 1, "Pan-India"),
    # Tier 2: Remaining 12 scheduled Indian languages
    LanguageSpec("as", "as-IN", "Assamese", "অসমীয়া", "Bengali-Assamese", "ltr", 2, "Assam"),
    LanguageSpec("ne", "ne-NP", "Nepali", "नेपाली", "Devanagari", "ltr", 2, "Sikkim & North Bengal"),
    LanguageSpec("ur", "ur-IN", "Urdu", "اردو", "Perso-Arabic", "rtl", 2, "Pan-India"),
    LanguageSpec("brx", "brx-IN", "Bodo", "बड़ो", "Devanagari", "ltr", 2, "Assam (Bodoland)"),
    LanguageSpec("doi", "doi-IN", "Dogri", "डोगरी", "Devanagari", "ltr", 2, "Jammu & Himachal"),
    LanguageSpec("ks", "ks-IN", "Kashmiri", "کٲشُر", "Perso-Arabic", "rtl", 2, "Kashmir"),
    LanguageSpec("kok", "kok-IN", "Konkani", "कोंकणी", "Devanagari", "ltr", 2, "Goa & Konkan Coast"),
    LanguageSpec("mai", "mai-IN", "Maithili", "मैथिली", "Devanagari", "ltr", 2, "Bihar & Jharkhand"),
    LanguageSpec("mni", "mni-IN", "Manipuri", "ꯃꯤꯇꯩꯂꯣꯟ", "Meitei Mayek", "ltr", 2, "Manipur"),
    LanguageSpec("sa", "sa-IN", "Sanskrit", "संस्कृतम्", "Devanagari", "ltr", 2, "Classical / Pan-India"),
    LanguageSpec("sat", "sat-IN", "Santali", "ᱥᱟᱱᱛᱟᱲᱤ", "Ol Chiki", "ltr", 2, "Jharkhand, Odisha & WB"),
    LanguageSpec("sd", "sd-IN", "Sindhi", "سنڌي", "Perso-Arabic", "rtl", 2, "Gujarat, Maharashtra & Rajasthan"),
)

LANGUAGE_BY_CODE: dict[str, LanguageSpec] = {lang.code: lang for lang in LANGUAGES}

_NAME_AND_ALIAS_MAP: dict[str, str] = {
    **{lang.code.lower(): lang.code for lang in LANGUAGES},
    **{lang.bcp47.lower(): lang.code for lang in LANGUAGES},
    **{lang.name.lower(): lang.code for lang in LANGUAGES},
    "od": "or",
    "ory": "or",
    "oriya": "or",
    "gom": "kok",
    "npi": "ne",
    "kas": "ks",
    "snd": "sd",
    "hin": "hi",
    "eng": "en",
    "ben": "bn",
    "bangla": "bn",
    "tam": "ta",
    "tel": "te",
    "mar": "mr",
    "guj": "gu",
    "kan": "kn",
    "mal": "ml",
    "pan": "pa",
    "urd": "ur",
    "asm": "as",
    "meitei": "mni",
}


def is_valid_language(code: str) -> bool:
    return code in LANGUAGE_BY_CODE


def get_language(code: str) -> LanguageSpec | None:
    return LANGUAGE_BY_CODE.get(code)


def normalize_language_code(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = value.strip().lower()
    if cleaned in _NAME_AND_ALIAS_MAP:
        return _NAME_AND_ALIAS_MAP[cleaned]
    prefix = cleaned.replace("_", "-").split("-", 1)[0]
    mapped = _NAME_AND_ALIAS_MAP.get(prefix)
    return mapped if mapped in LANGUAGE_BY_CODE else None
