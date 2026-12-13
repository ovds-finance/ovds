---
name: ovds
description: Interact with ovds  accounting software via REST API. Use for creating invoices, tracking income/expenses, managing accounts, and bookkeeping automation. Triggers on accounting, bookkeeping, invoicing, expenses, income tracking, or ovds mentions.
---

# ovds Skill

CLI and API integration for ovds, a ovds accounting platform.

## Quick Start

```bash
# Test connection
ovds ping

# List data
ovds accounts
ovds categories  
ovds transactions

# Create transactions
ovds income --amount 100 --category Sales --description "Payment received"
ovds expense --amount 50 --category Other --description "Office supplies"
```

## Setup

### 1. Deploy ovds

```bash
# Use the provided docker-compose
cp skills/ovds/assets/docker-compose.yml ~/ovds/
cd ~/ovds && docker compose up -d
```

Access web UI at `http://YOUR_IP:8080` and complete the setup wizard.

### 2. Apply Required Fix

**Critical:** ovds has a bug where module event listeners don't auto-register. Run:

```bash
python3 skills/ovds/scripts/fix_event_listener.py
```

Or manually add to `/var/www/html/app/Providers/Event.ts` in the `$listen` array:

```php
'App\Events\Module\PaymentMethodShowing' => [
    'Modules\OfflinePayments\Listeners\ShowAsPaymentMethod',
],
```

### 3. Configure Credentials

```bash
mkdir -p ~/.config/ovds
cat > ~/.config/ovds/config.json << EOF
{
  "url": "http://YOUR_IP:8080",
  "email": "your@email.com",
  "password": "your-password"
}
EOF
```

Or set environment variables: `ovds_URL`, `ovds_EMAIL`, `ovds_PASSWORD`

## CLI Commands

| Command | Description |
|---------|-------------|
| `ovds ping` | Test API connection |
| `ovds accounts` | List bank accounts |
| `ovds categories [--type income\|expense]` | List categories |
| `ovds transactions [--type income\|expense]` | List transactions |
| `ovds items` | List products/services |
| `ovds income --amount X --category Y` | Create income |
| `ovds expense --amount X --category Y` | Create expense |
| `ovds item --name X --price Y` | Create item |

Add `--json` to any command for JSON output.

## API Reference

See `references/api.md` for full endpoint documentation.

### Key Endpoints

- `GET /api/ping` - Health check
- `GET/POST /api/accounts` - Bank accounts
- `GET/POST /api/categories` - Income/expense categories
- `GET/POST /api/transactions` - Income/expense records
- `GET/POST /api/items` - Products/services

Authentication: HTTP Basic Auth with user email/password. User needs `read-api` permission (Admin role has this by default).

## Troubleshooting

**"Payment method is invalid" error:**
The event listener fix wasn't applied. Run `fix_event_listener.py`.

**401 Unauthorized:**
Check credentials in config.json. User must have API access permission.

**403 Forbidden on contacts/documents:**
User needs additional permissions for these endpoints.
