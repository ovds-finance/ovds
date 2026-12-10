---
name: ovds-nginx-mtls
description: Nginx mTLS Gateway Configuration for OVDS ecosystem - Mutual TLS termination, OAuth2/JWT validation, rate limiting, IP whitelisting, digital signature verification, request/response transformation, protocol translation (JSON ↔ XML/UBL/ISO20022), circuit breakers, health checks. Use when configuring the API gateway for secure inter-service and external actor communication.
---

# OVDS Nginx mTLS Gateway Configuration

You are configuring the **Nginx mTLS Gateway** — the single entry point for all external and internal traffic in the OVDS ecosystem, providing mutual TLS authentication, JWT/OAuth2 validation, rate limiting, and protocol translation for 13+ institutional actors.

---

## Certificate external-auditor & PKI Structure

### Certificate Hierarchy

```
OVDS Root CA (Offline, Air-gapped)
├── OVDS Intermediate CA (Online, HSM-backed)
│   ├── Server Certificates (Nginx, Backend, Frontends)
│   ├── Client Certificates (External Actors)
│   │   ├── MoR Client Cert
│   │   ├── ERCA Client Cert
│   │   ├── Bank Client Certs (CBE, Telebirr, M-Pesa)
│   │   ├── Fayda Client Cert
│   │   ├── Transport Client Cert
│   │   ├── PPA Client Cert
│   │   ├── AABE Client Cert
│   │   └── Auditor Client Certs
│   └── Service Mesh Certificates (mTLS between microservices)
```

### Certificate Generation Scripts

