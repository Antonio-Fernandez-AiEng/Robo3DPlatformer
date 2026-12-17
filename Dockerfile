FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY index.html tsconfig.json ./
COPY src ./src
COPY public ./public
RUN npx vite build

COPY server/package*.json ./server/
RUN cd server && npm ci

COPY server/index.ts ./server/index.ts

ENV PORT=7860
EXPOSE 7860

CMD ["npx", "--prefix", "server", "tsx", "server/index.ts"]
