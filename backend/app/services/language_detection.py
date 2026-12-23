"""Honest Unicode script-based language detection for Indian languages.

Never pretends to disambiguate shared scripts (e.g., Devanagari across Hindi,
Marathi, Nepali, Sanskrit, Bodo, Dogri, Konkani, Maithili) with certainty.
"""
from collections import Counter
from dataclasses import dataclass


@dataclass(frozen=True)
class ScriptDetection:
    detected_lang: str | None
    script: str | None
    confidence: float
    ambiguous: bool
    candidates: list[str]
    method: str = "script_heuristic"
    note: str = ""

    def to_dict(self) -> dict:
        return {
            "detected_lang": self.detected_lang,
            "script": self.script,
            "confidence": round(self.confidence, 2),
            "ambiguous": self.ambiguous,
            "candidates": self.candidates,
            "method": self.method,
            "note": self.note,
        }


SCRIPT_RANGES: tuple[tuple[str, int, int], ...] = (
    ("Devanagari", 0x0900, 0x097F),
    ("Bengali-Assamese", 0x0980, 0x09FF),
    ("Gurmukhi", 0x0A00, 0x0A7F),
    ("Gujarati", 0x0A80, 0x0AFF),
    ("Odia", 0x0B00, 0x0B7F),
    ("Tamil", 0x0B80, 0x0BFF),
    ("Telugu", 0x0C00, 0x0C7F),
    ("Kannada", 0x0C80, 0x0CFF),
    ("Malayalam", 0x0D00, 0x0D7F),
    ("Perso-Arabic", 0x0600, 0x06FF),
    ("Meitei Mayek", 0xABC0, 0xABFF),
    ("Ol Chiki", 0x1C50, 0x1C7F),
)

UNIQUE_SCRIPT_LANG: dict[str, str] = {
    "Gurmukhi": "pa",
    "Gujarati": "gu",
    "Odia": "or",
    "Tamil": "ta",
    "Telugu": "te",
    "Kannada": "kn",
    "Malayalam": "ml",
    "Meitei Mayek": "mni",
    "Ol Chiki": "sat",
    "Latin": "en",
}

DEVANAGARI_CANDIDATES = ["hi", "mr", "ne", "sa", "doi", "brx", "kok", "mai"]
PERSO_ARABIC_CANDIDATES = ["ur", "sd", "ks"]
ASSAMESE_MARKERS = frozenset({"\u09F0", "\u09F1"})  # ৰ ৱ
MARATHI_MARKERS = frozenset({"\u0933"})  # ळ (also appears in Konkani/Sanskrit)
SINDHI_MARKERS = frozenset({"\u067B", "\u067E", "\u0680", "\u0683", "\u0684", "\u0687", "\u068D", "\u068F", "\u0699", "\u06B1", "\u06B3", "\u06AA"})
KASHMIRI_MARKERS = frozenset({"\u0673", "\u06C9", "\u06C6", "\u06CA", "\u06CB", "\u0656"})


def _classify_char(ch: str) -> str | None:
    cp = ord(ch)
    if (0x0041 <= cp <= 0x005A) or (0x0061 <= cp <= 0x007A):
        return "Latin"
    for name, start, end in SCRIPT_RANGES:
        if start <= cp <= end:
            return name
    return None


def detect_language(text: str) -> ScriptDetection:
    counts: Counter[str] = Counter()
    for ch in text:
        script = _classify_char(ch)
        if script:
            counts[script] += 1

    if not counts:
        return ScriptDetection(
            detected_lang=None,
            script=None,
            confidence=0.0,
            ambiguous=True,
            candidates=[],
            note="No recognizable letters found to identify the language.",
        )

    dominant_script, dominant_count = counts.most_common(1)[0]
    total = sum(counts.values())
    dominance = dominant_count / total

    if dominant_script == "Devanagari":
        has_lla = any(ch in MARATHI_MARKERS for ch in text)
        if has_lla:
            return ScriptDetection(
                detected_lang="mr",
                script=dominant_script,
                confidence=round(0.62 * dominance, 2),
                ambiguous=True,
                candidates=["mr", "kok", "hi", "sa", "ne", "doi", "brx", "mai"],
                note="Devanagari script with 'ळ' suggests Marathi (or Konkani/Sanskrit). Configure Gemini for exact identification.",
            )
        return ScriptDetection(
            detected_lang="hi",
            script=dominant_script,
            confidence=round(0.55 * dominance, 2),
            ambiguous=True,
            candidates=list(DEVANAGARI_CANDIDATES),
            note="Devanagari is shared across multiple Indian languages. Exact identification requires Gemini or explicit selection.",
        )

    if dominant_script == "Bengali-Assamese":
        if any(ch in ASSAMESE_MARKERS for ch in text):
            return ScriptDetection(
                detected_lang="as",
                script=dominant_script,
                confidence=round(0.88 * dominance, 2),
                ambiguous=False,
                candidates=["as", "bn"],
                note="Assamese-specific letter detected in Bengali-Assamese script.",
            )
        return ScriptDetection(
            detected_lang="bn",
            script=dominant_script,
            confidence=round(0.75 * dominance, 2),
            ambiguous=True,
            candidates=["bn", "as"],
            note="Bengali and Assamese share this script; configure Gemini or pick explicitly.",
        )

    if dominant_script == "Perso-Arabic":
        if any(ch in KASHMIRI_MARKERS for ch in text):
            return ScriptDetection(
                detected_lang="ks",
                script=dominant_script,
                confidence=round(0.72 * dominance, 2),
                ambiguous=True,
                candidates=["ks", "ur", "sd"],
                note="Kashmiri vowel/letter marker detected; confirm explicitly if translating text.",
            )
        if any(ch in SINDHI_MARKERS for ch in text):
            return ScriptDetection(
                detected_lang="sd",
                script=dominant_script,
                confidence=round(0.72 * dominance, 2),
                ambiguous=True,
                candidates=["sd", "ur", "ks"],
                note="Sindhi-specific letter detected in Perso-Arabic script.",
            )
        return ScriptDetection(
            detected_lang="ur",
            script=dominant_script,
            confidence=round(0.60 * dominance, 2),
            ambiguous=True,
            candidates=list(PERSO_ARABIC_CANDIDATES),
            note="Perso-Arabic script is shared by Urdu, Sindhi, and Kashmiri. Configure Gemini or pick explicitly.",
        )

    lang = UNIQUE_SCRIPT_LANG.get(dominant_script)
    mixed_note = " Mixed scripts detected; showing the dominant script." if len(counts) > 1 else ""
    if dominant_script == "Latin":
        note = "Latin script detected; assumes English unless transliterated text (e.g., Hinglish) is confirmed by AI." + mixed_note
        return ScriptDetection(
            detected_lang="en",
            script="Latin",
            confidence=round(0.72 * dominance, 2),
            ambiguous=len(counts) > 1 or True,
            candidates=["en"],
            note=note,
        )

    return ScriptDetection(
        detected_lang=lang,
        script=dominant_script,
        confidence=round(min(0.95, 0.90 * dominance), 2),
        ambiguous=len(counts) > 1,
        candidates=[lang] if lang else [],
        note=f"Identified from {dominant_script} script.{mixed_note}",
    )
