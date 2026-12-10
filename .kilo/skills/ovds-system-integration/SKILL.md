---
name: ovds-system-integration
description: System integration architecture for OVDS ecosystem - API Gateway (Nginx + mTLS), Event Bus (Kafka/RabbitMQ), NestJS Microservices, PostgreSQL Database Layer. Use when designing or implementing the central integration backbone connecting 13+ external actors, core microservices, and unified data layer. Covers real-time event streaming, service discovery, circuit breakers, and distributed tracing.
---

# OVDS System Integration Architecture

You are implementing the **central integration backbone** of the OVDS ecosystem — connecting 13+ external actors, core microservices, and the unified data layer through a secure, scalable, and observable architecture.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                        EXTERNAL & INSTITUTIONAL PORTALS                          │
│  [Taxpayer Portal] [Bank/Telebirr/M-Pesa] [Gov: MoR/ERCA/Trade/Land/Justice]   │
│         │                    │                         │                        │
│         └────────────────────┼─────────────────────────┘                        │
│                              ▼                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                    SECURITY & API GATEWAY LAYER (Nginx + mTLS)                  │
│  • Mutual TLS (mTLS) & OAuth2/JWT Authentication (Role-Based & Audience-Restricted) │
│  • Rate Limiting, IP Whitelisting & Digital Signature Verification              │
│  • Request/Response Transformation, Protocol Translation (JSON ↔ XML/UBL/ISO20022)│
└─────────────────────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│              CENTRAL INTEROPERABILITY & EVENT BUS (Kafka / RabbitMQ)            │
│  • Real-time Event Streaming:                                                   │
│    - [Invoice.Created] → Triggers Tax Calculation (MoR) & Bank Settlement      │
│    - [License.Issued] → Unlocks Bank Account Opening & E-Commerce Registration  │
│    - [Disaster.Donated] → Updates Restricted Trust Ledger & Tax Credit Receipt  │
│    - [Loan.Approved] → Verifies Tax Clearance & Land Collateral (Justice/Land)  │
│  • Dead Letter Queues, Retry Policies, Event Replay, Schema Registry           │
└─────────────────────────────────────────────────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
┌─────────────────────┐ ┌──────────────┐ ┌─────────────────────┐
│  CORE MICROSERVICES │ │ COMPLIANCE   │ │ REPORTING & AUDIT   │
│  & COMPLIANCE       │ │ ENGINES      │ │ ENGINE              │
│  (NestJS)           │ │ (NestJS)     │ │ (NestJS)            │
├─────────────────────┤ ├──────────────┤ ├─────────────────────┤
│ • Identity & Registry    │ • IFRS/IPSAS/ISA    │ • IFRS Financial Stmts   │
│ • Fiscal & Tax Engine    │ • Validation Rules  │ • IPSAS Gov Reports      │
│   (UBL 2.1, VAT/WHT)     │ • AABE Compliance   │ • Audit Trail (ISA 230)  │
│ • Trade/Investment       │ • Disaster Fund     │ • XBRL Filing (ECMA)     │
│   Licenses               │   Trust Ledger      │ • Regulatory Dashboards  │
│ • Land & Justice Deeds   │ • Immutable Audit   │                         │
│ • Disaster Fund Trust    │   Trail             │                         │
└─────────────────────┘ └──────────────┘ └─────────────────────┘
              │               │               │
              └───────────────┼───────────────┘
                              ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                  UNIFIED DATA & LEDGER LAYER (PostgreSQL + Prisma)              │
│  [Master Entity DB] [Transaction & Ledger DB] [Document & Vault DB] [Audit DB] │
│   (TIN, Fayda, Roles)    (Double-Entry, IFRS/IPSAS)  (Deeds, Stamps, Seals)    │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1. API Gateway (Nginx + mTLS)

### Nginx Configuration

