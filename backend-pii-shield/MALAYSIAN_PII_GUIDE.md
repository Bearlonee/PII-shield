# Malaysian PII Detection with BERT - Implementation Guide

## Current Implementation

Your current system uses `dslim/bert-base-NER` which is trained on English data. For better Malaysian PII detection, you can:

1. **Use Multilingual BERT Models** (Quick solution)
2. **Fine-tune on Malaysian Datasets** (Best solution)
3. **Add Malaysian-specific Regex Patterns** (Complementary)

---

## Option 1: Multilingual BERT Models (Recommended for Quick Start)

### Available Models:

1. **Davlan/bert-base-multilingual-cased-ner-hrl**
   - Multilingual BERT fine-tuned for NER
   - Supports 100+ languages including Malay
   - Hugging Face: `Davlan/bert-base-multilingual-cased-ner-hrl`

2. **MaLLaM (Malaysia Large Language Model)**
   - Specifically trained on Malaysian datasets
   - Better understanding of Malaysian context
   - Research paper: https://arxiv.org/abs/2401.14680

3. **PoliBERT-MY**
   - Fine-tuned for Malaysian political texts
   - Can be adapted for PII detection
   - Hugging Face: `YagiASAFAS/PoliBERT-MY`

### Quick Implementation:

```python
# In pii_detector.py, change the model:
_NER_PIPE = pipeline(
    task="ner",
    model="Davlan/bert-base-multilingual-cased-ner-hrl",  # Multilingual
    aggregation_strategy="simple",
)
```

---

## Option 2: Malaysian-Specific Datasets for Fine-tuning

### Available Datasets:

1. **Malaysian-Dataset Repository**
   - GitHub: https://github.com/mesolitica/malaysian-dataset
   - Contains various Malaysian text datasets
   - Can be annotated for PII detection

2. **Malaysian IC/NRIC Patterns**
   - Malaysian IC format: `YYMMDD-PB-G###` or `YYMMDDPBG###`
   - Example: `950101-10-1234` or `950101101234`
   - Can create synthetic dataset with regex patterns

3. **Malaysian Phone Numbers**
   - Mobile: `01X-XXX XXXX` or `+60 1X-XXX XXXX`
   - Landline: `0X-XXX XXXX` or `+60 X-XXX XXXX`
   - Can be added to regex patterns

4. **Malaysian Addresses**
   - Common patterns: "Jalan", "Taman", "Kampung", "Mukim"
   - State names: "Selangor", "Kuala Lumpur", "Johor", etc.
   - Can be detected with NER models

### Creating Your Own Dataset:

1. **Collect Malaysian text data** (news, social media, documents)
2. **Annotate PII entities**:
   - Person names (Malay, Chinese, Indian names)
   - IC numbers
   - Phone numbers
   - Addresses
   - Email addresses
3. **Format in CoNLL or JSON** for training
4. **Fine-tune multilingual BERT** on your dataset

---

## Option 3: Add Malaysian-Specific Regex Patterns

### Malaysian IC Number Pattern:

```python
# Malaysian IC format: YYMMDD-PB-G### or YYMMDDPBG###
MALAYSIAN_IC_RE = re.compile(
    r'\b\d{6}-?\d{2}-?\d{4}\b'  # Basic pattern
    # More specific: r'\b\d{6}-?\d{2}-?[A-Z]\d{3,4}\b'
)
```

### Malaysian Phone Number Pattern:

```python
# Mobile: 01X-XXX XXXX or +60 1X-XXX XXXX
# Landline: 0X-XXX XXXX or +60 X-XXX XXXX
MALAYSIAN_PHONE_RE = re.compile(
    r'(\+?60[-.\s]?)?(0?1[0-9]|0[2-9])[-.\s]?\d{1,4}[-.\s]?\d{4,6}'
)
```

---

## Implementation Steps

### Step 1: Update pii_detector.py to Support Malaysian Models

```python
# Add environment variable support
MALAYSIAN_NER_MODEL = os.getenv(
    "MALAYSIAN_NER_MODEL", 
    "Davlan/bert-base-multilingual-cased-ner-hrl"  # or "dslim/bert-base-NER"
)

def _get_ner_pipe():
    global _NER_PIPE
    if _NER_PIPE is not None:
        return _NER_PIPE
    
    try:
        from transformers import pipeline
        _NER_PIPE = pipeline(
            task="ner",
            model=MALAYSIAN_NER_MODEL,
            aggregation_strategy="simple",
        )
    except Exception:
        _NER_PIPE = None
    
    return _NER_PIPE
```

### Step 2: Add Malaysian-Specific Regex Patterns

Add to `utils.py`:

```python
# Malaysian IC Number (NRIC)
MALAYSIAN_IC_RE = re.compile(
    r'\b\d{6}-?\d{2}-?[A-Z]?\d{3,4}\b'
)

# Malaysian Phone Number
MALAYSIAN_PHONE_RE = re.compile(
    r'(\+?60[-.\s]?)?(0?1[0-9]|0[2-9])[-.\s]?\d{1,4}[-.\s]?\d{4,6}'
)
```

### Step 3: Integrate into detect_pii()

```python
# In pii_detector.py, add after existing regex patterns:
for m in MALAYSIAN_IC_RE.findall(text):
    _add_result(results, "malaysian_ic", 0.95, m)

for m in MALAYSIAN_PHONE_RE.findall(text):
    digits = re.sub(r"\D", "", m or "")
    if 10 <= len(digits) <= 12:
        _add_result(results, "phone", 0.90, m)
```

---

## Recommended Approach

1. **Start with Multilingual BERT**: Switch to `Davlan/bert-base-multilingual-cased-ner-hrl`
2. **Add Malaysian Regex**: Implement IC and phone number patterns
3. **Collect & Annotate Data**: Build your own Malaysian PII dataset
4. **Fine-tune Model**: Train on Malaysian-specific data for best results

---

## Resources

- **Malaysian Dataset**: https://github.com/mesolitica/malaysian-dataset
- **MaLLaM Paper**: https://arxiv.org/abs/2401.14680
- **Multilingual NER Model**: https://huggingface.co/Davlan/bert-base-multilingual-cased-ner-hrl
- **PoliBERT-MY**: https://huggingface.co/YagiASAFAS/PoliBERT-MY

---

## Next Steps

1. Test multilingual model on Malaysian text
2. Add Malaysian-specific regex patterns
3. Collect Malaysian text samples with PII
4. Annotate and create training dataset
5. Fine-tune model for better accuracy

