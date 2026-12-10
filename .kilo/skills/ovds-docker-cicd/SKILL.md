---
name: ovds-docker-cicd
description: Docker Compose & CI/CD Pipeline for OVDS ecosystem - Multi-service containerization (PostgreSQL, Redis, RabbitMQ, NestJS, Nginx mTLS Gateway), GitHub Actions CI/CD, database migrations, health checks, blue-green deployments, rollback strategies. Use when containerizing services, setting up CI/CD pipelines, managing deployments, or configuring production infrastructure.
---

# OVDS Docker Compose & CI/CD Pipeline

You are implementing the **containerization and deployment infrastructure** for the OVDS ecosystem — orchestrating 10+ services with Docker Compose, managing CI/CD with GitHub Actions, and ensuring zero-downtime deployments.

---

## Docker Compose Architecture

### Development Environment (docker-compose.dev.yml)

```yaml
# docker-compose.dev.yml
version: '3.8'

services:
  # PostgreSQL Database
  postgres:
    image: postgres:15-alpine
    container_name: ovds-postgres-dev
    environment:
      POSTGRES_DB: ovds_dev
      POSTGRES_USER: ovds
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-dev_password}
    ports:
      - "5432:5432"
    volumes:
      - postgres-dev-data:/var/lib/postgresql/data
      - ./packages/database/prisma:/docker-entrypoint-initdb.d/prisma
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ovds -d ovds_dev"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - ovds-network

  # Redis Cache
  redis:
    image: redis:7-alpine
    container_name: ovds-redis-dev
    ports:
      - "6379:6379"
    volumes:
      - redis-dev-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - ovds-network

  # RabbitMQ Message Broker
  rabbitmq:
    image: rabbitmq:3.12-management-alpine
    container_name: ovds-rabbitmq-dev
    environment:
      RABBITMQ_DEFAULT_USER: ovds
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD:-dev_password}
    ports:
      - "5672:5672"
      - "15672:15672"
    volumes:
      - rabbitmq-dev-data:/var/lib/rabbitmq
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "check_running"]
      interval: 10s
      timeout: 5s
      retries: 5
    networks:
      - ovds-network

  # Kafka (for event streaming)
  kafka:
    image: confluentinc/cp-kafka:7.5.0
    container_name: ovds-kafka-dev
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
      - "9093:9093"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092,SSL://kafka:9093
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT,SSL:SSL
      KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
      KAFKA_SSL_KEYSTORE_FILENAME: kafka.keystore.jks
      KAFKA_SSL_KEYSTORE_CREDENTIALS: ssl_creds
      KAFKA_SSL_KEY_CREDENTIALS: ssl_creds
      KAFKA_SSL_TRUSTSTORE_FILENAME: kafka.truststore.jks
      KAFKA_SSL_TRUSTSTORE_CREDENTIALS: ssl_creds
      KAFKA_AUTO_CREATE_TOPICS_ENABLE: "true"
      KAFKA_LOG_RETENTION_HOURS: 24
    volumes:
      - kafka-dev-data:/var/lib/kafka/data
      - ./certs/kafka:/etc/kafka/secrets
    healthcheck:
      test: ["CMD-SHELL", "kafka-broker-api-versions --bootstrap-server localhost:9092"]
      interval: 10s
      timeout: 10s
      retries: 5
    networks:
      - ovds-network

  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    container_name: ovds-zookeeper-dev
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000
    volumes:
      - zookeeper-dev-data:/var/lib/zookeeper/data
    networks:
      - ovds-network

  schema-registry:
    image: confluentinc/cp-schema-registry:7.5.0
    container_name: ovds-schema-registry-dev
    depends_on:
      - kafka
    ports:
      - "8081:8081"
    environment:
      SCHEMA_REGISTRY_HOST_NAME: schema-registry
      SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: PLAINTEXT://kafka:9092
      SCHEMA_REGISTRY_LISTENERS: http://0.0.0.0:8081
      SCHEMA_REGISTRY_AVRO_COMPATIBILITY_LEVEL: BACKWARD
    networks:
      - ovds-network

  # Backend API (NestJS)
  backend:
    build:
      context: .
      dockerfile: apps/backend/Dockerfile.dev
    container_name: ovds-backend-dev
    environment:
      NODE_ENV: development
      DATABASE_URL: postgresql://ovds:dev_password@postgres:5432/ovds_dev?schema=public
      REDIS_URL: redis://redis:6379
      KAFKA_BROKERS: kafka:9092
      KAFKA_SSL: "false"
      SCHEMA_REGISTRY_URL: http://schema-registry:8081
      JWT_PRIVATE_KEY: ${JWT_PRIVATE_KEY}
      JWT_PUBLIC_KEY: ${JWT_PUBLIC_KEY}
      MTLS_CERT_PATH: /certs/server.crt
      MTLS_KEY_PATH: /certs/server.key
      MTLS_CA_PATH: /certs/ca.crt
    ports:
      - "3000:3000"
      - "9229:9229" # Debug port
    volumes:
      - ./apps/backend:/app/apps/backend
      - ./packages:/app/packages
      - ./certs:/certs:ro
      - /app/apps/backend/node_modules
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      kafka:
        condition: service_healthy
      schema-registry:
        condition: service_started
    networks:
      - ovds-network
    command: bun run dev

  # Frontend (React + Vite)
  frontend:
    build:
      context: .
      dockerfile: apps/frontend/Dockerfile.dev
    container_name: ovds-frontend-dev
    environment:
      NODE_ENV: development
      VITE_API_URL: http://localhost:3000/api/v1
      VITE_WS_URL: ws://localhost:3000
    ports:
      - "5174:5174"
    volumes:
      - ./apps/frontend:/app/apps/frontend
      - ./packages:/app/packages
      - /app/apps/frontend/node_modules
    depends_on:
      - backend
    networks:
      - ovds-network
    command: bun run dev

  # Other frontends (portal, ovds-mor, bank, external-auditor, developer)
  portal:
    build:
      context: .
      dockerfile: apps/portal/Dockerfile.dev
    container_name: ovds-portal-dev
    ports:
      - "4200:4200"
    volumes:
      - ./apps/portal:/app/apps/portal
      - ./packages:/app/packages
      - /app/apps/portal/node_modules
    networks:
      - ovds-network

  ovds-mor:
    build:
      context: .
      dockerfile: apps/ovds-mor/Dockerfile.dev
    container_name: ovds-mor-dev
    ports:
      - "4201:4201"
    volumes:
      - ./apps/ovds-mor:/app/apps/ovds-mor
      - ./packages:/app/packages
      - /app/apps/ovds-mor/node_modules
    networks:
      - ovds-network

  bank:
    build:
      context: .
      dockerfile: apps/bank/Dockerfile.dev
    container_name: ovds-bank-dev
    ports:
      - "4202:4202"
    volumes:
      - ./apps/bank:/app/apps/bank
      - ./packages:/app/packages
      - /app/apps/bank/node_modules
    networks:
      - ovds-network

  external-auditor:
    build:
      context: .
      dockerfile: apps/external-auditor/Dockerfile.dev
    container_name: ovds-external-auditor-dev
    ports:
      - "4203:4203"
    volumes:
      - ./apps/external-auditor:/app/apps/external-auditor
      - ./packages:/app/packages
      - /app/apps/external-auditor/node_modules
    networks:
      - ovds-network

  developer:
    build:
      context: .
      dockerfile: apps/developer/Dockerfile.dev
    container_name: ovds-developer-dev
    ports:
      - "4204:4204"
    volumes:
      - ./apps/developer:/app/apps/developer
      - ./packages:/app/packages
      - /app/apps/developer/node_modules
    networks:
      - ovds-network

  # Nginx Gateway (mTLS)
  nginx:
    image: nginx:1.25-alpine
    container_name: ovds-nginx-dev
    ports:
      - "443:443"
      - "8443:8443"
    volumes:
      - ./nginx/nginx.dev.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - backend
      - frontend
      - portal
      - ovds-mor
      - bank
      - external-auditor
      - developer
    networks:
      - ovds-network

volumes:
  postgres-dev-data:
  redis-dev-data:
  rabbitmq-dev-data:
  kafka-dev-data:
  zookeeper-dev-data:

networks:
  ovds-network:
    driver: bridge
```