```nginx
# /etc/nginx/nginx.conf
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 4096;
    use epoll;
    multi_accept on;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    
    # Logging
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for" '
                    'rt=$request_time uct="$upstream_connect_time" '
                    'uht="$upstream_header_time" urt="$upstream_response_time"';
    
    access_log /var/log/nginx/access.log main;
    
    # Performance
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    
    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;
    
    # Rate Limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/s;
    limit_req_zone $binary_remote_addr zone=auth:10m rate=10r/s;
    limit_conn_zone $binary_remote_addr zone=conn:10m;
    
    # Upstream Services
    upstream identity_service {
        least_conn;
        server identity-service:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    upstream fiscal_service {
        least_conn;
        server fiscal-service:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    upstream ledger_service {
        least_conn;
        server ledger-service:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    upstream compliance_service {
        least_conn;
        server compliance-service:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    upstream reporting_service {
        least_conn;
        server reporting-service:3000 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    # mTLS Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # Main Server Block
    server {
        listen 443 ssl http2;
        server_name api.ovds.et;
        
        # mTLS Certificates
        ssl_certificate /etc/nginx/certs/server.crt;
        ssl_certificate_key /etc/nginx/certs/server.key;
        ssl_client_certificate /etc/nginx/certs/ca.crt;
        ssl_verify_client on;
        ssl_verify_depth 2;
        
        # Client Certificate Variables
        set $client_cert_dn $ssl_client_s_dn;
        set $client_cert_serial $ssl_client_serial;
        set $client_cert_fingerprint $ssl_client_fingerprint;
        
        # Rate Limiting
        limit_req zone=api burst=200 nodelay;
        limit_conn conn 100;
        
        # Health Check (no auth)
        location /health {
            access_log off;
            return 200 "healthy\n";
        }
        
        # Identity & Registry
        location /api/v1/identity/ {
            limit_req zone=api burst=50 nodelay;
            proxy_pass http://identity_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            proxy_set_header X-Client-Cert-Serial $client_cert_serial;
            proxy_set_header X-Client-Cert-Fingerprint $client_cert_fingerprint;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Fiscal & Tax (VAT, WHT, TOT, E-Invoicing)
        location /api/v1/fiscal/ {
            limit_req zone=api burst=100 nodelay;
            proxy_pass http://fiscal_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Ledger & Accounting
        location /api/v1/ledger/ {
            limit_req zone=api burst=100 nodelay;
            proxy_pass http://ledger_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Compliance & Validation
        location /api/v1/compliance/ {
            limit_req zone=api burst=50 nodelay;
            proxy_pass http://compliance_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Reporting & Audit
        location /api/v1/reporting/ {
            limit_req zone=api burst=50 nodelay;
            proxy_pass http://reporting_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Disaster Fund
        location /api/v1/disaster-fund/ {
            limit_req zone=api burst=50 nodelay;
            proxy_pass http://fiscal_service; # Handles disaster fund too
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # External Actor Webhooks (no rate limit for trusted actors)
        location /api/v1/webhooks/ {
            # Verify HMAC signature in upstream
            proxy_pass http://fiscal_service;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # OAuth2/Authorization Server (separate port)
    server {
        listen 8443 ssl http2;
        server_name auth.ovds.et;
        
        ssl_certificate /etc/nginx/certs/auth-server.crt;
        ssl_certificate_key /etc/nginx/certs/auth-server.key;
        ssl_client_certificate /etc/nginx/certs/ca.crt;
        ssl_verify_client optional;
        
        limit_req zone=auth burst=20 nodelay;
        
        location / {
            proxy_pass http://auth-service:3000;
            include /etc/nginx/proxy_params.conf;
        }
    }
}
```

### Proxy Parameters

```nginx
# /etc/nginx/proxy_params.conf
proxy_http_version 1.1;
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header X-Request-ID $request_id;

proxy_connect_timeout 5s;
proxy_send_timeout 30s;
proxy_read_timeout 30s;

proxy_buffering on;
proxy_buffer_size 4k;
proxy_buffers 8 4k;

proxy_cache_valid 200 302 5m;
proxy_cache_valid 404 1m;

# Circuit Breaker
proxy_next_upstream error timeout http_500 http_502 http_503 http_504;
proxy_next_upstream_tries 3;
proxy_next_upstream_timeout 10s;
```

---

## 2. Event Bus (Kafka / RabbitMQ)

### Kafka Configuration

