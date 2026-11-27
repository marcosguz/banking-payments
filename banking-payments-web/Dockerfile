# syntax=docker/dockerfile:1

# ---- Build stage: reproducible install from package-lock.json and production build ----
FROM node:24.22.3-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---- Runtime stage: static files served by Nginx (stable branch) with the API reverse proxy ----
FROM nginx:1.30.8-alpine
ENV API_UPSTREAM=http://banking-payments-api:8080
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/banking-payments-web/browser /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1/health || exit 1
