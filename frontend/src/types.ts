export type SupportTier = 'documented' | 'experimental'

export interface LanguageCapabilities {
  asr_gemini: SupportTier
  asr_auto_detect: boolean
  mt_gemini: SupportTier
  tts_mode: 'browser'
  tts_browser_dependent: boolean
  verified_live: boolean
}

export interface LanguageItem {
  code: string
  bcp47: string
  name: string
  native_name: string
  script: string
  direction: 'ltr' | 'rtl'
  tier: 1 | 2
  region_hint: string
  capabilities: LanguageCapabilities
}

export interface ServerCapabilities {
  stt: {
    configured: boolean
    provider: string | null
    model: string | null
    auto_detect: boolean
    documented_language_count?: number
    max_audio_bytes?: number
    max_audio_duration_seconds?: number
    browser_fallback_available: boolean
    note: string
  }
  language_detection: {
    configured: boolean
    provider: string
    auto_detect: boolean
    note: string
  }
  translation: {
    configured: boolean
    provider: string | null
    models: string[]
    documented_language_count?: number
    note: string
  }
  tts: {
    configured: boolean
    mode?: 'browser'
    provider: string
    model: string | null
    browser_fallback_available: boolean
    note: string
  }
  audio_storage: 'none'
  auth_enabled: boolean
}

export interface Preferences {
  target_lang: string
  secondary_lang: string
  text_size: number
  high_contrast: boolean
  speech_speed: number
  save_history: boolean
  onboarding_completed: boolean
  updated_at?: string
}

export interface DetectLanguageResult {
  detected_lang: string | null
  script: string | null
  confidence: number
  ambiguous: boolean
  candidates: string[]
  method: string
  note: string
}

export interface TranscribeResult {
  transcript: string
  detected_lang: string | null
  detection_confidence: number | null
  unclear?: boolean
  note?: string | null
  provider: string
  model: string
  request_id: string | null
}

export interface TranslateResult {
  source_text: string
  translated_text: string
  source_lang: string | null
  detected_lang: string | null
  detection_confidence: number | null
  target_lang: string
  provider: string
  model: string
  notes?: string | null
  request_id: string | null
}

export interface SynthesizeResult {
  audio_base64: string
  content_type: string
  sample_rate: number
  lang: string
  provider: string
  model: string
  speaker: string
  request_id: string | null
}

export type TranslationStatus = 'translated' | 'untranslated' | 'failed'
export type InputMode = 'voice' | 'text'
export type SpeakerRole = 'a' | 'b'

export interface HistoryEntry {
  id: number
  source_text: string
  translated_text: string | null
  source_lang: string | null
  detected_lang: string | null
  detection_confidence: number | null
  target_lang: string
  translation_status: TranslationStatus
  input_mode: InputMode
  provider: string | null
  created_at: string
}

export interface ConversationSummary {
  id: number
  title: string
  speaker_a_lang: string
  speaker_b_lang: string
  created_at: string
  updated_at: string
  turn_count: number
  last_message: string | null
}

export interface ConversationTurn {
  id: number
  conversation_id: number
  speaker: SpeakerRole
  source_text: string
  translated_text: string | null
  source_lang: string | null
  detected_lang: string | null
  detection_confidence: number | null
  target_lang: string
  translation_status: TranslationStatus
  input_mode: InputMode
  provider: string | null
  created_at: string
}

export interface ConversationDetail {
  id: number
  title: string
  speaker_a_lang: string
  speaker_b_lang: string
  created_at: string
  updated_at: string
  turn_count: number
  turns: ConversationTurn[]
}
