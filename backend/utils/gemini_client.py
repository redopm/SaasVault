"""
gemini_client.py — Centralized Gemini AI Client & Response Helpers.
"""
import os
import logging
from google import genai
from google.genai import types

logger = logging.getLogger(__name__)


def get_gemini_client() -> genai.Client:
    """Return an initialized Google GenAI client using configured env keys."""
    api_key = os.getenv("GEMINI_API_KEY2") or os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("Gemini API key is not configured.")
    return genai.Client(api_key=api_key)


def strip_code_fences(text: str) -> str:
    """Remove leading/trailing markdown code fences such as ```json or ```mermaid."""
    if not text:
        return ""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        first_newline = cleaned.find("\n")
        if first_newline != -1:
            cleaned = cleaned[first_newline + 1:]
        else:
            cleaned = cleaned.lstrip("`")
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    return cleaned.strip()


def generate_text(
    contents: str,
    system_instruction: str | None = None,
    temperature: float = 0.4,
    response_mime_type: str | None = None,
) -> str:
    """
    Generate text with the configured Gemini model and automatic model fallback
    if the primary model is unavailable/deprecated.
    """
    client = get_gemini_client()

    primary = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
    candidates = []
    for m in [primary, "gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.0-flash"]:
        if m and m not in candidates:
            candidates.append(m)

    config_kwargs: dict = {"temperature": temperature}
    if system_instruction:
        config_kwargs["system_instruction"] = system_instruction
    if response_mime_type:
        config_kwargs["response_mime_type"] = response_mime_type

    config = types.GenerateContentConfig(**config_kwargs)

    last_err: Exception | None = None
    for model_name in candidates:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            if response and getattr(response, "text", None):
                return response.text.strip()
            raise RuntimeError(f"Empty response from model {model_name}")
        except Exception as err:
            last_err = err
            err_str = str(err).lower()
            # Retry next candidate on model-not-found / unsupported errors
            if "404" in err_str or "not_found" in err_str or "not found" in err_str:
                logger.warning("Model %s unavailable (%s); trying fallback.", model_name, err_str[:120])
                continue
            raise

    if last_err:
        raise last_err
    raise RuntimeError("No Gemini model succeeded.")
