# The free online version (docs/16-online-version.md). Run "npm run build" in app/ first: the finished screens in
# app/out are copied in as they are. No key and no .env file is part of this package.
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr \
    && rm -rf /var/lib/apt/lists/* && pip install --no-cache-dir uv

# The same language files as on the computer where it was tested, checked after the download
RUN mkdir /tessdata && cd /tessdata \
    && python -c "import urllib.request as u; [u.urlretrieve(f'https://github.com/tesseract-ocr/tessdata_best/raw/main/{n}.traineddata', f'{n}.traineddata') for n in ('eng', 'hin')]" \
    && echo "8280aed0782fe27257a68ea10fe7ef324ca0f8d85bd2fd145d1c2b560bcb66ba  eng.traineddata" > sums && echo "bd2e65a2184af08a167b0be2439e91fa5edbc4394399ca2f692b843ae26e78d6  hin.traineddata" >> sums \
    && sha256sum -c sums && chmod 644 *.traineddata

WORKDIR /app/pipeline
COPY pipeline/pyproject.toml pipeline/uv.lock ./
RUN uv sync --frozen --no-dev --no-cache
COPY pipeline/upload ./upload
COPY pipeline/evaluate ./evaluate
COPY app/out /app/app/out
COPY private/sample-tender.zip private/sample-bookshelves.zip /app/private/

# Each scan is read by one thread. READERS (default 1) says how many are read at once: one for each processor
ENV PYTHONUTF8=1 PYTHONUNBUFFERED=1 TESSDATA_DIR=/tessdata OMP_THREAD_LIMIT=1 PATH=/app/pipeline/.venv/bin:$PATH
RUN useradd --create-home visitor
USER visitor
CMD ["python", "-m", "upload.online_main"]
