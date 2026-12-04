# Relais : le musée, son serveur MCP et son assistant, en un seul processus (Python standard)
FROM python:3.12-slim
WORKDIR /app
COPY index.html ./
COPY css ./css
COPY js ./js
COPY data ./data
COPY assets ./assets
COPY docs ./docs
COPY serveur ./serveur
COPY ["defi 2", "./defi 2"]
COPY ["defi 3", "./defi 3"]
# Facultatif : permet à l'assistant du site d'utiliser Claude si ANTHROPIC_API_KEY est fournie au lancement.
# Construire avec --build-arg ASSISTANT_IA=0 pour une image sans aucune dépendance.
ARG ASSISTANT_IA=1
RUN if [ "$ASSISTANT_IA" = "1" ]; then pip install --no-cache-dir -r serveur/requirements.txt; fi
ENV RELAIS_HOTE=0.0.0.0 \
    RELAIS_DERRIERE_PROXY=1 \
    PORT=8000 \
    PYTHONUNBUFFERED=1
EXPOSE 8000
USER nobody
HEALTHCHECK --interval=30s --timeout=3s CMD python3 -c "import urllib.request,os; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/sante')"
CMD ["python3", "serveur/relais_mcp.py"]
