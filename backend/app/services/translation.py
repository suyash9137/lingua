"""Orchestration service for translation requests."""
from .providers import Translator


class TranslationService:
    def __init__(self, translator: Translator) -> None:
        self._translator = translator

    async def translate(
        self,
        text: str,
        target_lang: str,
        source_lang: str = "auto",
        style: str = "conversational",
    ) -> dict:
        result = await self._translator.translate(
            text=text,
            target_lang=target_lang,
            source_lang=source_lang,
            style=style,
        )
        return {
            "source_text": text,
            "translated_text": result.translated_text,
            "source_lang": result.source_lang,
            "detected_lang": result.detected_lang,
            "detection_confidence": result.detection_confidence,
            "target_lang": result.target_lang,
            "provider": result.provider,
            "model": result.model,
            "notes": result.notes,
            "request_id": result.request_id,
        }