### Production Environment (docker-compose.prod.yml)

```yaml
# docker-compose.prod.yml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: ovds-postgres-prod
    environment:
      POSTGRES_DB: ovds_prod
      POSTGRES_USER: ovds
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_INITDB_ARGS: "--auth-host=scram-sha-256"
    ports:
      - "127.0.0.1:5432:5432" # Only localhost
    volumes:
      - postgres-prod-data:/var/lib/postgresql/data
      - ./backups:/backups
    deploy:
      resources:
        limits:
          cpus: '4'
          memory: 8G
        reservations:
          cpus: '2'
          memory: 4G
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
      placement:
        constraints:
          - node.role == manager
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ovds -d ovds_prod"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
    networks:
      - ovds-internal

  redis:
    image: redis:7-alpine
    container_name: ovds-redis-prod
    command: redis-server --requirepass ${REDIS_PASSWORD} --maxmemory 2gb --maxmemory-policy allkeys-lru
    ports:
      - "127.0.0.1:6379:6379"
    volumes:
      - redis-prod-data:/data
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 3G
        reservations:
          cpus: '0.5'
          memory: 1G
      restart_policy:
        condition: on-failure
    healthcheck:
      test: ["CMD", "redis-cli", "-a", "${REDIS_PASSWORD}", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - ovds-internal

  rabbitmq:
    image: rabbitmq:3.12-management-alpine
    container_name: ovds-rabbitmq-prod
    environment:
      RABBITMQ_DEFAULT_USER: ovds
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD}
      RABBITMQ_VM_MEMORY_HIGH_WATERMARK: 0.6
    ports:
      - "127.0.0.1:5672:5672"
      - "127.0.0.1:15672:15672"
    volumes:
      - rabbitmq-prod-data:/var/lib/rabbitmq
    deploy:
      resources:
        limits:
          cpus: '2'
          memory: 4G
      restart_policy:
        condition: on-failure
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "check_running"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - ovds-internal

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    container_name: ovds-kafka-prod
    depends_on:
      - zookeeper
    ports:
      - "127.0.0.1:9092:9092"
      - "127.0.0.1:9093:9093"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092,SSL://kafka:9093
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: PLAINTEXT:PLAINTEXT,SSL:SSL
      KAFKA_INTER_BROKER_LISTENER_NAME: PLAINTEXT
      KAFKA_SSL_KEYSTORE_FILENAME: kafka.keystore.jks
      KAFKA_SSL_KEYSTORE_CREDENTIALS: ssl_creds
      KAFKA_SSL_KEY_CREDENTIALS: ssl_creds
      KAFKA_SSL_TRUSTSTORE_FILENAME: kafka.truststore.jks
      KAFKA_SSL_TRUSTSTORE_CREDENTIALS: ssl_creds
      KAFKA_AUTO_CREATE_TOPICS_ENABLE: "false"
      KAFKA_LOG_RETENTION_HOURS: 168
      KAFKA_LOG_SEGMENT_BYTES: 1073741824
      KAFKA_NUM_PARTITIONS: 12
      KAFKA_DEFAULT_REPLICATION_FACTOR: 3
      KAFKA_HEAP_OPTS: "-Xmx4g -Xms4g"
    volumes:
      - kafka-prod-data:/var/lib/kafka/data
      - ./certs/kafka:/etc/kafka/secrets
    deploy:
      resources:
        limits:
          cpus: '4'
          memory: 8G
      restart_policy:
        condition: on-failure
      placement:
        constraints:
          - node.role == manager
    healthcheck:
      test: ["CMD-SHELL", "kafka-broker-api-versions --bootstrap-server localhost:9092"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s
    networks:
      - ovds-internal

  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    container_name: ovds-zookeeper-prod
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000
    volumes:
      - zookeeper-prod-data:/var/lib/zookeeper/data
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 2G
      restart_policy:
        condition: on-failure
    networks:
      - ovds-internal

  schema-registry:
    image: confluentinc/cp-schema-registry:7.5.0
    container_name: ovds-schema-registry-prod
    depends_on:
      - kafka
    ports:
      - "127.0.0.1:8081:8081"
    environment:
      SCHEMA_REGISTRY_HOST_NAME: schema-registry
      SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: PLAINTEXT://kafka:9092
      SCHEMA_REGISTRY_LISTENERS: http://0.0.0.0:8081
      SCHEMA_REGISTRY_AVRO_COMPATIBILITY_LEVEL: BACKWARD
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 2G
      restart_policy:
        condition: on-failure
    networks:
      - ovds-internal

  backend:
    image: ${DOCKER_REGISTRY}/ovds-backend:${VERSION}
    container_name: ovds-backend-prod
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://ovds:${POSTGRES_PASSWORD}@postgres:5432/ovds_prod?schema=public
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
      KAFKA_BROKERS: kafka:9092
      KAFKA_SSL: "true"
      SCHEMA_REGISTRY_URL: http://schema-registry:8081
      JWT_PRIVATE_KEY: ${JWT_PRIVATE_KEY}
      JWT_PUBLIC_KEY: ${JWT_PUBLIC_KEY}
      MTLS_CERT_PATH: /certs/server.crt
      MTLS_KEY_PATH: /certs/server.key
      MTLS_CA_PATH: /certs/ca.crt
      LOG_LEVEL: info
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - ./certs:/certs:ro
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '2'
          memory: 4G
        reservations:
          cpus: '1'
          memory: 2G
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
        window: 120s
      update_config:
        parallelism: 1
        delay: 10s
        failure_action: rollback
        monitor: 60s
        max_failure_ratio: 0.3
      placement:
        constraints:
          - node.role == worker
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
    networks:
      - ovds-internal
      - ovds-external

  frontend:
    image: ${DOCKER_REGISTRY}/ovds-frontend:${VERSION}
    container_name: ovds-frontend-prod
    environment:
      NODE_ENV: production
    ports:
      - "127.0.0.1:5174:80"
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
      restart_policy:
        condition: on-failure
      update_config:
        parallelism: 1
        delay: 5s
        failure_action: rollback
    networks:
      - ovds-external

  # Other frontends...
  portal:
    image: ${DOCKER_REGISTRY}/ovds-portal:${VERSION}
    ports:
      - "127.0.0.1:4200:80"
    deploy:
      replicas: 2
    networks:
      - ovds-external

  ovds-mor:
    image: ${DOCKER_REGISTRY}/ovds-mor:${VERSION}
    ports:
      - "127.0.0.1:4201:80"
    deploy:
      replicas: 2
    networks:
      - ovds-external

  bank:
    image: ${DOCKER_REGISTRY}/ovds-bank:${VERSION}
    ports:
      - "127.0.0.1:4202:80"
    deploy:
      replicas: 2
    networks:
      - ovds-external

  external-auditor:
    image: ${DOCKER_REGISTRY}/ovds-external-auditor:${VERSION}
    ports:
      - "127.0.0.1:4203:80"
    deploy:
      replicas: 2
    networks:
      - ovds-external

  developer:
    image: ${DOCKER_REGISTRY}/ovds-developer:${VERSION}
    ports:
      - "127.0.0.1:4204:80"
    deploy:
      replicas: 2
    networks:
      - ovds-external

  nginx:
    image: ${DOCKER_REGISTRY}/ovds-nginx:${VERSION}
    container_name: ovds-nginx-prod
    ports:
      - "443:443"
      - "8443:8443"
    volumes:
      - ./certs:/etc/nginx/certs:ro
    deploy:
      replicas: 2
      resources:
        limits:
          cpus: '1'
          memory: 1G
      restart_policy:
        condition: on-failure
      update_config:
        parallelism: 1
        delay: 10s
        failure_action: rollback
      placement:
        constraints:
          - node.role == worker
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "https://localhost/health"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - ovds-internal
      - ovds-external

volumes:
  postgres-prod-data:
  redis-prod-data:
  rabbitmq-prod-data:
  kafka-prod-data:
  zookeeper-prod-data:

networks:
  ovds-internal:
    driver: overlay
    attachable: true
    internal: true
  ovds-external:
    driver: overlay
    attachable: true
```