```yaml
# docker-compose.kafka.yml
version: '3.8'
services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
      ZOOKEEPER_TICK_TIME: 2000
    volumes:
      - zookeeper-data:/var/lib/zookeeper/data
      - zookeeper-logs:/var/lib/zookeeper/log

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
      - "9093:9093"  # SSL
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
    volumes:
      - kafka-data:/var/lib/kafka/data
      - ./certs/kafka:/etc/kafka/secrets

  schema-registry:
    image: confluentinc/cp-schema-registry:7.5.0
    depends_on:
      - kafka
    ports:
      - "8081:8081"
    environment:
      SCHEMA_REGISTRY_HOST_NAME: schema-registry
      SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: PLAINTEXT://kafka:9092
      SCHEMA_REGISTRY_LISTENERS: http://0.0.0.0:8081
      SCHEMA_REGISTRY_AVRO_COMPATIBILITY_LEVEL: BACKWARD

  kafka-connect:
    image: confluentinc/cp-kafka-connect:7.5.0
    depends_on:
      - kafka
      - schema-registry
    ports:
      - "8083:8083"
    environment:
      CONNECT_BOOTSTRAP_SERVERS: kafka:9092
      CONNECT_GROUP_ID: ovds-connect-cluster
      CONNECT_CONFIG_STORAGE_TOPIC: ovds-connect-configs
      CONNECT_OFFSET_STORAGE_TOPIC: ovds-connect-offsets
      CONNECT_STATUS_STORAGE_TOPIC: ovds-connect-status
      CONNECT_KEY_CONVERTER: io.confluent.connect.avro.AvroConverter
      CONNECT_VALUE_CONVERTER: io.confluent.connect.avro.AvroConverter
      CONNECT_KEY_CONVERTER_SCHEMA_REGISTRY_URL: http://schema-registry:8081
      CONNECT_VALUE_CONVERTER_SCHEMA_REGISTRY_URL: http://schema-registry:8081

volumes:
  zookeeper-data:
  zookeeper-logs:
  kafka-data:
```

### Topic Design

```typescript
// packages/core/src/event-bus/TopicRegistry.ts
export const KAFKA_TOPICS = {
  // Core Domain Events
  'ovds.invoice.created': {
    partitions: 12,
    replication: 3,
    retention: '7d',
    schema: InvoiceCreatedEventSchema
  },
  'ovds.invoice.validated': {
    partitions: 12,
    replication: 3,
    retention: '7d',
    schema: InvoiceValidatedEventSchema
  },
  'ovds.license.issued': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: LicenseIssuedEventSchema
  },
  'ovds.donation.received': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: DonationReceivedEventSchema
  },
  'ovds.disbursement.made': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: DisbursementMadeEventSchema
  },
  'ovds.loan.approved': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: LoanApprovedEventSchema
  },
  'ovds.tax.clearance.issued': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: TaxClearanceIssuedEventSchema
  },
  'ovds.audit.completed': {
    partitions: 3,
    replication: 3,
    retention: '90d',
    schema: AuditCompletedEventSchema
  },
  'ovds.entity.registered': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: EntityRegisteredEventSchema
  },
  'ovds.entity.updated': {
    partitions: 6,
    replication: 3,
    retention: '30d',
    schema: EntityUpdatedEventSchema
  },
  
  // Integration Events (External Actors)
  'ovds.integration.ecma.filing.submitted': {
    partitions: 3,
    replication: 3,
    retention: '30d',
    schema: EcmaFilingSubmittedSchema
  },
  'ovds.integration.telebirr.payment.completed': {
    partitions: 6,
    replication: 3,
    retention: '7d',
    schema: TelebirrPaymentCompletedSchema
  },
  'ovds.integration.fayda.identity.verified': {
    partitions: 6,
    replication: 3,
    retention: '7d',
    schema: FaydaIdentityVerifiedSchema
  },
  'ovds.integration.transport.ewaybill.checkpoint': {
    partitions: 6,
    replication: 3,
    retention: '7d',
    schema: TransportCheckpointSchema
  },
  'ovds.integration.ppa.contract.awarded': {
    partitions: 3,
    replication: 3,
    retention: '30d',
    schema: PpaContractAwardedSchema
  },
  
  // Dead Letter Queues
  'ovds.dlq': {
    partitions: 3,
    replication: 3,
    retention: '30d'
  }
} as const;
```