```bash
#!/bin/bash
# scripts/generate-certs.sh

set -e

CA_DIR="./certs/ca"
INTERMEDIATE_DIR="./certs/intermediate"
SERVER_DIR="./certs/server"
CLIENT_DIR="./certs/clients"

# 1. Create Root CA (run once, offline)
create_root_ca() {
    mkdir -p $CA_DIR/{private,certs,crl,newcerts}
    chmod 700 $CA_DIR/private
    
    # Generate root key
    openssl genrsa -aes256 -out $CA_DIR/private/ovds-root-ca.key.pem 4096
    
    # Generate root cert (10 years)
    openssl req -config $CA_DIR/openssl.cnf \
        -key $CA_DIR/private/ovds-root-ca.key.pem \
        -new -x509 -days 3650 -sha256 -extensions v3_ca \
        -out $CA_DIR/certs/ovds-root-ca.cert.pem \
        -subj "/C=ET/O=OVDS/OU=Certificate external-auditor/CN=OVDS Root CA"
    
    chmod 444 $CA_DIR/certs/ovds-root-ca.cert.pem
}

# 2. Create Intermediate CA
create_intermediate_ca() {
    mkdir -p $INTERMEDIATE_DIR/{private,certs,crl,newcerts,csr}
    chmod 700 $INTERMEDIATE_DIR/private
    
    # Generate intermediate key
    openssl genrsa -aes256 -out $INTERMEDIATE_DIR/private/ovds-intermediate.key.pem 4096
    
    # Generate CSR
    openssl req -config $INTERMEDIATE_DIR/openssl.cnf \
        -new -sha256 \
        -key $INTERMEDIATE_DIR/private/ovds-intermediate.key.pem \
        -out $INTERMEDIATE_DIR/csr/ovds-intermediate.csr.pem \
        -subj "/C=ET/O=OVDS/OU=Certificate external-auditor/CN=OVDS Intermediate CA"
    
    # Sign with root CA
    openssl ca -config $CA_DIR/openssl.cnf \
        -extensions v3_intermediate_ca \
        -days 1825 -notext -md sha256 \
        -in $INTERMEDIATE_DIR/csr/ovds-intermediate.csr.pem \
        -out $INTERMEDIATE_DIR/certs/ovds-intermediate.cert.pem
    
    # Create CA chain
    cat $INTERMEDIATE_DIR/certs/ovds-intermediate.cert.pem \
        $CA_DIR/certs/ovds-root-ca.cert.pem \
        > $INTERMEDIATE_DIR/certs/ca-chain.cert.pem
}

# 3. Generate Server Certificate (Nginx)
create_server_cert() {
    local SERVER_NAME=$1
    local SAN=$2
    
    mkdir -p $SERVER_DIR
    
    # Generate key
    openssl genrsa -out $SERVER_DIR/$SERVER_NAME.key.pem 2048
    
    # Generate CSR with SAN
    openssl req -config $INTERMEDIATE_DIR/openssl.cnf \
        -key $SERVER_DIR/$SERVER_NAME.key.pem \
        -new -sha256 \
        -out $SERVER_DIR/$SERVER_NAME.csr.pem \
        -subj "/C=ET/O=OVDS/OU=API Gateway/CN=$SERVER_NAME"
    
    # Create SAN config
    cat > $SERVER_DIR/$SERVER_NAME.san.cnf <<EOF
[req]
distinguished_name = req_distinguished_name
req_extensions = v3_req
prompt = no

[req_distinguished_name]
C = ET
O = OVDS
OU = API Gateway
CN = $SERVER_NAME

[v3_req]
keyUsage = keyEncipherment, dataEncipherment
extendedKeyUsage = serverAuth, clientAuth
subjectAltName = @alt_names

[alt_names]
DNS.1 = $SERVER_NAME
DNS.2 = localhost
IP.1 = 127.0.0.1
$SAN
EOF
    
    # Sign with intermediate CA
    openssl ca -config $INTERMEDIATE_DIR/openssl.cnf \
        -extensions v3_req \
        -days 365 -notext -md sha256 \
        -in $SERVER_DIR/$SERVER_NAME.csr.pem \
        -out $SERVER_DIR/$SERVER_NAME.cert.pem \
        -extfile $SERVER_DIR/$SERVER_NAME.san.cnf
}

# 4. Generate Client Certificates for External Actors
create_client_cert() {
    local ACTOR_NAME=$1
    local ACTOR_TIN=$2
    local ACTOR_ROLE=$3
    
    mkdir -p $CLIENT_DIR/$ACTOR_NAME
    
    # Generate key
    openssl genrsa -out $CLIENT_DIR/$ACTOR_NAME/client.key.pem 2048
    
    # Generate CSR
    openssl req -config $INTERMEDIATE_DIR/openssl.cnf \
        -key $CLIENT_DIR/$ACTOR_NAME/client.key.pem \
        -new -sha256 \
        -out $CLIENT_DIR/$ACTOR_NAME/client.csr.pem \
        -subj "/C=ET/O=OVDS/OU=$ACTOR_ROLE/CN=$ACTOR_NAME"
    
    # Create client config
    cat > $CLIENT_DIR/$ACTOR_NAME/client.san.cnf <<EOF
[req]
distinguished_name = req_distinguished_name
req_extensions = v3_req
prompt = no

[req_distinguished_name]
C = ET
O = OVDS
OU = $ACTOR_ROLE
CN = $ACTOR_NAME

[v3_req]
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = clientAuth
subjectAltName = @alt_names

[alt_names]
otherName.1 = 1.3.6.1.4.1.311.20.2.3;UTF8:$ACTOR_TIN
EOF
    
    # Sign with intermediate CA
    openssl ca -config $INTERMEDIATE_DIR/openssl.cnf \
        -extensions v3_req \
        -days 365 -notext -md sha256 \
        -in $CLIENT_DIR/$ACTOR_NAME/client.csr.pem \
        -out $CLIENT_DIR/$ACTOR_NAME/client.cert.pem \
        -extfile $CLIENT_DIR/$ACTOR_NAME/client.san.cnf
    
    # Create PKCS#12 for distribution
    openssl pkcs12 -export \
        -in $CLIENT_DIR/$ACTOR_NAME/client.cert.pem \
        -inkey $CLIENT_DIR/$ACTOR_NAME/client.key.pem \
        -certfile $INTERMEDIATE_DIR/certs/ca-chain.cert.pem \
        -out $CLIENT_DIR/$ACTOR_NAME/client.p12 \
        -passout pass:$ACTOR_NAME
}

# Generate all client certificates
create_all_client_certs() {
    # MoR
    create_client_cert "mor" "ET-00000001-0" "Ministry of Revenue"
    
    # ERCA
    create_client_cert "erca" "ET-00000002-0" "Ethiopian Revenues Customs external-auditor"
    
    # Banks
    create_client_cert "cbe" "ET-10000001-0" "Commercial Bank of Ethiopia"
    create_client_cert "telebirr" "ET-10000002-0" "Ethio Telecom Telebirr"
    create_client_cert "mpesa" "ET-10000003-0" "Safaricom M-Pesa"
    
    # Fayda
    create_client_cert "fayda" "ET-00000003-0" "National ID Program"
    
    # Transport
    create_client_cert "transport" "ET-00000004-0" "Transport external-auditor"
    
    # PPA
    create_client_cert "ppa" "ET-00000005-0" "Public Procurement external-auditor"
    
    # AABE
    create_client_cert "aabe" "ET-00000006-0" "Addis Ababa Stock Exchange"
    
    # Auditors
    create_client_cert "auditor-deloitte" "ET-20000001-0" "External Auditor"
    create_client_cert "auditor-pwc" "ET-20000002-0" "External Auditor"
    create_client_cert "auditor-ey" "ET-20000003-0" "External Auditor"
    create_client_cert "auditor-kpmg" "ET-20000004-0" "External Auditor"
}
```