---

## Dockerfile Templates

### Backend Dockerfile (Multi-stage)

```dockerfile
# apps/backend/Dockerfile
# Build stage
FROM oven/bun:1.1-alpine AS builder

WORKDIR /app

# Install dependencies
COPY package.json bun.lockb ./
COPY packages ./packages
COPY apps/backend ./apps/backend

# Install all dependencies
RUN bun install --frozen-lockfile

# Build packages
RUN bun run build --filter=@ovds/*

# Build backend
WORKDIR /app/apps/backend
RUN bun run build

# Production stage
FROM oven/bun:1.1-alpine AS runner

WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S ovds && \
    adduser -S ovds -u 1001 -G ovds

# Copy built artifacts
COPY --from=builder --chown=ovds:ovds /app/apps/backend/dist ./dist
COPY --from=builder --chown=ovds:ovds /app/apps/backend/package.json ./
COPY --from=builder --chown=ovds:ovds /app/packages ./packages
COPY --from=builder --chown=ovds:ovds /app/node_modules ./node_modules

# Copy certificates
COPY --chown=ovds:ovds certs ./certs

USER ovds

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -q --spider http://localhost:3000/health || exit 1

CMD ["bun", "dist/main.js"]
```

### Frontend Dockerfile (Multi-stage with Nginx)

