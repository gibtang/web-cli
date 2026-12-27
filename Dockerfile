FROM python:3.13-slim
RUN useradd --create-home --uid 10001 runner && mkdir -p /work && chown runner:runner /work
WORKDIR /app
COPY --chown=runner:runner src/inspect_cli.py /app/inspect_cli.py
RUN mkdir -p /work && chown runner:runner /work
WORKDIR /work
USER runner
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
