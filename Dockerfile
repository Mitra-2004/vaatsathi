FROM node:24-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs feeds.mjs network-feed.mjs community.mjs crowd-reports.mjs ./
COPY public ./public
ENV NODE_ENV=production
USER node
EXPOSE 8080
CMD ["npm", "start"]
