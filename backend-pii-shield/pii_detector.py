import re
from typing import Dict, Any, List, Iterable, Tuple

import os
from utils import (
    EMAIL_RE, PHONE_RE, CREDIT_CARD_RE,
    MALAYSIAN_IC_RE, MALAYSIAN_PHONE_RE,
    luhn_ok, mask_value, RISK_WEIGHTS
)

# -------------------------
# OPTIONAL: BERT NER
# -------------------------
_NER_PIPE = None

def _get_ner_pipe():
    """
    Lazy-load transformers pipeline.
    If transformers/torch not installed, we just skip NER.
    
    Supports Malaysian PII detection via multilingual models:
    - Default: "dslim/bert-base-NER" (English)
    - Malaysian: "Davlan/bert-base-multilingual-cased-ner-hrl" (Multilingual, includes Malay)
    
    Set NER_MODEL environment variable to switch models.
    """
    global _NER_PIPE
    if _NER_PIPE is not None:
        return _NER_PIPE

    try:
        from transformers import pipeline
        
        # Allow switching models via environment variable
        # For Malaysian PII, use: "Davlan/bert-base-multilingual-cased-ner-hrl"
        model_name = os.getenv(
            "NER_MODEL", 
            "dslim/bert-base-NER"  # Default: English NER
        )
        
        _NER_PIPE = pipeline(
            task="ner",
            model=model_name,
            aggregation_strategy="simple",
        )
        print(f"[PII DETECTOR] Loaded NER model: {model_name}")
    except Exception as e:
        print(f"[PII DETECTOR] Failed to load NER model: {e}")
        _NER_PIPE = None

    return _NER_PIPE


def _map_ner_label(label: str) -> str:
    """
    dslim/bert-base-NER commonly produces: PER, ORG, LOC, MISC
    Sometimes key may be "entity" not "entity_group".
    """
    label = (label or "").upper().strip()

    # handle BIO prefixes just in case (B-ORG, I-PER, etc.)
    if "-" in label:
        label = label.split("-", 1)[1]

    if label in ("PER", "PERSON"):
        return "person"
    if label == "ORG":
        return "org"
    if label in ("LOC", "LOCATION", "GPE"):
        return "location"
    return "unknown"


def _clean_token(s: str) -> str:
    """
    Normalize token/entity text:
    - remove transformer wordpiece markers
    - collapse whitespace
    - strip leading/trailing punctuation noise
    - drop punctuation-only tokens
    """
    s = (s or "").replace("\x00", " ")
    s = s.replace("##", "")
    s = re.sub(r"\s+", " ", s).strip()

    # strip common boundary punctuation (keep internal punctuation)
    s = s.strip(" \t\r\n\"'`.,;:()[]{}<>|\\/")

    if not s:
        return ""

    # drop if it's just punctuation/symbols/underscores
    if re.fullmatch(r"[\W_]+", s):
        return ""

    return s


def _norm_key(pii_type: str, raw_value: str) -> Tuple[str, str]:
    """
    Dedup key (case-insensitive, whitespace-normalized)
    """
    t = (pii_type or "unknown").lower().strip()
    v = re.sub(r"\s+", " ", (raw_value or "").strip()).lower()
    return (t, v)


def _iter_chunks(text: str, max_chars: int = 4500, overlap: int = 500) -> Iterable[str]:
    """
    Chunk long pages so NER doesn't choke / lag.
    Adds overlap so entities split across boundaries are less likely to break.
    """
    text = (text or "").replace("\x00", " ")
    if max_chars <= 0:
        yield text
        return

    step = max_chars - max(0, overlap)
    if step <= 0:
        step = max_chars

    for i in range(0, len(text), step):
        yield text[i:i + max_chars]


