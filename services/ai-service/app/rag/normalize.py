from __future__ import annotations

import re

# Arabic diacritics (harakat + superscript alef) and tatweel (kashida)
_AR_DIACRITICS_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670]")
_AR_TATWEEL_RE = re.compile(r"\u0640+")
_TOKEN_RE = re.compile(r"[a-zA-Z0-9\u0621-\u063A\u0641-\u064A\u066E-\u06D3]+")

# Stopwords kept minimal so domain terms remain untouched
_STOPWORDS = frozenset(
    {
        "the", "a", "an", "is", "are", "was", "were", "what", "when", "where", "how",
        "does", "do", "did", "our", "my", "your", "their", "about", "for", "from",
        "into", "with", "and", "or", "in", "on", "of", "to", "by", "at", "can", "say",
        "what's", "we", "i", "it", "this", "that", "as", "be", "have", "has", "any",
        "ما", "هو", "هي", "هل", "عن", "في", "من", "على", "الى", "إلى", "مع", "او",
        "و", "التي", "الذي", "هذا", "هذه", "كم", "متى", "كيف", "لنا", "لدينا", "بشان",
        "بشأن", "تنص", "يقول",
    }
)

# Shared bilingual domain concept axes for cross-lingual retrieval (EN <-> AR)
# Deliberately excludes generic words like "policy"/"سياسة"/"company" so unrelated
# policy questions do not false-match Risk Policy chunks.
CONCEPT_LEXICON: dict[str, tuple[str, ...]] = {
    "risk": ("risk", "risks", "مخاطر", "المخاطر"),
    "leverage": ("leverage", "ratio", "رافعه", "رافعة", "الرافعه", "الرافعة", "مضاعفه"),
    "margin": ("margin", "call", "هامش", "الهامش", "نداء"),
    "stopout": ("stop", "stopout", "stop-out", "liquidation", "اغلاق", "تلقائي", "تصفيه"),
    "drawdown": ("drawdown", "loss", "daily", "خساره", "خسارة", "تراجع", "يومي", "يوميه"),
    "concentration": ("concentration", "utilization", "تركز", "استخدام", "محفظه", "محفظة"),
    "hours": ("hour", "hours", "schedule", "open", "close", "time", "ساعه", "ساعات", "اوقات", "موعد", "توقيت"),
    "settlement": ("settlement", "cutoff", "statement", "break", "تسويه", "قطع", "كشوف", "توقف"),
    "maintenance": ("maintenance", "window", "saturday", "صيانه", "صيانة", "نافذه", "سبت"),
    "overnight": ("overnight", "weekend", "gap", "friday", "sunday", "تبييت", "اسبوع", "جمعه", "احد", "فجوات"),
    "tiered": ("tier", "tiered", "large", "notional", "متدرج", "كبيره", "اسميه", "تخفيض"),
    "gold": ("gold", "xau", "metal", "metals", "precious", "ذهب", "الذهب", "معادن", "ثمينه"),
    "fx": ("fx", "forex", "eurusd", "currency", "currencies", "عملات", "يورو", "فوركس"),
    "equity": ("equity", "equities", "stock", "stocks", "aapl", "apple", "سهم", "اسهم", "امريكيه", "ابل"),
    "crypto": ("crypto", "btc", "bitcoin", "بتكوين", "بيتكوين"),
    "retail": ("retail", "account", "accounts", "افراد", "حساب", "حسابات"),
}

# Generic meta words ignored when computing out-of-vocabulary penalty
GENERIC_QUERY_WORDS = frozenset(
    {
        "policy", "policies", "rule", "rules", "limit", "limits", "maximum", "max", "min",
        "minimum", "company", "platform", "trading", "trade", "tell", "explain", "allowed",
        "سياسه", "سياسة", "قواعد", "قاعده", "حد", "حدود", "اقصي", "أقصى", "ادني", "شركه",
        "شركة", "منصه", "تداول", "بخصوص", "اخبرني", "اشرح", "مسموح", "مالي", "ماليه", "مالية",
        "say", "says", "class", "asset", "assets", "فئه", "اصل", "اصول",
    }
)


def normalize_arabic(text: str) -> str:
    """Normalize Arabic variants (diacritics, tatweel, Alef, Ya, Ta Marbuta, Hamza)."""
    cleaned = _AR_DIACRITICS_RE.sub("", text)
    cleaned = _AR_TATWEEL_RE.sub("", cleaned)
    cleaned = re.sub(r"[إأآٱ]", "ا", cleaned)
    cleaned = cleaned.replace("ى", "ي")
    cleaned = cleaned.replace("ة", "ه")
    cleaned = cleaned.replace("ؤ", "و").replace("ئ", "ي")
    return cleaned


def _stem_english(token: str) -> str:
    if len(token) <= 3 or not token.isascii():
        return token
    if token.endswith("ies") and len(token) > 4:
        return token[:-3] + "y"
    if token.endswith("ing") and len(token) > 5:
        return token[:-3]
    if token.endswith("es") and len(token) > 4:
        return token[:-2]
    if token.endswith("s") and not token.endswith("ss") and len(token) > 3:
        return token[:-1]
    return token


def _strip_arabic_prefix(token: str) -> str:
    # Strip definite article "ال" or combined prepositions ("وال", "بال", "لل") when root stays >= 3 chars
    if re.search(r"[\u0600-\u06FF]", token):
        if token.startswith(("وال", "بال", "كال", "فال")) and len(token) >= 6:
            return token[3:]
        if token.startswith("لل") and len(token) >= 5:
            return token[2:]
        if token.startswith("ال") and len(token) >= 5:
            return token[2:]
        if token.startswith("و") and len(token) >= 4:
            return token[1:]
    return token


def normalize_text(text: str) -> str:
    """Normalize mixed Arabic/English text for indexing and keyword matching."""
    return normalize_arabic(text).lower().strip()


def tokenize(text: str) -> list[str]:
    """Return normalized, stopword-filtered tokens for both Arabic and English."""
    norm = normalize_text(text)
    raw_tokens = _TOKEN_RE.findall(norm)
    out: list[str] = []
    for tok in raw_tokens:
        if tok in _STOPWORDS:
            continue
        if re.search(r"[\u0600-\u06FF]", tok):
            stripped = _strip_arabic_prefix(tok)
            if stripped not in _STOPWORDS and len(stripped) >= 2:
                out.append(stripped)
        else:
            stemmed = _stem_english(tok)
            if stemmed not in _STOPWORDS and len(stemmed) >= 2:
                out.append(stemmed)
    return out


# Precompute normalized token -> concept axis map
_TOKEN_TO_CONCEPTS: dict[str, list[str]] = {}
for _concept, _words in CONCEPT_LEXICON.items():
    for _word in _words:
        for _tok in tokenize(_word):
            _TOKEN_TO_CONCEPTS.setdefault(_tok, [])
            if _concept not in _TOKEN_TO_CONCEPTS[_tok]:
                _TOKEN_TO_CONCEPTS[_tok].append(_concept)


def extract_concepts(text: str) -> set[str]:
    """Extract canonical cross-lingual concept tags shared by Arabic and English."""
    concepts: set[str] = set()
    for tok in tokenize(text):
        for c in _TOKEN_TO_CONCEPTS.get(tok, ()):
            concepts.add(c)
    return concepts


def detect_language(text: str) -> str:
    return "ar" if re.search(r"[\u0600-\u06FF]", text) else "en"
