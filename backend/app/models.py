"""Pydantic v2 request and response schemas for the Lingua API."""
from typing import Literal
from pydantic import BaseModel, Field, field_validator
from .languages import is_valid_language

TranslationStyle = Literal["conversational", "formal"]
TranslationStatus = Literal["translated", "untranslated", "failed"]
InputMode = Literal["voice", "text"]
SpeakerRole = Literal["a", "b"]
SttMode = Literal["transcribe", "translate", "verbatim", "translit", "codemix"]


def _strip_non_empty(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("must not be empty or whitespace only")
    return cleaned


def _validate_catalog_lang(value: str) -> str:
    code = value.strip().lower()
    if not is_valid_language(code):
        raise ValueError(f"unsupported language code '{value}'")
    return code


def _validate_source_lang(value: str) -> str:
    code = value.strip().lower()
    if code == "auto":
        return "auto"
    if not is_valid_language(code):
        raise ValueError(f"unsupported source language code '{value}'")
    return code


class DetectLanguageIn(BaseModel):
    text: str = Field(min_length=1, max_length=5000)

    @field_validator("text")
    @classmethod
    def check_text(cls, v: str) -> str:
        return _strip_non_empty(v)


class TranslateIn(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    target_lang: str = Field(min_length=2, max_length=10)
    source_lang: str = Field(default="auto", min_length=2, max_length=10)
    style: TranslationStyle = "conversational"

    @field_validator("text")
    @classmethod
    def check_text(cls, v: str) -> str:
        return _strip_non_empty(v)

    @field_validator("target_lang")
    @classmethod
    def check_target_lang(cls, v: str) -> str:
        return _validate_catalog_lang(v)

    @field_validator("source_lang")
    @classmethod
    def check_source_lang(cls, v: str) -> str:
        return _validate_source_lang(v)


class SynthesizeIn(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    lang: str = Field(min_length=2, max_length=10)
    speed: float = Field(default=0.9, ge=0.5, le=2.0)
    speaker: str | None = Field(default=None, min_length=1, max_length=64)

    @field_validator("text")
    @classmethod
    def check_text(cls, v: str) -> str:
        return _strip_non_empty(v)

    @field_validator("lang")
    @classmethod
    def check_lang(cls, v: str) -> str:
        return _validate_catalog_lang(v)


class PreferencesUpdateIn(BaseModel):
    target_lang: str | None = Field(default=None, min_length=2, max_length=10)
    secondary_lang: str | None = Field(default=None, min_length=2, max_length=10)
    text_size: int | None = Field(default=None, ge=100, le=150)
    high_contrast: bool | None = None
    speech_speed: float | None = Field(default=None, ge=0.5, le=1.5)
    save_history: bool | None = None
    onboarding_completed: bool | None = None

    @field_validator("target_lang", "secondary_lang")
    @classmethod
    def check_optional_lang(cls, v: str | None) -> str | None:
        return _validate_catalog_lang(v) if v is not None else None


class HistoryIn(BaseModel):
    source_text: str = Field(min_length=1, max_length=5000)
    translated_text: str | None = Field(default=None, max_length=5000)
    source_lang: str | None = Field(default=None, max_length=10)
    detected_lang: str | None = Field(default=None, max_length=10)
    detection_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    target_lang: str = Field(min_length=2, max_length=10)
    translation_status: TranslationStatus = "untranslated"
    input_mode: InputMode = "text"
    provider: str | None = Field(default=None, max_length=64)

    @field_validator("source_text")
    @classmethod
    def check_source_text(cls, v: str) -> str:
        return _strip_non_empty(v)

    @field_validator("target_lang")
    @classmethod
    def check_target_lang(cls, v: str) -> str:
        return _validate_catalog_lang(v)

    @field_validator("source_lang", "detected_lang")
    @classmethod
    def check_optional_source(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        return _validate_catalog_lang(v)


class ConversationCreateIn(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    speaker_a_lang: str = Field(default="hi", min_length=2, max_length=10)
    speaker_b_lang: str = Field(default="en", min_length=2, max_length=10)

    @field_validator("speaker_a_lang", "speaker_b_lang")
    @classmethod
    def check_lang(cls, v: str) -> str:
        return _validate_catalog_lang(v)


class ConversationUpdateIn(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    speaker_a_lang: str | None = Field(default=None, min_length=2, max_length=10)
    speaker_b_lang: str | None = Field(default=None, min_length=2, max_length=10)

    @field_validator("title")
    @classmethod
    def check_title(cls, v: str | None) -> str | None:
        return _strip_non_empty(v) if v is not None else None

    @field_validator("speaker_a_lang", "speaker_b_lang")
    @classmethod
    def check_optional_lang(cls, v: str | None) -> str | None:
        return _validate_catalog_lang(v) if v is not None else None


class ConversationTurnIn(BaseModel):
    speaker: SpeakerRole
    source_text: str = Field(min_length=1, max_length=5000)
    translated_text: str | None = Field(default=None, max_length=5000)
    source_lang: str | None = Field(default=None, max_length=10)
    detected_lang: str | None = Field(default=None, max_length=10)
    detection_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    target_lang: str = Field(min_length=2, max_length=10)
    translation_status: TranslationStatus = "untranslated"
    input_mode: InputMode = "text"
    provider: str | None = Field(default=None, max_length=64)

    @field_validator("source_text")
    @classmethod
    def check_source_text(cls, v: str) -> str:
        return _strip_non_empty(v)

    @field_validator("target_lang")
    @classmethod
    def check_target_lang(cls, v: str) -> str:
        return _validate_catalog_lang(v)

    @field_validator("source_lang", "detected_lang")
    @classmethod
    def check_optional_lang(cls, v: str | None) -> str | None:
        if v is None or not v.strip():
            return None
        return _validate_catalog_lang(v)
