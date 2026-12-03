# Image of the API for Render (the web app in /web goes to Vercel instead).
# "oven/bun" is the official Bun image.
FROM oven/bun:1

WORKDIR /app

# Dependencies first: this layer is reused while package.json does not change.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY src ./src

ENV NODE_ENV=production
# Render gives the port in the PORT variable; src/config reads it.
CMD ["bun", "src/index.ts"]
