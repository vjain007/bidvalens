# The free online version (docs/16-online-version.md). Run "npm run build" in app/ first: the finished screens in
# app/out are copied in as they are. No key and no .env file is part of this package.
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr \
    && rm -rf /var/lib/apt/lists/* && pip install --no-cache-dir uv

# The same language files as on the computer where it was tested
ADD --chmod=644 --checksum=sha256:8280aed0782fe27257a68ea10fe7ef324ca0f8d85bd2fd145d1c2b560bcb66ba https://github.com/tesseract-ocr/tessdata_best/raw/main/eng.traineddata /tessdata/
ADD --chmod=644 --checksum=sha256:bd2e65a2184af08a167b0be2439e91fa5edbc4394399ca2f692b843ae26e78d6 https://github.com/tesseract-ocr/tessdata_best/raw/main/hin.traineddata /tessdata/

WORKDIR /app/pipeline
COPY pipeline/pyproject.toml pipeline/uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
COPY pipeline/upload ./upload
COPY pipeline/evaluate ./evaluate
COPY app/out /app/app/out
COPY private/sample-tender.zip /app/private/

# One processor: more reading threads would only get in each other's way
ENV PYTHONUTF8=1 PYTHONUNBUFFERED=1 TESSDATA_DIR=/tessdata OMP_THREAD_LIMIT=1 PATH=/app/pipeline/.venv/bin:$PATH
RUN useradd --create-home visitor
USER visitor
CMD ["python", "-m", "upload.online_main"]
