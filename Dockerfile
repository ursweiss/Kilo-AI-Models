FROM python:3.15.2-alpine3.24

RUN addgroup -S app && adduser -S app -G app

WORKDIR /app
COPY --chown=app:app index.html styles.css app.js serve.py ./

ENV HOST=0.0.0.0 \
    PORT=8765

EXPOSE 8765
USER app

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python3 -c "import os,urllib.request;urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT','8765')}/\",timeout=4)"

CMD ["python3", "serve.py"]