---

## Nginx Configuration

### Main nginx.conf (Production)

```nginx
# nginx/nginx.conf
user nginx;
worker_processes auto;
worker_rlimit_nofile 65535;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 8192;
    use epoll;
    multi_accept on;
    accept_mutex on;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    
    # Logging
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for" '
                    'rt=$request_time uct="$upstream_connect_time" '
                    'uht="$upstream_header_time" urt="$upstream_response_time" '
                    'ssl_cert="$ssl_client_verify" ssl_dn="$ssl_client_s_dn"';
    
    access_log /var/log/nginx/access.log main buffer=32k flush=5s;
    
    # Performance
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    keepalive_requests 1000;
    types_hash_max_size 2048;
    server_tokens off;
    
    # Buffer sizes
    client_body_buffer_size 16k;
    client_header_buffer_size 1k;
    client_max_body_size 50m;
    large_client_header_buffers 4 8k;
    
    # Timeouts
    client_body_timeout 60s;
    client_header_timeout 60s;
    send_timeout 60s;
    
    # SSL/TLS
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:50m;
    ssl_session_timeout 1h;
    ssl_session_tickets off;
    
    # OCSP Stapling
    ssl_stapling on;
    ssl_stapling_verify on;
    resolver 1.1.1.1 8.8.8.8 valid=300s;
    resolver_timeout 5s;
    
    # Security Headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self';" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
    
    # Rate Limiting Zones
    limit_req_zone $binary_remote_addr zone=api_global:50m rate=1000r/s;
    limit_req_zone $binary_remote_addr zone=api_auth:10m rate=50r/m;
    limit_req_zone $binary_remote_addr zone=api_write:20m rate=200r/s;
    limit_req_zone $binary_remote_addr zone=webhook:10m rate=500r/s;
    limit_conn_zone $binary_remote_addr zone=conn_limit:20m;
    
    # Upstream Services (with service discovery via Consul/DNS)
    upstream backend_api {
        least_conn;
        server backend-1:3000 max_fails=3 fail_timeout=30s weight=3;
        server backend-2:3000 max_fails=3 fail_timeout=30s weight=3;
        server backend-3:3000 max_fails=3 fail_timeout=30s weight=3;
        keepalive 100;
        keepalive_requests 1000;
        keepalive_timeout 60s;
    }
    
    upstream frontend_app {
        least_conn;
        server frontend-1:80 max_fails=3 fail_timeout=30s;
        server frontend-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    upstream portal_app {
        least_conn;
        server portal-1:80 max_fails=3 fail_timeout=30s;
        server portal-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    upstream mor_app {
        least_conn;
        server mor-1:80 max_fails=3 fail_timeout=30s;
        server mor-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    upstream bank_app {
        least_conn;
        server bank-1:80 max_fails=3 fail_timeout=30s;
        server bank-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    upstream external-auditor_app {
        least_conn;
        server external-auditor-1:80 max_fails=3 fail_timeout=30s;
        server external-auditor-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    upstream developer_app {
        least_conn;
        server developer-1:80 max_fails=3 fail_timeout=30s;
        server developer-2:80 max_fails=3 fail_timeout=30s;
        keepalive 50;
    }
    
    # GeoIP for geo-blocking (optional)
    # geoip_country /etc/nginx/geoip/GeoIP.dat;
    
    # Map for client certificate validation
    map $ssl_client_verify $client_verify_status {
        SUCCESS "verified";
        FAILED:certrevoked "revoked";
        FAILED:certexpired "expired";
        FAILED:certnotvalid "not_valid";
        FAILED:certuntrusted "untrusted";
        FAILED:certpurpose "wrong_purpose";
        FAILED:certsig "bad_signature";
        NONE "none";
        default "unknown";
    }
    
    # Map for extracting TIN from client certificate
    map $ssl_client_s_dn $client_tin {
        ~*TIN=([^,]+) $1;
        default "";
    }
    
    # Main API Gateway Server (mTLS on 443)
    server {
        listen 443 ssl http2;
        listen [::]:443 ssl http2;
        server_name api.ovds.et;
        
        # Server Certificate
        ssl_certificate /etc/nginx/certs/server/api.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/api.ovds.et.key.pem;
        
        # Client CA for mTLS
        ssl_client_certificate /etc/nginx/certs/ca/ca-chain.cert.pem;
        ssl_verify_client on;
        ssl_verify_depth 2;
        
        # Client Certificate Variables
        set $client_cert_dn $ssl_client_s_dn;
        set $client_cert_serial $ssl_client_serial;
        set $client_cert_fingerprint $ssl_client_fingerprint;
        set $client_cert_notbefore $ssl_client_not_before;
        set $client_cert_notafter $ssl_client_not_after;
        
        # Rate Limiting
        limit_req zone=api_global burst=2000 nodelay;
        limit_conn conn_limit 500;
        
        # Health Check (no auth required)
        location = /health {
            access_log off;
            ssl_verify_client off;
            return 200 "healthy\n";
            add_header Content-Type text/plain;
        }
        
        # Identity & Registry
        location /api/v1/identity/ {
            limit_req zone=api_write burst=100 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            proxy_set_header X-Client-Cert-Serial $client_cert_serial;
            proxy_set_header X-Client-Cert-Fingerprint $client_cert_fingerprint;
            proxy_set_header X-Client-Cert-Status $client_verify_status;
            proxy_set_header X-Client-TIN $client_tin;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Fiscal & Tax (VAT, WHT, TOT, E-Invoicing)
        location /api/v1/fiscal/ {
            limit_req zone=api_write burst=500 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            proxy_set_header X-Client-TIN $client_tin;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Ledger & Accounting
        location /api/v1/ledger/ {
            limit_req zone=api_write burst=200 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Compliance & Validation
        location /api/v1/compliance/ {
            limit_req zone=api_write burst=100 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Reporting & Audit
        location /api/v1/reporting/ {
            limit_req zone=api_write burst=100 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Disaster Fund
        location /api/v1/disaster-fund/ {
            limit_req zone=api_write burst=100 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            proxy_set_header X-Client-TIN $client_tin;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Public Disaster Fund Dashboard (no mTLS)
        location = /api/v1/disaster-fund/dashboard {
            limit_req zone=api_global burst=50 nodelay;
            ssl_verify_client off;
            proxy_pass http://backend_api;
            include /etc/nginx/proxy_params.conf;
        }
        
        # Public Receipt Verification (no mTLS)
        location ~ ^/api/v1/disaster-fund/verify/receipt/ {
            limit_req zone=api_global burst=100 nodelay;
            ssl_verify_client off;
            proxy_pass http://backend_api;
            include /etc/nginx/proxy_params.conf;
        }
        
        # External Actor Webhooks (mTLS + HMAC)
        location /api/v1/webhooks/ {
            limit_req zone=webhook burst=1000 nodelay;
            proxy_pass http://backend_api;
            proxy_set_header X-Client-Cert-DN $client_cert_dn;
            proxy_set_header X-Client-Cert-Status $client_verify_status;
            proxy_set_header X-Webhook-Signature $http_x_signature;
            include /etc/nginx/proxy_params.conf;
        }
        
        # OAuth2 / Authorization Server (separate endpoint)
        location /oauth2/ {
            limit_req zone=api_auth burst=20 nodelay;
            proxy_pass http://backend_api;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # Auth Server (mTLS on 8443)
    server {
        listen 8443 ssl http2;
        listen [::]:8443 ssl http2;
        server_name auth.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/auth.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/auth.ovds.et.key.pem;
        ssl_client_certificate /etc/nginx/certs/ca/ca-chain.cert.pem;
        ssl_verify_client optional;
        
        limit_req zone=api_auth burst=50 nodelay;
        
        location / {
            proxy_pass http://backend_api;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # Frontend Applications (HTTPS on 443, no mTLS for browsers)
    server {
        listen 443 ssl http2;
        listen [::]:443 ssl http2;
        server_name app.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/app.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/app.ovds.et.key.pem;
        
        # No client cert verification for browser clients
        ssl_verify_client off;
        
        # SPA Routing
        location / {
            proxy_pass http://frontend_app;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
        }
        
        # API Proxy for frontend
        location /api/ {
            proxy_pass http://backend_api;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # Portal Subdomain
    server {
        listen 443 ssl http2;
        server_name portal.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/portal.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/portal.ovds.et.key.pem;
        ssl_verify_client off;
        
        location / {
            proxy_pass http://portal_app;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # MoR Dashboard
    server {
        listen 443 ssl http2;
        server_name mor.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/mor.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/mor.ovds.et.key.pem;
        ssl_verify_client off;
        
        location / {
            proxy_pass http://mor_app;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # Bank Portal
    server {
        listen 443 ssl http2;
        server_name bank.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/bank.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/bank.ovds.et.key.pem;
        ssl_verify_client off;
        
        location / {
            proxy_pass http://bank_app;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # external-auditor Portal
    server {
        listen 443 ssl http2;
        server_name external-auditor.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/external-auditor.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/external-auditor.ovds.et.key.pem;
        ssl_verify_client off;
        
        location / {
            proxy_pass http://external-auditor_app;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # Developer Portal
    server {
        listen 443 ssl http2;
        server_name developer.ovds.et;
        
        ssl_certificate /etc/nginx/certs/server/developer.ovds.et.cert.pem;
        ssl_certificate_key /etc/nginx/certs/server/developer.ovds.et.key.pem;
        ssl_verify_client off;
        
        location / {
            proxy_pass http://developer_app;
            include /etc/nginx/proxy_params.conf;
        }
    }
    
    # HTTP to HTTPS Redirect
    server {
        listen 80;
        listen [::]:80;
        server_name api.ovds.et auth.ovds.et app.ovds.et portal.ovds.et mor.ovds.et bank.ovds.et external-auditor.ovds.et developer.ovds.et;
        
        return 301 https://$host$request_uri;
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

# mTLS headers
proxy_set_header X-Client-Cert-DN $client_cert_dn;
proxy_set_header X-Client-Cert-Serial $client_cert_serial;
proxy_set_header X-Client-Cert-Fingerprint $client_cert_fingerprint;
proxy_set_header X-Client-Cert-Status $client_verify_status;
proxy_set_header X-Client-TIN $client_tin;
proxy_set_header X-Client-Cert-NotBefore $client_cert_notbefore;
proxy_set_header X-Client-Cert-NotAfter $client_cert_notafter;

# Timeouts
proxy_connect_timeout 5s;
proxy_send_timeout 30s;
proxy_read_timeout 60s;

# Buffering
proxy_buffering on;
proxy_buffer_size 8k;
proxy_buffers 16 8k;
proxy_busy_buffers_size 16k;

# Caching
proxy_cache_valid 200 302 5m;
proxy_cache_valid 404 1m;
proxy_cache_use_stale error timeout updating http_500 http_502 http_503 http_504;
proxy_cache_lock on;

# Circuit Breaker
proxy_next_upstream error timeout http_500 http_502 http_503 http_504;
proxy_next_upstream_tries 3;
proxy_next_upstream_timeout 10s;

# WebSocket Support
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_read_timeout 86400;
```

