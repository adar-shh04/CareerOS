FROM node:24-alpine AS latex

COPY apps/api/latex /latex

RUN sh /latex/install.sh

FROM node:24-alpine AS build

WORKDIR /app

RUN corepack enable

COPY . .

RUN corepack pnpm install --frozen-lockfile

ENV DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder"

RUN corepack pnpm --filter "careeros-api..." build

FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV PATH="/opt/tinytex/bin/x86_64-linuxmusl:$PATH"

COPY --from=latex /opt/tinytex /opt/tinytex
COPY --from=build /app /app

# Resumes are compiled as "nobody", who must not see the code or its settings.
RUN chmod 700 /app

EXPOSE 3000

CMD ["corepack","pnpm","--filter","careeros-api","start:prod"]