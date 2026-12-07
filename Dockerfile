
# Build stage
FROM golang:1.26-alpine AS builder

WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .

RUN CGO_ENABLED=0 GOOS=linux go build -o toko-beras .

# Runtime stage
FROM alpine:latest

WORKDIR /app

RUN apk add --no-cache ca-certificates

# binary backend
COPY --from=builder /app/toko-beras .

# frontend
COPY --from=builder /app/toko_beras_fe ./toko_beras_fe

# folder upload
RUN mkdir -p /app/uploads

EXPOSE 10000

CMD ["./toko-beras"]