```dockerfile
# apps/frontend/Dockerfile
# Build stage
FROM oven/bun:1.1-alpine AS builder

WORKDIR /app

COPY package.json bun.lockb ./
COPY packages ./packages
COPY apps/frontend ./apps/frontend

RUN bun install --frozen-lockfile

WORKDIR /app/apps/frontend
RUN bun run build

# Production stage - Nginx
FROM nginx:1.25-alpine AS runner

# Copy built assets
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html

# Copy nginx config
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf

# Create non-root user
RUN addgroup -g 1001 -S nginx && \
    adduser -S nginx -u 1001 -G nginx

USER nginx

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget -q --spider http://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
```

### Nginx Dockerfile (with mTLS certs)

```dockerfile
# nginx/Dockerfile
FROM nginx:1.25-alpine

# Copy nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf
COPY conf.d/ /etc/nginx/conf.d/

# Copy certificates
COPY certs/ /etc/nginx/certs/

# Create non-root user
RUN addgroup -g 1001 -S nginx && \
    adduser -S nginx -u 1001 -G nginx

# Set permissions
RUN chown -R nginx:nginx /etc/nginx/certs /etc/nginx/conf.d /var/cache/nginx /var/run

USER nginx

EXPOSE 443 8443

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget -q --spider https://localhost/health || exit 1

CMD ["nginx", "-g", "daemon off;"]
```

