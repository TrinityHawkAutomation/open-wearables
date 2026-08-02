# Health Tracker — Next.js app deployed alongside Open Wearables on Railway.
# Node modules are kept in the runtime image so the release migration step
# (`pnpm db:migrate`, which uses tsx + drizzle-kit) can run on boot.

FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3100
COPY --from=build /app ./
EXPOSE 3100

# Apply DB migrations (idempotent), then start the server.
CMD ["sh", "-c", "pnpm db:migrate && pnpm start"]