---

## Rate Limiting Configuration

### Dynamic Rate Limiting by Actor Tier

```nginx
# Dynamic rate limiting based on client certificate
map $ssl_client_s_dn $rate_limit_zone {
    ~*OU=Ministry of Revenue api_unlimited;
    ~*OU=Ethiopian Revenues Customs external-auditor api_unlimited;
    ~*OU=Bank api_high;
    ~*OU=Telecom api_high;
    ~*OU=National ID Program api_high;
    ~*OU=Transport external-auditor api_medium;
    ~*OU=Public Procurement external-auditor api_medium;
    ~*OU=Addis Ababa Stock Exchange api_medium;
    ~*OU=External Auditor api_medium;
    default api_low;
}

# Rate limit zones
limit_req_zone $rate_limit_zone zone=api_unlimited:10m rate=10000r/s;
limit_req_zone $rate_limit_zone zone=api_high:20m rate=1000r/s;
limit_req_zone $rate_limit_zone zone=api_medium:20m rate=200r/s;
limit_req_zone $rate_limit_zone zone=api_low:20m rate=50r/s;

# Apply in location
location /api/v1/ {
    limit_req zone=$rate_limit_zone burst=2x nodelay;
    # ...
}
```

---

## Certificate Management

### Certificate Rotation Script

