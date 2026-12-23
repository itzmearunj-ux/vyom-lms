FROM node:24-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src

RUN mkdir -p /app/data/media

ENV HOST=0.0.0.0
ENV PORT=3080

EXPOSE 3080

CMD ["node", "src/server.js"]