---

## GitHub Actions CI/CD Pipeline

### Main CI Workflow

```yaml
# .github/workflows/ci.yml
name: CI Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

env:
  REGISTRY: ghcr.io
  IMAGE_NAME: ${{ github.repository }}

jobs:
  # Code Quality
  lint-and-typecheck:
    name: Lint & Typecheck
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
        with:
          bun-version: latest
      
      - name: Install dependencies
        run: bun install --frozen-lockfile
      
      - name: Run lint
        run: bun run lint
      
      - name: Run typecheck
        run: bun run typecheck

  # Unit Tests
  unit-tests:
    name: Unit Tests
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
      
      - name: Install dependencies
        run: bun install --frozen-lockfile
      
      - name: Run unit tests
        run: bun test --filter=@ovds/tax-engine --filter=@ovds/ledger --filter=@ovds/compliance --filter=@ovds/contracts

  # Integration Tests
  integration-tests:
    name: Integration Tests
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_DB: ovds_test
          POSTGRES_USER: test
          POSTGRES_PASSWORD: test
        ports: [5432:5432]
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7
        ports: [6379:6379]
      kafka:
        image: confluentinc/cp-kafka:7.5.0
        env:
          KAFKA_BROKER_ID: 1
          KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
          KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
        ports: [9092:9092]
      zookeeper:
        image: confluentinc/cp-zookeeper:7.5.0
        env:
          ZOOKEEPER_CLIENT_PORT: 2181
        ports: [2181:2181]
      schema-registry:
        image: confluentinc/cp-schema-registry:7.5.0
        env:
          SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: PLAINTEXT://kafka:9092
        ports: [8081:8081]
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
      
      - name: Install dependencies
        run: bun install --frozen-lockfile
      
      - name: Run database migrations
        run: |
          cd packages/database
          bunx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/ovds_test
      
      - name: Run integration tests
        run: bun test --filter=apps/backend --testPathPattern=integration
        env:
          DATABASE_URL: postgresql://test:test@localhost:5432/ovds_test
          REDIS_URL: redis://localhost:6379
          KAFKA_BROKERS: localhost:9092
          SCHEMA_REGISTRY_URL: http://localhost:8081

  # Contract Tests
  contract-tests:
    name: Contract Tests
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
      
      - name: Install dependencies
        run: bun install --frozen-lockfile
      
      - name: Run contract tests
        run: |
          bun test --filter=apps/backend --testPathPattern=contracts
          bun test --filter=apps/frontend --testPathPattern=contracts

  # Build Docker Images
  build-images:
    name: Build Docker Images
    needs: [lint-and-typecheck, unit-tests, integration-tests, contract-tests]
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3
      
      - name: Log in to Container Registry
        uses: docker/login-action@v3
        with:
          registry: ${{ env.REGISTRY }}
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      
      - name: Extract metadata for Backend
        id: meta-backend
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-backend
          tags: |
            type=ref,event=branch
            type=ref,event=pr
            type=sha,prefix={{branch}}-
            type=raw,value=latest,enable={{is_default_branch}}
      
      - name: Build and push Backend
        uses: docker/build-push-action@v5
        with:
          context: .
          file: apps/backend/Dockerfile
          push: true
          tags: ${{ steps.meta-backend.outputs.tags }}
          labels: ${{ steps.meta-backend.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
      
      - name: Extract metadata for Frontend
        id: meta-frontend
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-frontend
          tags: |
            type=ref,event=branch
            type=ref,event=pr
            type=sha,prefix={{branch}}-
            type=raw,value=latest,enable={{is_default_branch}}
      
      - name: Build and push Frontend
        uses: docker/build-push-action@v5
        with:
          context: .
          file: apps/frontend/Dockerfile
          push: true
          tags: ${{ steps.meta-frontend.outputs.tags }}
          labels: ${{ steps.meta-frontend.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
      
      # Repeat for other services (portal, ovds-mor, bank, external-auditor, developer, nginx)
      - name: Build and push other services
        run: |
          for service in portal ovds-mor bank external-auditor developer nginx; do
            docker build -t ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-$service:${{ github.sha }} -f apps/$service/Dockerfile .
            docker push ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-$service:${{ github.sha }}
          done

  # Deploy to Staging
  deploy-staging:
    name: Deploy to Staging
    needs: build-images
    if: github.event_name == 'push' && github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - name: Deploy to Staging
        run: |
          # Deploy via Docker Swarm or Kubernetes
          kubectl set image deployment/ovds-backend backend=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-backend:${{ github.sha }} -n staging
          kubectl set image deployment/ovds-frontend frontend=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-frontend:${{ github.sha }} -n staging
          # ... other services
        env:
          KUBECONFIG: ${{ secrets.STAGING_KUBECONFIG }}

  # Deploy to Production
  deploy-production:
    name: Deploy to Production
    needs: build-images
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Deploy to Production (Blue-Green)
        run: |
          # Blue-green deployment
          kubectl set image deployment/ovds-backend-blue backend=${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}-backend:${{ github.sha }} -n production
          kubectl rollout status deployment/ovds-backend-blue -n production --timeout=300s
          
          # Health check
          sleep 30
          HEALTH=$(curl -sf https://api-staging.ovds.et/health || echo "failed")
          if [ "$HEALTH" = "failed" ]; then
            echo "Health check failed, rolling back"
            kubectl rollout undo deployment/ovds-backend-blue -n production
            exit 1
          fi
          
          # Switch traffic
          kubectl patch service ovds-backend -p '{"spec":{"selector":{"version":"blue"}}}' -n production
        env:
          KUBECONFIG: ${{ secrets.PRODUCTION_KUBECONFIG }}
```