```bash
#!/bin/bash
# scripts/rotate-certs.sh

set -e

CERT_DIR="/etc/nginx/certs"
BACKUP_DIR="/backups/certs/$(date +%Y%m%d-%H%M%S)"

echo "Starting certificate rotation..."

# 1. Backup current certificates
mkdir -p $BACKUP_DIR
cp -r $CERT_DIR/server $BACKUP_DIR/
cp -r $CERT_DIR/ca $BACKUP_DIR/

# 2. Generate new server certificates
for server in api.ovds.et auth.ovds.et app.ovds.et portal.ovds.et mor.ovds.et bank.ovds.et external-auditor.ovds.et developer.ovds.et; do
    echo "Rotating certificate for $server..."
    
    # Generate new key
    openssl genrsa -out $CERT_DIR/server/$server.key.pem.new 2048
    
    # Generate CSR
    openssl req -config $CERT_DIR/intermediate/openssl.cnf \
        -key $CERT_DIR/server/$server.key.pem.new \
        -new -sha256 \
        -out $CERT_DIR/server/$server.csr.pem \
        -subj "/C=ET/O=OVDS/OU=API Gateway/CN=$server"
    
    # Sign with intermediate CA
    openssl ca -config $CERT_DIR/intermediate/openssl.cnf \
        -extensions v3_req \
        -days 365 -notext -md sha256 \
        -in $CERT_DIR/server/$server.csr.pem \
        -out $CERT_DIR/server/$server.cert.pem.new \
        -extfile $CERT_DIR/server/$server.san.cnf
    
    # Atomic swap
    mv $CERT_DIR/server/$server.key.pem.new $CERT_DIR/server/$server.key.pem
    mv $CERT_DIR/server/$server.cert.pem.new $CERT_DIR/server/$server.cert.pem
done

# 3. Reload Nginx
nginx -s reload

# 4. Verify
sleep 5
for server in api.ovds.et auth.ovds.et app.ovds.et; do
    echo "Verifying $server..."
    openssl s_client -connect $server:443 -servername $server \
        -cert $CERT_DIR/clients/test/client.cert.pem \
        -key $CERT_DIR/clients/test/client.key.pem \
        -CAfile $CERT_DIR/ca/ca-chain.cert.pem \
        </dev/null 2>/dev/null | openssl x509 -noout -dates
done

echo "Certificate rotation completed successfully"
```

