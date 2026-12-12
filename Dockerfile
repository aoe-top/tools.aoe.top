FROM node:24.14.0-bookworm-slim AS deps
WORKDIR /web
COPY web/package.json web/yarn.lock ./
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn yarn install --frozen-lockfile --network-timeout 120000

FROM deps AS frontend
COPY web/ ./
ARG SITE_URL=https://tools.aoe.top
ENV VITE_SITE_URL=${SITE_URL}
RUN yarn build

FROM golang:1.26.11-alpine AS backend
WORKDIR /src
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags='-s -w' -o /toolbox .

FROM alpine:3.21
COPY --from=backend /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=backend /toolbox /usr/local/bin/toolbox
COPY --from=frontend /web/build/client /site
ENV WEB_ROOT=/site GEOIP_DIR=/data/geoip
RUN mkdir -p /data/geoip && chown -R 65532:65532 /data
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["toolbox"]