### Event Publisher & Consumer

```typescript
// packages/core/src/event-bus/EventBus.ts
@Injectable()
export class EventBus {
  private producer: KafkaProducer;
  private consumers: Map<string, KafkaConsumer> = new Map();
  private schemaRegistry: SchemaRegistry;

  constructor(
    @Inject('KAFKA_CONFIG') private config: KafkaConfig,
    private schemaRegistry: SchemaRegistry
  ) {
    this.producer = new KafkaProducer({
      brokers: config.brokers,
      ssl: config.ssl,
      clientId: 'ovds-event-bus',
      transactionalId: 'ovds-transactional',
      acks: 'all',
      maxInFlightRequests: 1
    });
  }

  async publish<T extends CoreEvent>(event: T): Promise<void> {
    const topic = this.getTopicForEvent(event.type);
    const schema = KAFKA_TOPICS[topic].schema;
    
    // Validate event against schema
    const validation = schema.validate(event);
    if (!validation.valid) {
      throw new EventValidationError(`Event validation failed: ${validation.errors.join(', ')}`);
    }

    // Serialize with Schema Registry
    const payload = await this.schemaRegistry.serialize(topic, event);

    await this.producer.send({
      topic,
      messages: [{
        key: event.payload.entityTin || event.payload.donorTin || event.payload.beneficiaryTin,
        value: payload,
        headers: {
          eventType: event.type,
          timestamp: event.timestamp.toISOString(),
          correlationId: event.correlationId || '',
          causationId: event.causationId || ''
        }
      }]
    });
  }

  async subscribe<T extends CoreEvent>(
    topic: string,
    groupId: string,
    handler: (event: T) => Promise<void>,
    options: ConsumerOptions = {}
  ): Promise<void> {
    const consumer = new KafkaConsumer({
      brokers: this.config.brokers,
      ssl: this.config.ssl,
      groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 10000,
      maxWaitTimeInMs: 5000,
      maxBytesPerPartition: 1048576
    });

    await consumer.subscribe({ topic, fromBeginning: options.fromBeginning || false });
    
    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const event = await this.schemaRegistry.deserialize<T>(topic, message.value);
          
          // Idempotency check
          const processed = await this.idempotencyStore.check(event.eventId);
          if (processed) {
            return; // Already processed
          }
          
          await handler(event);
          
          await this.idempotencyStore.mark(event.eventId);
        } catch (error) {
          // Send to DLQ
          await this.sendToDlq(topic, message, error);
          throw error; // Trigger retry
        }
      }
    });

    this.consumers.set(`${topic}:${groupId}`, consumer);
  }

  private async sendToDlq(topic: string, message: KafkaMessage, error: Error): Promise<void> {
    await this.producer.send({
      topic: 'ovds.dlq',
      messages: [{
        key: message.key,
        value: message.value,
        headers: {
          ...message.headers,
          originalTopic: topic,
          errorMessage: error.message,
          errorStack: error.stack || '',
          failedAt: new Date().toISOString(),
          retryCount: '0'
        }
      }]
    });
  }
}
```

---

## 3. NestJS Microservices Architecture

### Service Structure

