import re
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse, unquote

EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
PHONE_RE = re.compile(r"\b(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,3}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b")

CONTACT_KEYWORDS = ("contact", "hubungi", "directory", "staff", "pejabat", "phone", "email")

def _same_domain(a: str, b: str) -> bool:
    try:
        return urlparse(a).netloc == urlparse(b).netloc
    except Exception:
        return False

def _extract_contact_tokens(soup: BeautifulSoup, base_url: str) -> str:
    """
    Collect values that are often NOT visible as text:
    - mailto: links
    - tel: links
    - href/src attributes that might contain emails
    """
    tokens = []

    # mailto/tel
    for a in soup.find_all("a", href=True):
        href = a.get("href", "").strip()
        if not href:
            continue

        href_decoded = unquote(href)

        if href_decoded.lower().startswith("mailto:"):
            val = href_decoded.split(":", 1)[1].split("?", 1)[0].strip()
            if val:
                tokens.append(val)

        elif href_decoded.lower().startswith("tel:"):
            val = href_decoded.split(":", 1)[1].strip()
            if val:
                tokens.append(val)

        # sometimes emails are embedded directly in hrefs
        for m in EMAIL_RE.findall(href_decoded):
            tokens.append(m)

    # meta tags (some pages put email/phone here)
    for meta in soup.find_all("meta", content=True):
        c = meta.get("content", "")
        for m in EMAIL_RE.findall(c):
            tokens.append(m)
        for p in PHONE_RE.findall(c):
            tokens.append(p)

    return " ".join(tokens)

def fetch_text(url: str, max_pages: int = 3, timeout: int = 12) -> str:
    """
    Fetch visible text + hidden contact values (mailto/tel),
    and optionally fetch a few contact-like internal pages to improve recall.
    """
    headers = {
        "User-Agent": "Mozilla/5.0 (PII-Shield/1.0)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    }

    session = requests.Session()
    visited = set()

    def _fetch_one(u: str) -> str:
        try:
            resp = session.get(u, headers=headers, timeout=timeout, allow_redirects=True)
            resp.raise_for_status()
            soup = BeautifulSoup(resp.text, "html.parser")

            # Remove junk
            for tag in soup(["script", "style", "noscript"]):
                tag.decompose()

            # Extract names from common staff directory structures
            # Look for headings and elements that typically contain names
            name_elements = []
            
            # Extract from headings (h1-h6) - often contain names in staff directories
            for heading in soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']):
                text = heading.get_text(strip=True)
                # Names are usually 6-80 characters, 2-5 words
                if text and 6 <= len(text) <= 80:
                    words = text.split()
                    if 2 <= len(words) <= 5:
                        # Check if it looks like a name (starts with capital, has multiple capitalized words)
                        if text[0].isupper() and sum(1 for w in words if w and w[0].isupper()) >= 2:
                            name_elements.append(text)
            
            # Extract from divs/spans with name-related classes or IDs
            for elem in soup.find_all(['div', 'span', 'p'], class_=re.compile(r'name|staff|person|profile|member', re.I)):
                text = elem.get_text(strip=True)
                if text and 6 <= len(text) <= 80:
                    words = text.split()
                    if 2 <= len(words) <= 5 and text[0].isupper():
                        name_elements.append(text)
            
            # Get all visible text
            visible_text = " ".join(soup.stripped_strings)
            
            # Prepend name elements to make them more prominent for detection
            name_text = " ".join(name_elements)
            hidden_tokens = _extract_contact_tokens(soup, u)

            return (name_text + " " + visible_text + " " + hidden_tokens).strip()
        except Exception as e:
            print(f"Scraping Error ({u}): {e}")
            return ""

    # 1) main page
    visited.add(url)
    combined = [_fetch_one(url)]

    # 2) crawl a few internal "contact-like" pages (very limited)
    try:
        resp = session.get(url, headers=headers, timeout=timeout, allow_redirects=True)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.text, "html.parser")
        base = resp.url  # final URL after redirects

        candidates = []
        for a in soup.find_all("a", href=True):
            href = a.get("href", "").strip()
            if not href:
                continue
            full = urljoin(base, href)
            if not _same_domain(full, base):
                continue

            low = full.lower()
            if any(k in low for k in CONTACT_KEYWORDS):
                candidates.append(full)

        # dedupe + limit
        uniq = []
        for c in candidates:
            if c not in visited and c not in uniq:
                uniq.append(c)
        for c in uniq[:max_pages]:
            visited.add(c)
            combined.append(_fetch_one(c))

    except Exception as e:
        print(f"Crawl Error: {e}")

    text = " ".join([t for t in combined if t])
    return text[:300000]  # Increased from 120000 to capture more content
