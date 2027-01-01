from __future__ import annotations

import hashlib
import math
from typing import Protocol

import httpx

from app.config import Settings
from app.rag.normalize import CONCEPT_LEXICON, extract_concepts, tokenize

_CONCEPT_KEYS = sorted(CONCEPT_LEXICON.keys())
_HASH_DIM = 48
_TOTAL_DIM = len(_CONCEPT_KEYS) + _HASH_DIM


class EmbedderError(Exception):
    """Raised when embedding generation fails."""


class Embedder(Protocol):
    mode_name: str

    def embed_texts(self, texts: list[str]) -> list[list[float]]: ...


def cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


class MockMultilingualEmbedder:
    """
    Clearly marked MOCK_LOCAL embedder for zero-key Phase 3 development.

    Projects shared EN/AR financial concept axes + deterministic token hashes into
    an L2-normalized vector so cross-lingual cosine similarity works predictably.
    Swap to OpenAICompatibleEmbedder by setting EMBEDDING_MODE=openai_compatible.
    """

    mode_name = "MOCK_LOCAL"

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for text in texts:
            vec = [0.0] * _TOTAL_DIM
            # Shared cross-lingual concept dimensions carry primary semantic weight
            concepts = extract_concepts(text)
            for idx, concept in enumerate(_CONCEPT_KEYS):
                if concept in concepts:
                    vec[idx] = 2.0

            # Deterministic lexical hash dimensions for exact-term recall
            offset = len(_CONCEPT_KEYS)
            for tok in tokenize(text):
                digest = int(hashlib.blake2b(tok.encode("utf-8"), digest_size=4).hexdigest(), 16)
                vec[offset + (digest % _HASH_DIM)] += 0.35

            norm = math.sqrt(sum(v * v for v in vec))
            if norm > 0.0:
                vec = [v / norm for v in vec]
            vectors.append(vec)
        return vectors


class OpenAICompatibleEmbedder:
    """
    Real embedding provider client using any OpenAI-compatible /embeddings endpoint.
    Activated via EMBEDDING_MODE=openai_compatible.
    """

    mode_name = "OPENAI_COMPATIBLE"

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float = 15.0) -> None:
        self._base_url = base_url.rstrip("/")
        self._api_key = api_key
        self._model = model
        self._timeout = timeout

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        try:
            with httpx.Client(timeout=self._timeout) as client:
                resp = client.post(
                    f"{self._base_url}/embeddings",
                    headers={"Authorization": f"Bearer {self._api_key}"},
                    json={"model": self._model, "input": texts},
                )
                resp.raise_for_status()
                items = resp.json()["data"]
                items.sort(key=lambda item: item["index"])
                return [item["embedding"] for item in items]
        except (httpx.HTTPError, KeyError, ValueError) as exc:
            raise EmbedderError(f"Embedding API call failed: {exc}") from exc


def build_embedder(settings: Settings) -> Embedder:
    """Single-flag factory matching build_trading_client()."""
    if settings.embedding_mode == "mock":
        return MockMultilingualEmbedder()
    if not settings.embedding_api_base_url or not settings.embedding_api_key or not settings.embedding_model:
        raise ValueError(
            "EMBEDDING_API_BASE_URL, EMBEDDING_API_KEY, and EMBEDDING_MODEL are required "
            "when EMBEDDING_MODE=openai_compatible"
        )
    return OpenAICompatibleEmbedder(
        base_url=settings.embedding_api_base_url,
        api_key=settings.embedding_api_key,
        model=settings.embedding_model,
    )