def _is_valid_pii(pii_type: str, raw_value: str) -> bool:
    """
    Validate if a detected entity is actually valid PII.
    Filters out false positives like short words, abbreviations, etc.
    """
    if not raw_value or len(raw_value.strip()) == 0:
        return False
    
    # Remove extra whitespace for validation
    value = raw_value.strip()
    
    # Minimum length requirements by type
    min_lengths = {
        "person": 3,      # At least 3 chars for names (e.g., "Ali", "Lee")
        "org": 4,         # At least 4 chars for organizations
        "location": 3,    # At least 3 chars for locations
        "email": 5,       # At least 5 chars (e.g., "a@b.c")
        "phone": 9,       # Already validated in regex
        "credit_card": 13, # Already validated
        "malaysian_ic": 12, # Already validated
    }
    
    min_len = min_lengths.get(pii_type, 3)
    if len(value) < min_len:
        return False
    
    # Filter out pure numbers (unless it's a phone/credit card/IC)
    if value.isdigit() and pii_type not in ("phone", "credit_card", "malaysian_ic"):
        return False
    
    # Filter out single letters or very short abbreviations
    if len(value) <= 2:
        return False
    
    # Filter out common false positives (single words that are too short)
    if pii_type in ("org", "person", "location"):
        # Must have at least 3 characters for org/person/location
        if len(value) < 3:
            return False
        
        # Filter out very short words that are likely not PII
        # Common abbreviations and fragments
        common_false_positives = {
            "mo", "telef", "putraj", "jpj", "utm", "ibm", "api", "url", "http", 
            "www", "com", "org", "net", "gov", "edu", "my", "uk", "us", "id",
            "no", "yes", "ok", "hi", "mr", "ms", "dr", "prof", "unit",
            "page", "link", "menu", "home", "about", "contact", "tel", "fax",
            "email", "phone", "address", "name", "date", "time", "year",
            # Malaysian common words
            "jabatan", "bahagian", "unit", "seksyen", "cawangan", "pejabat"
        }
        
        value_lower = value.lower()
        # For PERSON names, skip common false positives check to catch more names
        # For other types, filter out common false positives
        if pii_type != "person" and value_lower in common_false_positives:
            return False
        
        # For PERSON names, be more careful to avoid false positives
        # Many names are single words (e.g., "Fashli", "Mardhiah", "Kalaiarasu")
        if pii_type == "person":
            value_lower = value.lower()
            
            # Single-word names must be at least 4 characters and look like names
            if " " not in value:
                if len(value) < 4:
                    return False
                # Single words that are too common or look like other things
                common_words = {
                    'page', 'link', 'menu', 'home', 'about', 'contact', 'tel', 'fax',
                    'email', 'phone', 'address', 'name', 'date', 'time', 'year',
                    'staff', 'member', 'faculty', 'department', 'university', 'college',
                    'school', 'office', 'position', 'title', 'lecturer', 'professor',
                    'director', 'manager', 'senior', 'junior', 'assistant', 'head',
                    'chief', 'officer', 'executive', 'coordinator', 'specialist',
                    'search', 'show', 'all', 'next', 'previous', 'page', 'no'
                }
                if value_lower in common_words:
                    return False
            # Multi-word names (like "Nurul Mardhiah Binti Harun") are more likely to be real names
            else:
                words = value_lower.split()
                
                # Extensive list of non-name words
                non_name_words = {
                    'page', 'link', 'menu', 'home', 'about', 'contact', 'tel', 'fax',
                    'email', 'phone', 'address', 'name', 'date', 'time', 'year',
                    'staff', 'member', 'faculty', 'department', 'university', 'college',
                    'school', 'office', 'position', 'title', 'lecturer', 'professor',
                    'director', 'manager', 'senior', 'junior', 'assistant', 'head',
                    'chief', 'officer', 'executive', 'coordinator', 'specialist',
                    'search', 'show', 'all', 'next', 'previous', 'page', 'no', 'yes',
                    'system', 'programme', 'program', 'certificate', 'diploma', 'bachelor',
                    'masters', 'admission', 'guidelines', 'online', 'application', 'scholarship',
                    'alumni', 'background', 'strategic', 'objectives', 'global', 'partnerships',
                    'sustainability', 'leadership', 'chancellor', 'chairman', 'board', 'governors',
                    'vice', 'senate', 'management', 'research', 'training', 'consultancy',
                    'centre', 'center', 'foundation', 'languages', 'general', 'studies',
                    'graduate', 'planning', 'careers', 'quicklinks', 'news', 'events',
                    'campus', 'life', 'health', 'psychology', 'clinic', 'creative', 'arts',
                    'design', 'medicine', 'pharmacy', 'safety', 'biomedical', 'engineering',
                    'collaborative', 'partnership', 'traditional', 'complementary', 'nursing',
                    'allied', 'sciences', 'social', 'recruitment', 'laboratory', 'webmail',
                    'human', 'resource', 'library', 'student', 'information', 'management',
                    'hub', 'request', 'policy', 'bank', 'committee', 'repository', 'find',
                    'programmes', 'browse', 'campus', 'colleges', 'central', 'kota', 'kinabalu',
                    'kuching', 'admission', 'link', 'online', 'payment', 'options', 'financial',
                    'aid', 'procedures', 'international', 'admissions', 'download', 'brochures',
                    'forms', 'uoc', 'health', 'psychology', 'clinic', 'news', 'events', 'careers',
                    'privacy', 'notice', 'visit', 'facebook', 'instagram', 'twitter', 'linkedin',
                    'pinterest', 'youtube', 'rss', 'persiaran', 'bestari', 'cyber', 'selangor',
                    'darul', 'ehsan', 'malaysia', 'penang', 'lorong', 'pauh', 'jaya', 'taman',
                    'permatang', 'pulau', 'pinang', 'johor', 'baharu', 'austin', 'mount',
                    'complaints', 'unit', 'helpdesk', 'support', 'ticket', 'click', 'here',
                    'mobility', 'engagement', 'industrial', 'placement', 'finance', 'transcript',
                    'matters', 'examination', 'slip', 'issuance', 'visa', 'existing', 'renewals',
                    'hostel', 'accommodation', 'check', 'process', 'other', 'view', 'details',
                    'massino', 'education', 'sdn', 'bhd', 'intown', 'demo', 'go', 'up'
                }
                
                # Check if any word is a non-name word
                if any(word in non_name_words for word in words):
                    return False
                
                # Check for common non-name phrases
                skip_phrases = {
                    'email address', 'phone number', 'contact us', 'staff directory',
                    'faculty of', 'department of', 'university of', 'college of',
                    'student information', 'management system', 'helpdesk support',
                    'ticket click', 'click here', 'view details', 'process hostel',
                    'complaints management', 'unit admission', 'academic collaboration',
                    'global mobility', 'program global', 'engagement industrial',
                    'partnership graduate', 'placement finance', 'transcript matters',
                    'examination slip', 'issuance student', 'visa unit', 'existing student',
                    'visa renewals', 'hostel accommodation', 'unit check', 'other matters',
                    'admission link', 'general enquiry', 'other enquiries', 'urgent notice',
                    'dated northern', 'region southern', 'region complaints', 'management unit',
                    'admission academic', 'collaboration global', 'mobility program',
                    'global engagement', 'industrial partnership', 'graduate placement',
                    'finance urgent', 'notice dated', 'massino education', 'center sdn',
                    'sdn bhd', 'programme enquiries', 'new students', 'lorong pauh',
                    'jaya taman', 'pauh jaya', 'permatang pauh', 'pulau pinang',
                    'jalan austin', 'taman mount', 'austin johor', 'baharu complaints',
                    'management unit', 'helpdesk support', 'ticket click', 'here admission',
                    'collaborative partnership', 'global mobility', 'program global',
                    'engagement industrial', 'partnership graduate', 'placement helpdesk',
                    'support ticket', 'click here', 'transcript matters', 'examination slip',
                    'issuance student', 'visa unit', 'existing student', 'visa renewals',
                    'helpdesk support', 'ticket click', 'here click', 'here hostel',
                    'accommodation unit', 'check process', 'hostel complaints', 'other matters',
                    'view details', 'hub student', 'information management', 'request policy',
                    'bank committee', 'repository find', 'programmes certificate', 'foundation diploma',
                    'bachelor masters', 'about campus', 'life admission', 'faculties centres',
                    'news events', 'leadership psychology', 'clinic quicklinks', 'students staff',
                    'quicklinks contact', 'research colleges', 'cyberjaya college', 'central cyberjaya',
                    'college kota', 'kinabalu cyberjaya', 'college kuching', 'admission link',
                    'guidelines online', 'application scholarship', 'university uoc', 'alumni background',
                    'about strategic', 'objectives global', 'partnerships affiliate', 'colleges sustainability',
                    'leadership chancellor', 'pro chancellor', 'chairman board', 'governors vice',
                    'chancellor senate', 'senior management', 'research training', 'consultancy halal',
                    'science centre', 'executive centre', 'lifelong learning', 'excell faculties',
                    'centres faculty', 'health school', 'nursing school', 'traditional complementary',
                    'medicine faculty', 'business technology', 'faculty creative', 'arts design',
                    'faculty medicine', 'faculty pharmacy', 'faculty psychology', 'social sciences',
                    'faculty safety', 'health school', 'biomedical engineering', 'centre collaborative',
                    'partnership centre', 'foundation languages', 'general studies', 'centre graduate',
                    'studies odl', 'apel centre', 'contact staff', 'planning careers', 'uoc staff',
                    'directory staff', 'quicklinks home', 'university staff', 'planning staff',
                    'directory search', 'name search', 'name department', 'department show',
                    'all faculty', 'medicine faculty', 'pharmacy malaysian', 'student recruitment',
                    'faculty allied', 'health sciences', 'faculty psychology', 'social sciences',
                    'center foundation', 'languages general', 'studies centre', 'languages general',
                    'studies faculty', 'business technology', 'faculty nursing', 'faculty safety',
                    'health laboratory', 'staff directory', 'researcher no', 'yes position',
                    'email department', 'academic management', 'development department', 'student experience',
                    'global engagement', 'sege admin', 'assistant faculty', 'medicine senior',
                    'lecturer email', 'faculty pharmacy', 'dr prakash', 'doddaballapur ramaiah',
                    'associate professor', 'email faculty', 'medicine phang', 'mun yee lecturer',
                    'email faculty', 'allied health', 'sciences muhammad', 'firdaus bin',
                    'mohd isa', 'education counselor', 'email malaysian', 'student recruitment',
                    'prof shukiman', 'bin ismail', 'assistant professor', 'email faculty',
                    'medicine vickneswaran', 'ranggasamy assistant', 'lecturer email',
                    'centre languages', 'general studies', 'kala raani', 'chandra guindan',
                    'senior lecturer', 'email faculty', 'nursing nurul', 'adilla hayat',
                    'jamaluddin lecturer', 'email faculty', 'pharmacy dr', 'reishmi devan',
                    'basu assistant', 'lecturer email', 'faculty traditional', 'complimentary medicine',
                    'chow hwee', 'cheun lecturer', 'email faculty', 'psychology social',
                    'sciences nur', 'sajidah binti', 'mohamad sirat', 'lecturer email',
                    'faculty safety', 'health nur', 'ain natasha', 'binti che',
                    'razali executive', 'email faculty', 'safety health', 'nor aqilah',
                    'binti sulaiman', 'executive email', 'centre languages', 'general studies',
                    'campus university', 'cyberjaya uoc', 'persiaran bestari', 'cyber selangor',
                    'darul ehsan', 'malaysia programmes', 'certificate diploma', 'bachelor masters',
                    'phd research', 'browse all', 'admission online', 'application online',
                    'payment options', 'financial aid', 'options guidelines', 'procedures international',
                    'admissions download', 'brochures forms', 'university background', 'sustainability',
                    'faculties centres', 'staff planning', 'uoc health', 'psychology clinic',
                    'research training', 'consultancy campus', 'life uoc', 'news quicklinks',
                    'contact quicklinks', 'students research', 'events careers', 'university cyberjaya',
                    'uoc du053', 'privacy notice', 'visit facebook', 'visit instagram',
                    'visit twitter', 'visit linkedin', 'home rims', 'demo go', 'up menu'
                }
                if any(phrase in value_lower for phrase in skip_phrases):
                    return False
                
                # Allow Malaysian name connectors (Binti, Bin, a/p, A/L, @)
                # These are valid name parts - if present, it's likely a real name
                malaysian_connectors = {'binti', 'bin', 'a/p', 'a/l', '@'}
                if any(connector in value_lower for connector in malaysian_connectors):
                    # Malaysian names with connectors are almost always valid
                    return True
                
                # For multi-word names without connectors, be more strict
                # Must not look like menu items, program names, etc.
                if len(words) > 4:  # Very long phrases are usually not names
                    return False
        else:
            # For org and location, keep stricter filtering
            # Filter out values that are just common words (check if it's a single common word)
            if " " not in value and len(value) <= 6:
                # Very short single words are likely false positives
                if len(value) <= 4:
                    return False
            
            # For organizations, require at least 4 characters or multiple words
            if pii_type == "org":
                if len(value) < 4:
                    return False
                # Single word orgs should be longer
                if " " not in value and len(value) < 5:
                    return False
    
    # Filter out values that are just punctuation or symbols
    if re.fullmatch(r"[\W_]+", value):
        return False
    
    # Filter out values that are mostly numbers with a few letters
    # For person names, be more lenient - allow some numbers (e.g., "John2", "Ahmad123")
    if pii_type == "person":
        digit_count = sum(1 for c in value if c.isdigit())
        if digit_count > len(value) * 0.7:  # More than 70% digits (more lenient for names)
            return False
    elif pii_type in ("org", "location"):
        digit_count = sum(1 for c in value if c.isdigit())
        if digit_count > len(value) * 0.5:  # More than 50% digits
            return False
    
    return True


