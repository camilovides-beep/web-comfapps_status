# ---- Compilación ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY src ./src
RUN npx ng build --configuration production

# ---- Servidor: nginx sin privilegios (escucha en 8080) ----
FROM nginxinc/nginx-unprivileged:1.29-alpine
# El backend se resuelve en cada petición: el front arranca aunque el backend todavía no exista.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
ENV BACKEND_URL=
USER root
COPY docker/05-backend-url.envsh /docker-entrypoint.d/05-backend-url.envsh
COPY docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/front/browser /usr/share/nginx/html
RUN chmod 755 /docker-entrypoint.d/05-backend-url.envsh
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
