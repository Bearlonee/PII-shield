import re
import secrets
import hashlib
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional

from werkzeug.security import generate_password_hash, check_password_hash

# =========================
# PASSWORD SECURITY
# =========================
def hash_password(pw: str) -> str:
    return generate_password_hash(pw)

def verify_password(pw: str, h: str) -> bool:
    # correct order: (stored_hash, candidate_password)
    return check_password_hash(h, pw)

# =========================
# PASSWORD RESET HELPERS
# =========================
def generate_reset_token() -> str:
    return secrets.token_urlsafe(32)

def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

def reset_expiry(minutes: int = 15) -> datetime:
    return datetime.utcnow() + timedelta(minutes=minutes)

# =========================
# REGEX PATTERNS
# =========================
EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"\b(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,3}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b")
CREDIT_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")

# Malaysian-specific patterns
# Malaysian IC/NRIC format: YYMMDD-PB-G### or YYMMDDPBG### (e.g., 950101-10-1234 or 950101101234)
MALAYSIAN_IC_RE = re.compile(
    r'\b\d{6}-?\d{2}-?[A-Z]?\d{3,4}\b'
)

# Malaysian phone numbers: Mobile (01X-XXX XXXX) or Landline (0X-XXX XXXX)
# Also supports +60 format
# Using non-capturing groups (?:...) so findall() returns strings, not tuples
MALAYSIAN_PHONE_RE = re.compile(
    r'(?:\+?60[-.\s]?)?(?:0?1[0-9]|0[2-9])[-.\s]?\d{1,4}[-.\s]?\d{4,6}'
)

# =========================
# RISK SCORING
# =========================
RISK_WEIGHTS: Dict[str, int] = {
    "email": 5,
    "phone": 5,
    "credit_card": 10,
    "malaysian_ic": 9,  # High risk - national ID
    "person": 3,     # PER
    "location": 2,   # LOC
    "org": 1,        # ORG
    "unknown": 1,
}

# =========================
# Luhn validation (Credit Cards)
# =========================
def luhn_ok(s: str) -> bool:
    digits = [int(d) for d in re.sub(r"\D", "", s)]
    if not (13 <= len(digits) <= 19):
        return False
    checksum = 0
    parity = len(digits) % 2
    for i, d in enumerate(digits):
        if i % 2 == parity:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0

# =========================
# MASKING HELPERS
# =========================
def mask_email(v: str) -> str:
    v = (v or "").strip()
    if "@" not in v:
        return "****"
    name, domain = v.split("@", 1)
    if len(name) <= 2:
        masked = "*" * len(name)
    else:
        masked = name[:2] + "*" * (len(name) - 2)
    return f"{masked}@{domain}"

def mask_phone(v: str) -> str:
    digits = re.sub(r"\D", "", v or "")
    if len(digits) < 6:
        return "****"
    return "*" * (len(digits) - 4) + digits[-4:]

def mask_credit_card(v: str) -> str:
    digits = re.sub(r"\D", "", v or "")
    if len(digits) < 8:
        return "****"
    return "*" * (len(digits) - 4) + digits[-4:]

def mask_malaysian_ic(v: str) -> str:
    """Mask Malaysian IC: YYMMDD-PB-G### -> YYMMDD-**-****"""
    v = (v or "").strip()
    # Remove dashes for processing
    cleaned = re.sub(r"[-\s]", "", v)
    if len(cleaned) < 8:
        return "****"
    # Show first 6 digits (date), mask the rest
    if len(cleaned) >= 12:
        return cleaned[:6] + "-**-****"
    return cleaned[:6] + "-" + "*" * (len(cleaned) - 6)

def mask_generic(v: str) -> str:
    v = (v or "").strip()
    if not v:
        return "****"
    if len(v) <= 3:
        return "*" * len(v)
    return v[:2] + "*" * (len(v) - 2)

def mask_value(pii_type: str, raw_value: str) -> str:
    t = (pii_type or "").lower()
    if t == "email":
        return mask_email(raw_value)
    if t == "phone":
        return mask_phone(raw_value)
    if t == "credit_card":
        return mask_credit_card(raw_value)
    if t == "malaysian_ic":
        return mask_malaysian_ic(raw_value)
    # org/person/location -> mask lightly
    return mask_generic(raw_value)

# =========================
# NORMALIZE FINDINGS (single schema)
# =========================
def normalize_findings(findings: Optional[List[Any]]) -> List[Dict[str, Any]]:
    """
    Output schema ALWAYS:
    {
      "type": str,
      "confidence": float,
      "raw_value": str,
      "masked_value": str,
      "item_risk": int
    }

    Accepts older schemas:
    - {"type": "...", "value": "..."} / {"text": "..."} / {"match": "..."}
    - already-normalized
    """
    findings = findings or []
    out: List[Dict[str, Any]] = []

    for f in findings:
        if not isinstance(f, dict):
            raw = str(f)
            t = "unknown"
            out.append({
                "type": t,
                "confidence": 0.5,
                "raw_value": raw,
                "masked_value": "****",
                "item_risk": RISK_WEIGHTS.get(t, 1),
            })
            continue

        t = (f.get("type") or f.get("entity") or f.get("label") or "unknown").lower().strip()

        raw = (
            f.get("raw_value")
            or f.get("value")
            or f.get("match")
            or f.get("text")
            or ""
        )
        raw = str(raw)

        conf = f.get("confidence")
        if conf is None:
            conf = f.get("score")
        if conf is None:
            conf = 0.85

        masked = f.get("masked_value")
        if not masked:
            masked = mask_value(t, raw)

        item_risk = f.get("item_risk")
        if item_risk is None:
            item_risk = RISK_WEIGHTS.get(t, 1)

        out.append({
            "type": t,
            "confidence": float(conf),
            "raw_value": raw,
            "masked_value": str(masked),
            "item_risk": int(item_risk),
        })

    return out

def compute_risk(findings: Optional[List[Dict[str, Any]]]) -> float:
    """
    Calculate final risk score using the formula:
    Final Score = min(100, Σ(Count_i × Weight_i) / 1.5)
    
    Where:
    - Count_i = number of occurrences of each PII type
    - Weight_i = weight assigned to that PII type (from RISK_WEIGHTS)
    - 1.5 = heuristic damping factor
    - Result is capped at 100
    """
    findings = normalize_findings(findings)
    
    # Count occurrences of each PII type
    type_counts: Dict[str, int] = {}
    for f in findings:
        pii_type = (f.get("type") or "unknown").lower().strip()
        type_counts[pii_type] = type_counts.get(pii_type, 0) + 1
    
    # Calculate: Σ(Count_i × Weight_i)
    weighted_sum = 0.0
    for pii_type, count in type_counts.items():
        weight = RISK_WEIGHTS.get(pii_type, 1)
        weighted_sum += count * weight
    
    # Apply damping factor and cap at 100
    final_score = min(100.0, weighted_sum / 1.5)
    
    return round(final_score, 2)  # Round to 2 decimal places
