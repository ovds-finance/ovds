# OVDS REST API Reference

Base URL: `{OVDS_URL}/api`  
Auth: HTTP Basic Auth (`email:password` base64-encoded in `Authorization` header)  
Required header: `X-Company: {company_id}` (default: `1`)  
Format: JSON (`Content-Type: application/json`, `Accept: application/json`)

---

## Health

### GET /ping
Check API connectivity.

**Response**
```json
{ "data": { "version": "3.x.x" } }
```

---

## Accounts

### GET /accounts
List all bank/cash accounts.

**Response**
```json
{
  "data": [
    {
      "id": 1,
      "name": "Cash",
      "number": "1000",
      "currency_code": "USD",
      "opening_balance": 0,
      "current_balance": 5000.00,
      "enabled": true
    }
  ],
  "meta": { "current_page": 1, "last_page": 1, "per_page": 25, "total": 1 }
}
```

### GET /accounts/{id}
Get a single account.

---

## Categories

### GET /categories
List categories. Optional query param: `?type=income|expense|item|other`

**Response**
```json
{
  "data": [
    { "id": 1, "name": "Sales", "type": "income", "color": "#55588b", "enabled": true }
  ]
}
```

### POST /categories
Create a category.

**Request body**
```json
{
  "name": "Software Subscriptions",
  "type": "expense",
  "color": "#e74c3c",
  "enabled": true
}
```

---

## Transactions

### GET /transactions
List transactions. Optional: `?type=income|expense`

**Response**
```json
{
  "data": [
    {
      "id": 1,
      "type": "income",
      "amount": 1500.00,
      "currency_code": "USD",
      "currency_rate": 1,
      "account_id": 1,
      "category_id": 2,
      "description": "Client payment",
      "paid_at": "2026-11-02",
      "reference": "INV-001"
    }
  ]
}
```

### GET /transactions/{id}
Get a single transaction.

### POST /transactions
Create a transaction.

**Request body**
```json
{
  "type": "income",
  "amount": 500.00,
  "currency_code": "USD",
  "currency_rate": 1,
  "account_id": 1,
  "category_id": 2,
  "description": "Consulting fee",
  "paid_at": "2026-11-02",
  "reference": "REF-001"
}
```

**Notes**
- `type` must be `"income"` or `"expense"`
- `paid_at` is ISO date (`YYYY-MM-DD`); defaults to today if omitted
- `currency_rate` is `1` for the company's default currency

### DELETE /transactions/{id}
Delete a transaction. Returns `204 No Content`.

---

## Items (Products & Services)

### GET /items
List all items.

**Response**
```json
{
  "data": [
    {
      "id": 1,
      "name": "Web Design",
      "description": "Custom website design service",
      "sale_price": 800.00,
      "purchase_price": 0,
      "category_id": 3,
      "enabled": true
    }
  ]
}
```

### POST /items
Create an item.

**Request body**
```json
{
  "name": "Annual Support",
  "description": "12 months of technical support",
  "sale_price": 1200.00,
  "purchase_price": 600.00,
  "category_id": 3,
  "enabled": true
}
```

---

## Error Responses

| Status | Meaning |
|---|---|
| `401 Unauthorized` | Bad credentials or user lacks `read-api` permission |
| `403 Forbidden` | User authenticated but lacks access to this resource |
| `404 Not Found` | Resource ID does not exist |
| `422 Unprocessable Entity` | Validation error — check `errors` field in response body |

**Example 422 body**
```json
{
  "errors": {
    "amount": ["The amount field is required."],
    "account_id": ["The selected account id is invalid."]
  }
}
```

---

## Pagination

All list endpoints return paginated results:

```json
{
  "data": [...],
  "meta": {
    "current_page": 1,
    "last_page": 3,
    "per_page": 25,
    "total": 72
  }
}
```

Add `?page=2` to fetch subsequent pages.

---

## MCP Tool → API Mapping

| MCP Tool | HTTP Method | Endpoint |
|---|---|---|
| `ovds_ping` | GET | `/ping` |
| `ovds_list_accounts` | GET | `/accounts` |
| `ovds_get_account` | GET | `/accounts/{id}` |
| `ovds_list_categories` | GET | `/categories[?type=]` |
| `ovds_create_category` | POST | `/categories` |
| `ovds_list_transactions` | GET | `/transactions[?type=]` |
| `ovds_get_transaction` | GET | `/transactions/{id}` |
| `ovds_create_income` | POST | `/transactions` (type=income) |
| `ovds_create_expense` | POST | `/transactions` (type=expense) |
| `ovds_delete_transaction` | DELETE | `/transactions/{id}` |
| `ovds_list_items` | GET | `/items` |
| `ovds_create_item` | POST | `/items` |
