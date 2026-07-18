FROM node:20-bookworm AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm install
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim-bookworm
WORKDIR /app

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend/ backend/
COPY data/ data/
COPY --from=frontend /app/frontend/dist frontend/dist

ENV PORT=10000
EXPOSE 10000

CMD mkdir -p /root/CRM/uploads /root/CRM/exports /root/CRM/logs \
  && if [ ! -f /root/CRM/data.db ] && [ -f data/seed.db ]; then cp data/seed.db /root/CRM/data.db; fi \
  && alembic -c backend/alembic.ini upgrade head \
  && uvicorn main:app --app-dir backend --host 0.0.0.0 --port ${PORT}
