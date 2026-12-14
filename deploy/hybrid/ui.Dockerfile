FROM node:24-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY src ./src
COPY package.json next-env.d.ts next.config.ts postcss.config.mjs tsconfig.json ./
ARG BACKEND_URL=http://shuffle-backend:5001
ENV BACKEND_URL=${BACKEND_URL}
ARG NEXT_PUBLIC_LEGACY_EDITOR_URL=
ENV NEXT_PUBLIC_LEGACY_EDITOR_URL=${NEXT_PUBLIC_LEGACY_EDITOR_URL}
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV BACKEND_URL=http://shuffle-backend:5001
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
