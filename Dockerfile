FROM node:24-slim
WORKDIR /app
COPY package.json server.mjs feeds.mjs ./
COPY public ./public
ENV NODE_ENV=production
USER node
EXPOSE 8080
CMD ["npm", "start"]
