"""Drafting the Urdu version of a blog post with Claude. Staff review it before publishing."""

from typing import Protocol

import anthropic
import structlog
from fastapi import Request

from khidmat_api.core.config import Settings
from khidmat_api.core.errors import ServiceUnavailableError
from khidmat_api.modules.blog.schemas import TranslationIn

logger = structlog.get_logger("khidmat.blog")

# A long post in Urdu runs to several thousand tokens, and Urdu script uses more tokens than
# English. Room for the longest posts the editor accepts, without being cut off mid-sentence.
_MAX_OUTPUT_TOKENS = 32_000
# Below the API host's function limit, so a slow answer fails cleanly instead of being killed.
_TIMEOUT_SECONDS = 270.0

_SYSTEM = """\
You translate health articles for Khidmat Home Care, a home physiotherapy service in Lahore, \
Pakistan, from English into Urdu for Pakistani readers.

Write natural, warm, easy Urdu in Urdu script, the way a good Pakistani health writer would, not \
a word-for-word translation. Use simple everyday words. For medical and physiotherapy terms that \
people in Pakistan usually say in English (for example physiotherapy, stroke, sciatica, \
frozen shoulder, knee replacement), write the common Urdu word if there is one and put the \
English term in brackets the first time, or keep the English term written in Urdu script when \
that is what people say.

Keep the meaning exactly. Do not add advice, claims, numbers or sections that are not in the \
English, and do not leave anything out.

The body is Markdown. Keep its structure exactly: the same headings at the same levels, lists, \
bold and italics, tables and line breaks. Keep every link target and every image address \
unchanged (for example blog-image:..., https://..., /services/...); translate only the visible \
link text and image alt text. Keep brand names (Khidmat Home Care), phone numbers, prices in \
Rs. and numbers as they are.

Search title (meta_title) under 60 characters and search description (meta_description) under \
155 characters where possible. Translate every FAQ question and answer, in the same order. \
Leave a field empty if it is empty in the English."""


class Translator(Protocol):
    enabled: bool

    async def to_urdu(self, source: TranslationIn) -> TranslationIn: ...


class TranslationUnavailableError(ServiceUnavailableError):
    code = "translation_unavailable"
    message = "Automatic translation isn't set up. Add ANTHROPIC_API_KEY to the API settings."


class TranslationFailedError(ServiceUnavailableError):
    code = "translation_failed"
    message = "The translation didn't finish. Please try again, or write the Urdu by hand."


class ClaudeTranslator:
    enabled = True

    def __init__(self, api_key: str, model: str) -> None:
        self._client = anthropic.AsyncAnthropic(
            api_key=api_key, timeout=_TIMEOUT_SECONDS, max_retries=1
        )
        self._model = model

    async def to_urdu(self, source: TranslationIn) -> TranslationIn:
        try:
            response = await self._client.beta.messages.parse(
                model=self._model,
                max_tokens=_MAX_OUTPUT_TOKENS,
                system=_SYSTEM,
                messages=[
                    {
                        "role": "user",
                        "content": "Translate this article into Urdu:\n\n"
                        + source.model_dump_json(indent=2),
                    }
                ],
                output_format=TranslationIn,
                # Translation needs care, not deep reasoning; low effort keeps it fast.
                output_config={"effort": "low"},
                # If a safety check declines (rare for health articles), another model answers.
                betas=["server-side-fallback-2026-07-01"],
                fallbacks="default",
            )
        except anthropic.APIStatusError as exc:
            logger.warning("translation_failed", status=exc.status_code)
            raise TranslationFailedError from exc
        except anthropic.APIConnectionError as exc:
            logger.warning("translation_failed", error=type(exc).__name__)
            raise TranslationFailedError from exc
        if response.stop_reason in {"refusal", "max_tokens"} or response.parsed_output is None:
            logger.warning("translation_incomplete", stop_reason=response.stop_reason)
            raise TranslationFailedError
        logger.info(
            "translation_done",
            input_tokens=response.usage.input_tokens,
            output_tokens=response.usage.output_tokens,
        )
        return response.parsed_output


class NoTranslator:
    enabled = False

    async def to_urdu(self, source: TranslationIn) -> TranslationIn:
        raise TranslationUnavailableError


def create_translator(settings: Settings) -> Translator:
    key = settings.anthropic_api_key
    if key is None:
        return NoTranslator()
    return ClaudeTranslator(key.get_secret_value(), settings.blog_translation_model)


def get_translator(request: Request) -> Translator:
    translator: Translator = request.app.state.translator
    return translator
