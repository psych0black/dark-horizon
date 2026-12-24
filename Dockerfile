FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node client ./client
COPY --chown=node:node server ./server
COPY --chown=node:node vendor ./vendor
RUN mkdir -p /app/data && chown node:node /app/data
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/app/data
USER node
CMD ["node","server/index.js"]
