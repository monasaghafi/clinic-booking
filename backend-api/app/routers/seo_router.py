from fastapi import APIRouter, Depends
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.orm import Session

from app import seo
from app.database import get_db

router = APIRouter(prefix="/seo", tags=["SEO"])

# The frontend server answers /sitemap.xml and /robots.txt with these.


@router.get("/sitemap.xml")
def sitemap(db: Session = Depends(get_db)):
    return Response(content=seo.sitemap_xml(seo.public_pages(db)), media_type="application/xml")


@router.get("/robots.txt", response_class=PlainTextResponse)
def robots():
    return seo.robots_txt()