```
apps/backend/src/
├── modules/
│   ├── identity/
│   │   ├── identity.module.ts
│   │   ├── controllers/
│   │   │   ├── entity.controller.ts
│   │   │   ├── registration.controller.ts
│   │   │   └── authentication.controller.ts
│   │   ├── services/
│   │   │   ├── entity-registry.service.ts
│   │   │   ├── tin-validation.service.ts
│   │   │   └── fayda-integration.service.ts
│   │   └── events/
│   │       └── entity.event-handler.ts
│   │
│   ├── fiscal/
│   │   ├── fiscal.module.ts
│   │   ├── controllers/
│   │   │   ├── vat.controller.ts
│   │   │   ├── wht.controller.ts
│   │   │   ├── e-invoice.controller.ts
│   │   │   └── customs.controller.ts
│   │   ├── services/
│   │   │   ├── vat-calculation.service.ts
│   │   │   ├── irn-generation.service.ts
│   │   │   ├── ubl-generator.service.ts
│   │   │   └── tax-engine.service.ts
│   │   └── events/
│   │       └── fiscal.event-handler.ts
│   │
│   ├── ledger/
│   │   ├── ledger.module.ts
│   │   ├── controllers/
│   │   │   ├── journal.controller.ts
│   │   │   ├── trial-balance.controller.ts
│   │   │   └── financial-statements.controller.ts
│   │   ├── services/
│   │   │   ├── ledger-engine.service.ts
│   │   │   ├── double-entry.service.ts
│   │   │   └── period-management.service.ts
│   │   └── events/
│   │       └── ledger.event-handler.ts
│   │
│   ├── compliance/
│   │   ├── compliance.module.ts
│   │   ├── controllers/
│   │   │   ├── ifrs-validation.controller.ts
│   │   │   ├── ipsas-validation.controller.ts
│   │   │   ├── aabe-compliance.controller.ts
│   │   │   └── disaster-fund.controller.ts
│   │   ├── services/
│   │   │   ├── ifrs-validator.service.ts
│   │   │   ├── ipsas-validator.service.ts
│   │   │   ├── aabe-validator.service.ts
│   │   │   └── disaster-fund-validator.service.ts
│   │   └── events/
│   │       └── compliance.event-handler.ts
│   │
│   ├── reporting/
│   │   ├── reporting.module.ts
│   │   ├── controllers/
│   │   │   ├── ifrs-reporting.controller.ts
│   │   │   ├── ipsas-reporting.controller.ts
│   │   │   ├── xbrl-filing.controller.ts
│   │   │   └── audit-trail.controller.ts
│   │   ├── services/
│   │   │   ├── ifrs-report-generator.service.ts
│   │   │   ├── ipsas-report-generator.service.ts
│   │   │   ├── xbrl-filing.service.ts
│   │   │   └── audit-trail.service.ts
│   │   └── events/
│   │       └── reporting.event-handler.ts
│   │
│   └── integration/
│       ├── integration.module.ts
│       ├── controllers/
│       │   ├── webhook.controller.ts
│       │   └── external-actor.controller.ts
│       └── services/
│           ├── integration-registry.service.ts
│           └── protocol-translator.service.ts
```

### Shared Module Configuration