def _add_result(results: List[Dict[str, Any]], pii_type: str, confidence: float, raw_value: str):
    """
    Centralized schema creation so output is always consistent.
    """
    pii_type = (pii_type or "unknown").lower().strip()
    raw_value = _clean_token(raw_value)

    if not raw_value:
        return

    # Validate that this is actually valid PII
    if not _is_valid_pii(pii_type, raw_value):
        return

    results.append({
        "type": pii_type,
        "confidence": float(confidence) if confidence is not None else 0.80,
        "raw_value": raw_value,
        "masked_value": mask_value(pii_type, raw_value),
        "item_risk": int(RISK_WEIGHTS.get(pii_type, 1)),
    })


def detect_pii(text: str) -> List[Dict[str, Any]]:
    """
    Returns normalized findings (backend stable schema):
    { type, confidence, raw_value, masked_value, item_risk }
    """
    results: List[Dict[str, Any]] = []
    if not text:
        return results

    # -------------------------
    # REGEX DETECTION (high precision)
    # -------------------------
    for m in EMAIL_RE.findall(text):
        _add_result(results, "email", 0.95, m)

    for m in PHONE_RE.findall(text):
        digits = re.sub(r"\D", "", m or "")
        # keep reasonable range
        if len(digits) < 9 or len(digits) > 15:
            continue
        _add_result(results, "phone", 0.90, m)

    for m in CREDIT_CARD_RE.findall(text):
        if not luhn_ok(m):
            continue
        _add_result(results, "credit_card", 0.98, m)

    # -------------------------
    # MALAYSIAN-SPECIFIC PATTERNS
    # -------------------------
    for m in MALAYSIAN_IC_RE.findall(text):
        # Validate: should be 12-14 characters total (with/without dashes)
        cleaned = re.sub(r"[-\s]", "", m)
        if 12 <= len(cleaned) <= 14:
            _add_result(results, "malaysian_ic", 0.95, m)

    for m in MALAYSIAN_PHONE_RE.findall(text):
        digits = re.sub(r"\D", "", m or "")
        # Malaysian phone: 10-12 digits (with country code)
        if 10 <= len(digits) <= 12:
            _add_result(results, "phone", 0.90, m)

    # -------------------------
    # MALAYSIAN NAME PATTERN DETECTION (Strict - Only for names with connectors)
    # -------------------------
    # Only detect Malaysian names with specific connectors: Binti, Bin, a/p, A/L, @
    # Examples: "Nurul Hanisah Binti Md Yunos", "Fashli Syafiq Bin Abd Razak", 
    #           "Kala Raani a/p Chandra Guindan", "Nurul Adilla @ Hayat Jamaluddin"
    # This is very strict to avoid false positives
    malaysian_name_pattern = re.compile(
        r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\s+(?:Binti|Bin|binti|bin|a/p|A/L|a/l|@)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?(?:\s+[A-Z][a-z]+)?)\b',
        re.IGNORECASE
    )
    
    # Find Malaysian names with connectors (very strict - only these patterns)
    for match in malaysian_name_pattern.findall(text):
        name = match.strip()
        if 8 <= len(name) <= 100:  # Reasonable name length
            name_lower = name.lower()
            # Skip if it contains common non-name words
            skip_phrases = {'email', 'phone', 'address', 'contact', 'department', 'faculty',
                           'university', 'college', 'school', 'office', 'position', 'title',
                           'lecturer', 'professor', 'director', 'manager', 'staff', 'member',
                           'senior', 'junior', 'assistant', 'executive', 'admin', 'system',
                           'programme', 'program', 'certificate', 'diploma', 'bachelor',
                           'masters', 'admission', 'guidelines', 'online', 'application'}
            if not any(phrase in name_lower for phrase in skip_phrases):
                # Check if it has at least 2 capitalized words
                words = name.split()
                capitalized = [w for w in words if w and w[0].isupper()]
                if len(capitalized) >= 2:
                    _add_result(results, "person", 0.75, name)
    
    # REMOVED: Multi-word name pattern detection - it was too aggressive and created false positives
    # Relying on BERT NER for multi-word names without connectors
    
    # -------------------------
    # BERT NER (ORG/PER/LOC)
    # -------------------------
    ner = _get_ner_pipe()

    # TUNE: reduce noisy ORG spam and false positives
    # Lower threshold for person names to catch more names
    NER_MIN_CONF_PERSON = 0.30  # Very low threshold for person names to catch more (was 0.50)
    NER_MIN_CONF_OTHER = 0.90   # Higher threshold for org/location to reduce false positives
    MAX_TOTAL_CHARS = 200000  # Increased to process even more text (was 100000)

    if ner:
        try:
            total_text_len = len(text)
            # Process all text if it's under the limit, otherwise truncate
            bounded = text[:MAX_TOTAL_CHARS] if total_text_len > MAX_TOTAL_CHARS else text
            print(f"[PII DETECTOR] Processing {len(bounded)} chars out of {total_text_len} total text chars")
            if total_text_len > MAX_TOTAL_CHARS:
                print(f"[PII DETECTOR] WARNING: Text truncated! Some names may be missed. Consider increasing MAX_TOTAL_CHARS.")
            person_detections = 0
            person_filtered = 0
            chunk_count = 0
            for chunk in _iter_chunks(bounded, max_chars=4500, overlap=500):
                chunk_count += 1
                ents = ner(chunk) or []
                for e in ents:
                    label = e.get("entity_group") or e.get("entity") or ""
                    pii_type = _map_ner_label(label)

                    raw = e.get("word") or e.get("text") or ""
                    score = float(e.get("score") or 0.0)

                    # Use different confidence thresholds based on type
                    min_conf = NER_MIN_CONF_PERSON if pii_type == "person" else NER_MIN_CONF_OTHER
                    if score < min_conf:
                        if pii_type == "person":
                            person_filtered += 1
                        continue
                    
                    # Skip unknown types
                    if pii_type == "unknown":
                        continue
                    
                    # Additional validation: clean and check before adding
                    cleaned = _clean_token(raw)
                    if not cleaned:
                        if pii_type == "person":
                            person_filtered += 1
                        continue
                    
                    # Track person detections before filtering
                    if pii_type == "person":
                        person_detections += 1
                        print(f"[PII DETECTOR] Person detected by BERT: '{cleaned}' (score: {score:.2f}, length: {len(cleaned)})")
                    
                    # Apply filtering for BERT results
                    if not _is_valid_pii(pii_type, cleaned):
                        if pii_type == "person":
                            person_filtered += 1
                            print(f"[PII DETECTOR] Person filtered out: '{cleaned}' (failed validation)")
                        continue

                    # Add the result
                    _add_result(results, pii_type, score, cleaned)
            
            print(f"[PII DETECTOR] Processed {chunk_count} chunks. Person detection summary: {person_detections} detected, {person_filtered} filtered out")
            if total_text_len > MAX_TOTAL_CHARS:
                print(f"[PII DETECTOR] WARNING: Text was truncated from {total_text_len} to {MAX_TOTAL_CHARS} chars. Some names may be missed.")

        except Exception as ex:
            # If NER fails, do not break scanning
            print(f"[PII DETECTOR] NER error: {ex}")
            pass
    else:
        print("[PII DETECTOR] WARNING: BERT NER model not loaded. Person names will not be detected.")
        print("[PII DETECTOR] Install transformers and torch to enable person name detection.")

    # -------------------------
    # De-dup (type + raw_value) robust
    # -------------------------
    seen = set()
    deduped: List[Dict[str, Any]] = []
    for r in results:
        key = _norm_key(r.get("type", ""), r.get("raw_value", ""))
        if key in seen:
            continue
        seen.add(key)
        deduped.append(r)

    return deduped
