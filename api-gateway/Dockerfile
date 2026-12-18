# syntax=docker/dockerfile:1

FROM golang:1.27-bookworm AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -ldflags "-s -w -X main.version=prod" -o /out/cumulus-gateway ./cmd/cumulus-gateway

FROM debian:bookworm-slim AS run
RUN useradd -r -u 10001 -m appuser
USER appuser
WORKDIR /home/appuser
COPY --from=build /out/cumulus-gateway /usr/local/bin/cumulus-gateway
EXPOSE 8080
ENTRYPOINT ["cumulus-gateway"]
CMD ["serve", "-config", "/config/config.json"]