```typescript
// apps/backend/src/app.module.ts
@Module({
  imports: [
    // Core Infrastructure
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, kafkaConfig, redisConfig, nginxConfig, securityConfig],
      validationSchema: joi.object({
        NODE_ENV: joi.string().valid('development', 'staging', 'production').required(),
        DATABASE_URL: joi.string().uri().required(),
        KAFKA_BROKERS: joi.string().required(),
        REDIS_URL: joi.string().uri().required(),
        JWT_PRIVATE_KEY: joi.string().required(),
        JWT_PUBLIC_KEY: joi.string().required(),
        MTLS_CERT_PATH: joi.string().required(),
        MTLS_KEY_PATH: joi.string().required(),
        MTLS_CA_PATH: joi.string().required()
      })
    }),
    
    // Database
    PrismaModule.forRoot({
      datasourceUrl: process.env.DATABASE_URL,
      logLevel: process.env.NODE_ENV === 'development' ? 'query' : 'error'
    }),
    
    // Event Bus
    KafkaModule.forRoot({
      brokers: process.env.KAFKA_BROKERS?.split(','),
      ssl: process.env.KAFKA_SSL === 'true',
      clientId: 'ovds-backend',
      schemaRegistryUrl: process.env.SCHEMA_REGISTRY_URL
    }),
    
    // Cache
    CacheModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        store: 'redis',
        url: config.get('REDIS_URL'),
        ttl: 300
      }),
      inject: [ConfigService]
    }),
    
    // Feature Modules
    IdentityModule,
    FiscalModule,
    LedgerModule,
    ComplianceModule,
    ReportingModule,
    IntegrationModule,
    
    // Health & Monitoring
    TerminusModule,
    ScheduleModule.forRoot()
  ],
  
  // Global Guards
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditLogInterceptor
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter
    }
  ]
})
export class AppModule implements OnModuleInit {
  constructor(
    private eventBus: EventBus,
    private integrationRegistry: IntegrationRegistry
  ) {}

  async onModuleInit() {
    // Register event handlers
    await this.registerEventHandlers();
    
    // Initialize external integrations
    await this.integrationRegistry.initializeAll();
  }

  private async registerEventHandlers() {
    // Invoice.Created → Tax Calculation + Bank Settlement
    await this.eventBus.subscribe(
      'ovds.invoice.created',
      'fiscal-service-tax-calculation',
      async (event: InvoiceCreatedEvent) => {
        await this.fiscalService.calculateTax(event.payload);
        await this.bankService.initiateSettlement(event.payload);
      }
    );

    // License.Issued → Bank Account Unlock + E-Commerce Registration
    await this.eventBus.subscribe(
      'ovds.license.issued',
      'integration-service-license-effects',
      async (event: LicenseIssuedEvent) => {
        await this.bankService.unlockAccountOpening(event.payload.entityTin);
        await this.ecommerceService.enableRegistration(event.payload.entityTin);
      }
    );

    // Disaster.Donated → Trust Ledger Update + Tax Credit Receipt
    await this.eventBus.subscribe(
      'ovds.donation.received',
      'ledger-service-disaster-fund',
      async (event: DonationReceivedEvent) => {
        await this.ledgerService.postDisasterFundDonation(event.payload);
        await this.taxService.generateTaxCreditReceipt(event.payload);
      }
    );

    // Loan.Approved → Tax Clearance Verification + Land Collateral Check
    await this.eventBus.subscribe(
      'ovds.loan.approved',
      'integration-service-loan-effects',
      async (event: LoanApprovedEvent) => {
        await this.taxService.verifyClearance(event.payload.borrowerTin);
        await this.landService.verifyCollateral(event.payload.collateralDetails);
        await this.justiceService.recordLien(event.payload);
      }
    );
  }
}
```

---

## 4. Service Discovery & Configuration

### Consul Integration

```typescript
// packages/shared-domains/src/infra/service-discovery/ConsulService.ts
@Injectable()
export class ConsulService {
  private consul: Consul;

  constructor(@Inject('CONSUL_CONFIG') config: ConsulConfig) {
    this.consul = new Consul({
      host: config.host,
      port: config.port,
      secure: config.secure,
      defaults: {
        token: config.token
      }
    });
  }

  async registerService(service: ServiceRegistration): Promise<void> {
    await this.consul.agent.service.register({
      name: service.name,
      id: `${service.name}-${service.instanceId}`,
      address: service.address,
      port: service.port,
      tags: service.tags,
      check: {
        http: `http://${service.address}:${service.port}/health`,
        interval: '10s',
        timeout: '5s',
        deregisterCriticalServiceAfter: '30s'
      },
      meta: {
        version: service.version,
        environment: process.env.NODE_ENV,
        capabilities: service.capabilities.join(',')
      }
    });
  }

  async discoverServices(name: string): Promise<ServiceInstance[]> {
    const services = await this.consul.catalog.service.nodes(name);
    return services.map(s => ({
      id: s.ServiceID,
      name: s.ServiceName,
      address: s.ServiceAddress,
      port: s.ServicePort,
      tags: s.ServiceTags,
      meta: s.ServiceMeta,
      health: s.Checks.every(c => c.Status === 'passing')
    }));
  }

  async getHealthyInstance(name: string): Promise<ServiceInstance | null> {
    const instances = await this.discoverServices(name);
    const healthy = instances.filter(i => i.health);
    if (healthy.length === 0) return null;
    
    // Round-robin or least connections
    return healthy[Math.floor(Math.random() * healthy.length)];
  }
}
```

---

## 5. Distributed Tracing (OpenTelemetry)

```typescript
// packages/shared-domains/src/infra/tracing/TracingModule.ts
@Module({})
export class TracingModule {
  static forRoot(config: TracingConfig): DynamicModule {
    return {
      module: TracingModule,
      providers: [
        {
          provide: 'TRACER',
          useFactory: () => {
            const sdk = new NodeSDK({
              resource: new Resource({
                [SemanticResourceAttributes.SERVICE_NAME]: config.serviceName,
                [SemanticResourceAttributes.SERVICE_VERSION]: config.version,
                [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV
              }),
              traceExporter: new OTLPTraceExporter({
                url: config.otlpEndpoint,
                headers: { Authorization: `Bearer ${config.otlpToken}` }
              }),
              instrumentations: [
                getNodeAutoInstrumentations(),
                new PrismaInstrumentation(),
                new NestInstrumentation(),
                new KafkaInstrumentation()
              ],
              sampler: new ParentBasedSampler({
                root: new TraceIdRatioBasedSampler(config.sampleRate)
              })
            });
            
            sdk.start();
            return sdk.getTracerProvider().getTracer(config.serviceName);
          }
        }
      ],
      exports: ['TRACER']
    };
  }
}

// Usage in services
@Injectable()
export class FiscalService {
  constructor(@Inject('TRACER') private tracer: Tracer) {}