### Database Migration Workflow

```yaml
# .github/workflows/db-migrate.yml
name: Database Migration

on:
  workflow_dispatch:
    inputs:
      environment:
        description: 'Target environment'
        required: true
        type: choice
        options: [staging, production]
      migration_name:
        description: 'Migration name (optional)'
        required: false
        type: string

jobs:
  migrate:
    name: Run Database Migration
    runs-on: ubuntu-latest
    environment: ${{ github.event.inputs.environment }}
    steps:
      - name: Checkout
        uses: actions/checkout@v4
      
      - name: Setup Bun
        uses: oven-sh/setup-bun@v1
      
      - name: Install dependencies
        run: bun install --frozen-lockfile
      
      - name: Generate Prisma Client
        run: cd packages/database && bunx prisma generate
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
      
      - name: Run Migration
        run: |
          cd packages/database
          if [ "${{ github.event.inputs.migration_name }}" != "" ]; then
            bunx prisma migrate dev --name "${{ github.event.inputs.migration_name }}"
          else
            bunx prisma migrate deploy
          fi
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
      
      - name: Verify Migration
        run: |
          cd packages/database
          bunx prisma migrate status
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

---

## Health Checks & Monitoring

### Service Health Endpoints

```typescript
// apps/backend/src/health/health.controller.ts
@Controller('health')
export class HealthController {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private kafka: KafkaService,
    private rabbitmq: RabbitMQService
  ) {}

  @Get()
  async check(): Promise<HealthCheckResult> {
    const checks = await Promise.allSettled([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkKafka(),
      this.checkRabbitMQ()
    ]);

    const results = checks.map((check, i) => ({
      service: ['database', 'redis', 'kafka', 'rabbitmq'][i],
      status: check.status === 'fulfilled' ? 'healthy' : 'unhealthy',
      details: check.status === 'fulfilled' ? check.value : { error: check.reason.message },
      timestamp: new Date().toISOString()
    }));

    const overall = results.every(r => r.status === 'healthy') ? 'healthy' : 'degraded';

    return {
      status: overall,
      timestamp: new Date().toISOString(),
      version: process.env.APP_VERSION,
      checks: results
    };
  }

  private async checkDatabase(): Promise<{ connected: boolean; latency: number }> {
    const start = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    return { connected: true, latency: Date.now() - start };
  }

  private async checkRedis(): Promise<{ connected: boolean; latency: number }> {
    const start = Date.now();
    await this.redis.ping();
    return { connected: true, latency: Date.now() - start };
  }

  private async checkKafka(): Promise<{ connected: boolean; brokers: number }> {
    const metadata = await this.kafka.getMetadata();
    return { connected: true, brokers: metadata.brokers.length };
  }

  private async checkRabbitMQ(): Promise<{ connected: boolean; queues: number }> {
    const connection = await this.rabbitmq.getConnection();
    return { connected: true, queues: 0 }; // Simplified
  }
}
```

---

## Rollback Strategy

```bash
#!/bin/bash
# scripts/rollback.sh

