"""Search-engine helpers: readable URLs for public pages, sitemap.xml and robots.txt.

The Angular app builds the same URLs (frontend/src/app/seo/slug.ts); both
sides must agree, so a change here needs the same change there.
"""

import os
import re
import unicodedata
from datetime import datetime
from typing import Iterable, List, Optional, Tuple
from urllib.parse import quote
from xml.sax.saxutils import escape

from sqlalchemy.orm import Session

from app import models

# Public address of the site (the frontend), without a trailing slash.
SITE_URL = os.getenv("SITE_URL", "http://localhost:4200").rstrip("/")

# Areas that only make sense when signed in, or that hold personal data:
# kept out of search engines (the frontend also marks them noindex).
PRIVATE_PATHS = ["/patient", "/doctor/", "/admin", "/call/", "/login", "/register"]

_ARABIC_TO_PERSIAN = str.maketrans({"ك": "ک", "ي": "ی", "ى": "ی", "ة": "ه"})


def slugify(text: Optional[str]) -> str:
    """'دکتر سارا احمدی' -> 'دکتر-سارا-احمدی'. Keeps Persian and Latin letters
    and digits, drops diacritics, joins words (and ZWNJ halves) with '-'."""
    text = (text or "").translate(_ARABIC_TO_PERSIAN).lower()
    text = "".join(ch for ch in text if not unicodedata.category(ch).startswith("M"))
    text = "".join(ch if ch.isalnum() else "-" for ch in text)
    return re.sub(r"-{2,}", "-", text).strip("-")


def _with_id(item_id: int, name: Optional[str]) -> str:
    slug = slugify(name)
    return f"{item_id}-{slug}" if slug else str(item_id)


def doctor_path(doctor: models.Doctor) -> str:
    return f"/doctors/{_with_id(doctor.id, doctor.user.full_name)}"


def specialty_path(specialty: models.Specialty) -> str:
    return f"/specialties/{_with_id(specialty.id, specialty.name)}"


def absolute_url(path: str) -> str:
    # Percent-encode the Persian letters, as the sitemap protocol asks.
    return SITE_URL + quote(path, safe="/-")


def public_pages(db: Session) -> List[Tuple[str, str, float]]:
    """(path, changefreq, priority) of every page worth indexing."""
    doctors = (
        db.query(models.Doctor)
        .join(models.User)
        .filter(models.User.is_active.is_(True))
        .order_by(models.Doctor.id)
        .all()
    )
    specialties = {d.specialty.id: d.specialty for d in doctors}

    pages = [("/", "daily", 1.0), ("/specialties", "weekly", 0.6)]
    pages += [(specialty_path(s), "weekly", 0.7) for _, s in sorted(specialties.items())]
    pages += [(doctor_path(d), "daily", 0.8) for d in doctors]
    return pages


def sitemap_xml(pages: Iterable[Tuple[str, str, float]], lastmod: Optional[datetime] = None) -> str:
    day = (lastmod or datetime.utcnow()).date().isoformat()
    urls = "".join(
        "<url>"
        f"<loc>{escape(absolute_url(path))}</loc>"
        f"<lastmod>{day}</lastmod>"
        f"<changefreq>{freq}</changefreq>"
        f"<priority>{priority:.1f}</priority>"
        "</url>"
        for path, freq, priority in pages
    )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>'
        f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>'
    )


def robots_txt() -> str:
    lines = ["User-agent: *"]
    lines += [f"Disallow: {path}" for path in PRIVATE_PATHS]
    lines += ["Allow: /", "", f"Sitemap: {SITE_URL}/sitemap.xml", ""]
    return "\n".join(lines)
