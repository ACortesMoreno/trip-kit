FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates tzdata && rm -rf /var/lib/apt/lists/* \
 && npm install -g @anthropic-ai/claude-code && npm cache clean --force
ENV TZ=Europe/Madrid HOME=/data/home DATA_DIR=/data WORK_DIR=/work DISABLE_AUTOUPDATER=1
WORKDIR /app
COPY bot.mjs .
USER node
CMD ["node", "bot.mjs"]
