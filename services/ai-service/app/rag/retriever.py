from __future__ import annotations

import logging
import math
import time
from collections import Counter
from typing import Literal

from app.logging_setup import log_rag_retrieval
from app.rag.embedder import Embedder, cosine_similarity
from app.rag.ingest import DocumentChunk
from app.rag.normalize import (
    GENERIC_QUERY_WORDS,
    extract_concepts,
    normalize_text,
    tokenize,
)
from app.tools.schemas import DocumentChunkResult, SearchDocumentsInput, SearchDocumentsOutput

logger = logging.getLogger("minimix.rag")


class HybridRetriever:
    """
    Hybrid vector + keyword retriever merged via Reciprocal Rank Fusion (RRF)
    and calibrated reranking with explicit low-confidence refusal.
    """

    def __init__(
        self,
        *,
        chunks: list[DocumentChunk],
        embedder: Embedder,
        min_confidence: float = 0.55,
        rrf_k: int = 60,
    ) -> None:
        self._chunks = chunks
        self._embedder = embedder
        self._min_confidence = min_confidence
        self._rrf_k = rrf_k
        self._idf = self._compute_idf(chunks)

    @staticmethod
    def _compute_idf(chunks: list[DocumentChunk]) -> dict[str, float]:
        doc_count = max(len(chunks), 1)
        df: Counter[str] = Counter()
        for chunk in chunks:
            for tok in set(chunk.tokens):
                df[tok] += 1
        return {tok: math.log((doc_count + 1) / (freq + 1)) + 1.0 for tok, freq in df.items()}

    def _keyword_score(self, query_tokens: list[str], query_concepts: set[str], chunk: DocumentChunk) -> float:
        if not query_tokens and not query_concepts:
            return 0.0
        chunk_tok_set = set(chunk.tokens)
        overlap_weight = sum(self._idf.get(tok, 1.0) for tok in set(query_tokens) if tok in chunk_tok_set)
        total_weight = sum(self._idf.get(tok, 1.0) for tok in set(query_tokens)) or 1.0
        lexical_ratio = overlap_weight / total_weight

        concept_ratio = 0.0
        if query_concepts:
            chunk_concepts = set(chunk.concepts)
            concept_ratio = len(query_concepts & chunk_concepts) / len(query_concepts)

        return min(1.0, 0.55 * lexical_ratio + 0.45 * concept_ratio)

    def _rerank_score(
        self,
        *,
        vec_score: float,
        kw_score: float,
        query_tokens: list[str],
        query_concepts: set[str],
        chunk: DocumentChunk,
    ) -> float:
        # Exclude generic words ("policy", "company", etc.) to test real topical overlap
        substantive = [tok for tok in set(query_tokens) if tok not in GENERIC_QUERY_WORDS]
        chunk_concepts = set(chunk.concepts)
        concept_coverage = (
            len(query_concepts & chunk_concepts) / len(query_concepts)
            if query_concepts
            else 0.0
        )

        # Penalize queries containing many ungrounded domain words (e.g., "vacation", "dress")
        grounded_penalty = 1.0
        if substantive:
            concept_matched = sum(1 for tok in substantive if extract_concepts(tok))
            lex_matched = sum(1 for tok in substantive if tok in set(chunk.tokens))
            # If query has NO recognized domain concepts at all, require direct lexical overlap
            if not query_concepts:
                lex_ratio = lex_matched / len(substantive)
                grounded_penalty = 0.25 + 0.75 * lex_ratio
            else:
                # Discount heavily when substantive unknown terms appear in the query
                unknown_count = len(substantive) - max(concept_matched, lex_matched)
                if unknown_count > 0:
                    grounded_penalty = max(0.30, 1.0 - 0.50 * (unknown_count / len(substantive)))

        raw = (0.44 * max(0.0, vec_score) + 0.26 * kw_score + 0.30 * concept_coverage) * grounded_penalty
        return round(min(1.0, max(0.0, raw)), 4)

    async def search(
        self,
        params: SearchDocumentsInput,
        *,
        trace_id: str = "standalone",
    ) -> SearchDocumentsOutput:
        started = time.perf_counter()
        normalized_query = normalize_text(params.query)
        query_tokens = tokenize(params.query)
        query_concepts = extract_concepts(params.query)
        query_vec = self._embedder.embed_texts([params.query])[0]

        candidates = [
            chunk
            for chunk in self._chunks
            if params.language == "all" or chunk.language == params.language
        ]

        vec_scored: list[tuple[DocumentChunk, float]] = [
            (chunk, round(cosine_similarity(query_vec, chunk.embedding), 4))
            for chunk in candidates
        ]
        kw_scored: list[tuple[DocumentChunk, float]] = [
            (chunk, round(self._keyword_score(query_tokens, query_concepts, chunk), 4))
            for chunk in candidates
        ]

        vec_sorted = sorted(vec_scored, key=lambda pair: pair[1], reverse=True)
        kw_sorted = sorted(kw_scored, key=lambda pair: pair[1], reverse=True)

        vec_map = {chunk.chunk_id: score for chunk, score in vec_scored}
        kw_map = {chunk.chunk_id: score for chunk, score in kw_scored}

        rrf_scores: dict[str, float] = {}
        for rank, (chunk, _score) in enumerate(vec_sorted[:10], start=1):
            rrf_scores[chunk.chunk_id] = rrf_scores.get(chunk.chunk_id, 0.0) + 1.0 / (self._rrf_k + rank)
        for rank, (chunk, _score) in enumerate(kw_sorted[:10], start=1):
            rrf_scores[chunk.chunk_id] = rrf_scores.get(chunk.chunk_id, 0.0) + 1.0 / (self._rrf_k + rank)

        by_id = {c.chunk_id: c for c in candidates}
        fused_ids = sorted(rrf_scores.keys(), key=lambda cid: rrf_scores[cid], reverse=True)[:10]

        reranked: list[DocumentChunkResult] = []
        for cid in fused_ids:
            chunk = by_id[cid]
            v_score = vec_map[cid]
            k_score = kw_map[cid]
            r_score = self._rerank_score(
                vec_score=v_score,
                kw_score=k_score,
                query_tokens=query_tokens,
                query_concepts=query_concepts,
                chunk=chunk,
            )
            reranked.append(
                DocumentChunkResult(
                    chunk_id=chunk.chunk_id,
                    doc_id=chunk.doc_id,
                    doc_title=chunk.doc_title,
                    section=chunk.section,
                    language=chunk.language,
                    is_sample=chunk.is_sample,
                    text=chunk.text,
                    vector_score=v_score,
                    keyword_score=k_score,
                    rrf_score=round(rrf_scores[cid], 5),
                    rerank_score=r_score,
                )
            )

        reranked.sort(key=lambda item: (item.rerank_score, item.rrf_score), reverse=True)
        best_score = reranked[0].rerank_score if reranked else 0.0
        confident = best_score >= self._min_confidence
        selected = reranked[: params.top_k] if confident else []
        refusal_reason: Literal["low_retrieval_confidence", "no_matching_documents"] | None = None
        if not reranked:
            refusal_reason = "no_matching_documents"
        elif not confident:
            refusal_reason = "low_retrieval_confidence"

        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        log_rag_retrieval(
            logger,
            {
                "trace_id": trace_id,
                "query": params.query,
                "normalized_query": normalized_query,
                "embedder_mode": self._embedder.mode_name,
                "language_filter": params.language,
                "best_score": best_score,
                "min_confidence": self._min_confidence,
                "refused": not confident,
                "refusal_reason": refusal_reason,
                "latency_ms": latency_ms,
                "top_chunks": [
                    {
                        "chunk_id": c.chunk_id,
                        "doc_title": c.doc_title,
                        "section": c.section,
                        "language": c.language,
                        "vector_score": c.vector_score,
                        "keyword_score": c.keyword_score,
                        "rrf_score": c.rrf_score,
                        "rerank_score": c.rerank_score,
                    }
                    for c in reranked[: params.top_k]
                ],
            },
        )

        return SearchDocumentsOutput(
            query=params.query,
            normalized_query=normalized_query,
            embedder_mode=self._embedder.mode_name,
            confident=confident,
            best_score=best_score,
            min_confidence=self._min_confidence,
            refusal_reason=refusal_reason,
            chunks=selected,
            latency_ms=latency_ms,
        )
