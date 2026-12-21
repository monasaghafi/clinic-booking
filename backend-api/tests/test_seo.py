from urllib.parse import unquote
from xml.etree import ElementTree

from app import models, seo
from tests.conftest import make_doctor

NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


def sitemap_paths(client):
    response = client.get("/seo/sitemap.xml")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("application/xml")
    root = ElementTree.fromstring(response.content)
    return [unquote(loc.text.removeprefix(seo.SITE_URL)) for loc in root.findall("s:url/s:loc", NS)]


def test_slugify_keeps_persian_words_joined_by_dashes():
    assert seo.slugify("دکتر سارا احمدی") == "دکتر-سارا-احمدی"
    # ZWNJ, Arabic letter forms, diacritics and punctuation
    assert seo.slugify("دندان\u200cپزشكي (عمومی)") == "دندان-پزشکی-عمومی"
    assert seo.slugify("قلبِ  کودکان") == "قلب-کودکان"
    assert seo.slugify("Dr. John O'Neil") == "dr-john-o-neil"
    assert seo.slugify("  ") == ""


def test_sitemap_lists_home_specialties_and_active_doctors(client, db):
    active = make_doctor(db, "a@test.com", full_name="دکتر سارا احمدی", specialty_name="قلب")
    inactive = make_doctor(db, "b@test.com", full_name="دکتر غیرفعال", specialty_name="پوست")
    inactive.user.is_active = False
    db.commit()

    paths = sitemap_paths(client)

    assert paths[0] == "/"
    assert "/specialties" in paths
    assert f"/specialties/{active.specialty.id}-قلب" in paths
    assert f"/doctors/{active.id}-دکتر-سارا-احمدی" in paths
    # Inactive doctors, and specialties with nobody to book, are left out.
    assert not any("غیرفعال" in p or "پوست" in p for p in paths)


def test_sitemap_urls_are_absolute_and_percent_encoded(client, db):
    make_doctor(db, full_name="دکتر تست")
    body = client.get("/seo/sitemap.xml").text
    assert f"<loc>{seo.SITE_URL}/doctors/" in body
    assert "دکتر" not in body  # non-ASCII letters are encoded


def test_robots_blocks_private_areas_and_points_at_the_sitemap(client):
    response = client.get("/seo/robots.txt")
    assert response.status_code == 200
    lines = response.text.splitlines()
    for path in ("/patient", "/doctor/", "/admin", "/login"):
        assert f"Disallow: {path}" in lines
    # Public doctor pages live under /doctors/, which /doctor/ must not cover.
    assert not any(line == "Disallow: /doctors" for line in lines)
    assert f"Sitemap: {seo.SITE_URL}/sitemap.xml" in lines


def test_admin_sets_the_clinic_city(client, admin_headers):
    response = client.put("/admin/settings", json={"city": "تهران"}, headers=admin_headers)
    assert response.status_code == 200, response.text
    assert client.get("/settings").json()["city"] == "تهران"