set -e

ENVIRONMENT=$1
SERVICE=$2
PREVIOUS_VERSION=$3

if [ -z "$ENVIRONMENT" ] || [ -z "$SERVICE" ] || [ -z "$PREVIOUS_VERSION" ]; then
    echo "Usage: ./rollback.sh <environment> <service> <previous_version>"
    exit 1
fi

echo "Rolling back $SERVICE in $ENVIRONMENT to version $PREVIOUS_VERSION"

# Kubernetes rollback
kubectl rollout undo deployment/ovds-$SERVICE -n $ENVIRONMENT --to-revision=$PREVIOUS_VERSION

# Wait for rollback
kubectl rollout status deployment/ovds-$SERVICE -n $ENVIRONMENT --timeout=300s

# Verify health
sleep 10
HEALTH=$(curl -sf https://api-$ENVIRONMENT.ovds.et/health || echo "failed")

if [ "$HEALTH" = "failed" ]; then
    echo "Rollback failed health check!"
    exit 1
fi

echo "Rollback completed successfully"
```

---

## Related Skills

- `ovds-nginx-mtls` — Nginx gateway configuration in containers
- `ovds-system-integration` — Service orchestration and networking
- `ovds-database-schema` — Migration management in CI/CD
- `ovds-test-suite` — Test pipeline integration
- `ovds-nestjs-backend` — Backend containerization
- `ovds-api-spec` — API health checks
