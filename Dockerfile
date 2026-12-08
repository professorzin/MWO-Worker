# Optional traditional hosting container; Cloudflare Workers uses wrangler.jsonc instead.
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
ENV NODE_ENV=production PORT=3000 DATA_FILE=/data/links.json
EXPOSE 3000
VOLUME ["/data"]
CMD ["node", "src/server.js"]
