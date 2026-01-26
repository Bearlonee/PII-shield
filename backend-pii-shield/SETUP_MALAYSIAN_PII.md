# Quick Setup: Malaysian PII Detection

## What's Been Added

✅ **Malaysian IC Number Detection** - Detects Malaysian NRIC format (e.g., `950101-10-1234`)
✅ **Malaysian Phone Number Detection** - Detects Malaysian phone formats
✅ **Multilingual BERT Support** - Can switch to multilingual models for better Malay text understanding

---

## Option 1: Use Multilingual BERT (Recommended)

The multilingual BERT model understands Malay text better than the English-only model.

### Setup:

1. **Add to `.env` file:**
```bash
# Use multilingual BERT for Malaysian PII detection
NER_MODEL=Davlan/bert-base-multilingual-cased-ner-hrl
```

2. **Restart your backend:**
```bash
python app.py
```

The model will automatically download on first use (may take a few minutes).

---

## Option 2: Keep English BERT + Malaysian Regex

If you want to keep the current English model but still detect Malaysian-specific PII:

- **No changes needed!** The Malaysian IC and phone number patterns are already active.
- The system will detect:
  - Malaysian IC numbers (e.g., `950101-10-1234`)
  - Malaysian phone numbers (e.g., `012-345 6789`, `+60 12-345 6789`)

---

## Testing Malaysian PII Detection

Try scanning a page with Malaysian content:

**Example text:**
```
Contact: Ahmad bin Abdullah
IC: 950101-10-1234
Phone: 012-345 6789
Email: ahmad@example.com
Address: Jalan Bukit Bintang, Kuala Lumpur
```

**Expected detections:**
- ✅ Person: "Ahmad bin Abdullah" (via BERT)
- ✅ Malaysian IC: "950101-10-1234"
- ✅ Phone: "012-345 6789"
- ✅ Email: "ahmad@example.com"
- ✅ Location: "Kuala Lumpur" (via BERT)

---

## Available Models

### 1. English NER (Default)
```bash
NER_MODEL=dslim/bert-base-NER
```
- Fast, lightweight
- Good for English text
- Limited Malay understanding

### 2. Multilingual NER (Recommended for Malaysia)
```bash
NER_MODEL=Davlan/bert-base-multilingual-cased-ner-hrl
```
- Supports 100+ languages including Malay
- Better for Malaysian names, locations
- Slightly larger model

### 3. Other Options
- `YagiASAFAS/PoliBERT-MY` - Malaysian political text model
- Any other Hugging Face NER model

---

## Malaysian PII Types Detected

| Type | Pattern | Example | Risk Score |
|------|---------|---------|------------|
| **Malaysian IC** | `YYMMDD-PB-G###` | `950101-10-1234` | 9 (High) |
| **Phone** | Malaysian format | `012-345 6789` | 5 |
| **Email** | Standard format | `user@domain.com` | 5 |
| **Person** | Via BERT NER | `Ahmad bin Abdullah` | 3 |
| **Location** | Via BERT NER | `Kuala Lumpur` | 2 |
| **Organization** | Via BERT NER | `Universiti Malaya` | 1 |

---

## Performance Notes

- **Multilingual model** is larger (~500MB) and may take longer to load
- **First scan** will be slower (model download/initialization)
- **Subsequent scans** are faster (model cached in memory)
- **Regex patterns** are always fast (no model needed)

---

## Troubleshooting

### Model not loading?
- Check internet connection (model downloads from Hugging Face)
- Ensure `transformers` and `torch` are installed:
  ```bash
  pip install transformers torch
  ```

### Want to disable BERT entirely?
- Remove `transformers` from requirements
- System will still detect emails, phones, ICs via regex

### Malaysian IC not detected?
- Check format: Should be `YYMMDD-PB-G###` or `YYMMDDPBG###`
- Example: `950101-10-1234` or `950101101234`

---

## Next Steps

1. **Test with Malaysian content** - Scan a Malaysian website
2. **Switch to multilingual model** - Add `NER_MODEL` to `.env`
3. **Fine-tune on your data** - See `MALAYSIAN_PII_GUIDE.md` for advanced options