  async calculateTax(invoice: Invoice): Promise<TaxCalculation> {
    return this.tracer.startActiveSpan('fiscal.calculateTax', async (span) => {
      try {
        span.setAttribute('invoice.irn', invoice.irn);
        span.setAttribute('invoice.amount', invoice.amount);
        span.setAttribute('entity.tin', invoice.sellerTin);
        
        const result = await this.taxEngine.calculate(invoice);
        
        span.setAttribute('tax.vat', result.vat);
        span.setAttribute('tax.total', result.total);
        span.setStatus({ code: SpanStatusCode.OK });
        
        return result;
      } catch (error) {
        span.recordException(error);
        span.setStatus({ code: SpanStatusCode.ERROR, message: error.message });
        throw error;
      } finally {
        span.end();
      }
    });
  }
}
```

---

## 6. Circuit Breaker & Resilience

```typescript
// packages/shared-domains/src/infra/resilience/CircuitBreaker.ts
@Injectable()
export class CircuitBreaker {
  private circuits = new Map<string, CircuitState>();
  
  constructor(
    @Inject('CIRCUIT_BREAKER_CONFIG') private config: CircuitBreakerConfig
  ) {}

  async execute<T>(serviceName: string, operation: () => Promise<T>): Promise<T> {
    const circuit = this.getCircuit(serviceName);
    
    if (circuit.state === CircuitState.OPEN) {
      if (Date.now() - circuit.lastFailureTime > this.config.resetTimeout) {
        circuit.state = CircuitState.HALF_OPEN;
      } else {
        throw new CircuitOpenError(`Circuit breaker open for ${serviceName}`);
      }
    }

    try {
      const result = await operation();
      this.onSuccess(serviceName);
      return result;
    } catch (error) {
      this.onFailure(serviceName);
      throw error;
    }
  }

  private onSuccess(serviceName: string): void {
    const circuit = this.circuits.get(serviceName);
    if (circuit) {
      circuit.failureCount = 0;
      if (circuit.state === CircuitState.HALF_OPEN) {
        circuit.state = CircuitState.CLOSED;
      }
    }
  }

  private onFailure(serviceName: string): void {
    const circuit = this.getCircuit(serviceName);
    circuit.failureCount++;
    circuit.lastFailureTime = Date.now();
    
    if (circuit.failureCount >= this.config.failureThreshold) {
      circuit.state = CircuitState.OPEN;
    }
  }

  private getCircuit(serviceName: string): CircuitState {
    if (!this.circuits.has(serviceName)) {
      this.circuits.set(serviceName, {
        state: CircuitState.CLOSED,
        failureCount: 0,
        lastFailureTime: 0
      });
    }
    return this.circuits.get(serviceName)!;
  }
}
```

---

## Related Skills

- `ovds-nginx-mtls` — Detailed Nginx mTLS gateway configuration
- `ovds-docker-cicd` — Containerized deployment of all services
- `ovds-api-spec` — API contracts for all microservices
- `ovds-external-integrations` — Actor-specific integration implementations
- `ovds-database-schema` — Unified data layer schema
- `ovds-nestjs-backend` — NestJS module patterns
- `ovds-test-suite` — Integration testing for event flows