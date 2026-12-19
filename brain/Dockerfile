# Magpie AI brain: the Magpie engine. Build context: the brain/ folder.
FROM python:3.12.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 DATA_DIR=/data TIKTOKEN_CACHE_DIR=/opt/tiktoken
WORKDIR /app
COPY requirements.txt ./
COPY parlant ./parlant
RUN pip install --no-cache-dir -r requirements.txt
RUN python -c "from flashrank import Ranker; Ranker(model_name='ms-marco-MiniLM-L-12-v2', cache_dir='/opt/flashrank')" \
    && chmod -R a+rX /opt/flashrank
# Parlant counts tokens with tiktoken's o200k_base; bake it in so the brain never downloads it at runtime.
RUN python -c "import tiktoken; tiktoken.get_encoding('o200k_base')" && chmod -R a+rX /opt/tiktoken
COPY magpie_brain ./magpie_brain
COPY trial ./trial
RUN useradd --create-home --uid 10001 brain && mkdir -p /data && chown brain /data
USER brain
EXPOSE 8800
HEALTHCHECK --interval=30s --timeout=5s --start-period=120s CMD python -c "import json,urllib.request,sys; s=json.load(urllib.request.urlopen('http://127.0.0.1:8800/healthz', timeout=4))['status']; sys.exit(s == 'unhealthy')"
CMD ["python", "-m", "magpie_brain.main"]