### Automated Renewal (Cron)

```yaml
# Kubernetes CronJob for cert renewal
apiVersion: batch/v1
kind: CronJob
metadata:
  name: cert-renewal
  namespace: ovds
spec:
  schedule: "0 2 * * 0"  # Weekly on Sunday at 2 AM
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: cert-renewal
            image: ovds/cert-manager:latest
            command: ["/scripts/rotate-certs.sh"]
            env:
            - name: VAULT_ADDR
              value: "https://vault.ovds.et"
            - name: VAULT_TOKEN
              valueFrom:
                secretKeyRef:
                  name: vault-token
                  key: token
            volumeMounts:
            - name: certs
              mountPath: /etc/nginx/certs
            - name: scripts
              mountPath: /scripts
          volumes:
          - name: certs
            persistentVolumeClaim:
              claimName: nginx-certs-pvc
          - name: scripts
            configMap:
              name: cert-rotation-scripts
          restartPolicy: OnFailure
```

---

## Monitoring & Alerting

### Nginx Metrics (Prometheus)

```nginx
# Enable stub_status for metrics
location /nginx_status {
    stub_status on;
    allow 127.0.0.1;
    allow 10.0.0.0/8;
    deny all;
}
```

### Key Metrics to Monitor

| Metric | Alert Threshold | Description |
|--------|-----------------|-------------|
| `nginx_http_requests_total` | > 10000 rps | Total request rate |
| `nginx_http_request_duration_seconds` | p99 > 2s | Request latency |
| `nginx_ssl_handshake_duration_seconds` | p99 > 500ms | TLS handshake time |
| `nginx_upstream_connect_time` | > 1s | Upstream connection |
| `nginx_ssl_client_verify_failed_total` | > 10/min | mTLS failures |
| `nginx_connections_active` | > 5000 | Active connections |
| `nginx_rate_limit_exceeded_total` | > 100/min | Rate limit hits |

### Alerting Rules (Prometheus)

```yaml
groups:
- name: nginx-alerts
  rules:
  - alert: NginxHighErrorRate
    expr: rate(nginx_http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: "High 5xx error rate on Nginx"
      
  - alert: NginxHighLatency
    expr: histogram_quantile(0.99, rate(nginx_http_request_duration_seconds_bucket[5m])) > 2
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High request latency"
      
  - alert: NginxMTLSFailureSpike
    expr: rate(nginx_ssl_client_verify_failed_total[5m]) > 10
    for: 1m
    labels:
      severity: critical
    annotations:
      summary: "mTLS verification failures spiking"
      
  - alert: NginxRateLimitExceeded
    expr: rate(nginx_rate_limit_exceeded_total[5m]) > 100
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "Rate limits being exceeded frequently"
```

---

## Related Skills

- `ovds-system-integration` — Service mesh and gateway architecture
- `ovds-docker-cicd` — Nginx containerization and deployment
- `ovds-core-identifiers` — TIN extraction from client certificates
- `ovds-api-spec` — API gateway contracts
- `ovds-external-integrations` — Actor-specific mTLS configuration
- `ovds-rbac` — Role extraction from certificates