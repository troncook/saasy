FROM node:20-bookworm-slim AS builder
WORKDIR /app

# System deps needed for Prisma engines (libssl)
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

# Public Firebase config baked into the build (API key is public)
ENV NEXT_PUBLIC_FIREBASE_API_KEY=AIzaSyAsH88KORSZwoZI8Uxg0CLLbguoVUX-Tno
ENV NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=saasy-3b3db.firebaseapp.com
ENV NEXT_PUBLIC_FIREBASE_PROJECT_ID=saasy-3b3db
ENV FIREBASE_PROJECT_ID=saasy-3b3db

COPY prisma ./prisma
COPY data ./data
COPY public ./public
COPY tsconfig.json tailwind.config.ts postcss.config.mjs next.config.ts ./
COPY src ./src

RUN npx prisma generate
RUN npm run build

FROM node:20-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

# System deps needed for Prisma engines (libssl)
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/public ./public
COPY --from=builder /app/data ./data
COPY --from=builder /app/prisma ./prisma

CMD ["npm", "run", "start"]

