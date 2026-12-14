FROM python:3.12-slim

# Optional: a PyPI mirror if pypi.org is slow or blocked where you build,
# e.g. docker compose build --build-arg PIP_INDEX_URL=https://mirror.example/simple
ARG PIP_INDEX_URL=https://pypi.org/simple

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_INDEX_URL=${PIP_INDEX_URL}

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# Migrate + create the first admin (and demo data if SEED_DEMO=true), then serve.
CMD ["sh", "-c", "python -m app.seed $([ \"$SEED_DEMO\" = \"true\" ] && echo --demo) && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]
