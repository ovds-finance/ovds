---
inclusion: auto
name: ovds-mcp
description: Guide for using the OVDS MCP tools to interact with the OVDS accounting instance. Triggers when the user mentions accounting, invoices, transactions, income, expenses, categories, bank accounts, bookkeeping, ovds, or financial records.
---

# OVDS MCP — Usage Guide

The `ovds` MCP server is registered and running. Use its tools whenever the user asks about accounting data, financial records, or OVDS operations.

## Available Tools

| Tool | When to use |
|---|---|
| `ovds_ping` | Verify the OVDS instance is reachable before any other call |
| `ovds_list_accounts` | Show available bank/cash accounts |
| `ovds_get_account` | Look up a specific account by ID |
| `ovds_list_categories` | List income or expense categories; pass `type` to filter |
| `ovds_create_category` | Create a new income/expense category |
| `ovds_list_transactions` | List all or filtered (income/expense) transactions |
| `ovds_get_transaction` | Retrieve a single transaction by ID |
| `ovds_create_income` | Record a payment received / income entry |
| `ovds_create_expense` | Record a payment made / expense entry |
| `ovds_delete_transaction` | Remove a transaction permanently |
| `ovds_list_items` | List products and services |
| `ovds_create_item` | Create a new product or service item |

## Typical Workflows

### Record an income payment
1. `ovds_list_accounts` → pick an `account_id`
2. `ovds_list_categories` with `type: "income"` → pick a `category_id`
3. `ovds_create_income` with amount, account_id, category_id

### Record an expense
1. `ovds_list_accounts` → pick an `account_id`
2. `ovds_list_categories` with `type: "expense"` → pick a `category_id`
3. `ovds_create_expense` with amount, account_id, category_id

### Check cash flow
1. `ovds_list_transactions` with `type: "income"` — total inflows
2. `ovds_list_transactions` with `type: "expense"` — total outflows

## Configuration

Credentials and instance URL are in `.kiro/settings/mcp.json` (workspace) and `~/.kiro/settings/mcp.json` (user-level).

```
OVDS_URL       http://localhost/aka/public
OVDS_EMAIL     admin@ovds.local
OVDS_PASSWORD  (see .kiro/settings/mcp.json)
OVDS_COMPANY   1
```

## Server Source

`packages/ovds-mcp/` — standalone Node.js MCP server, no NestJS dependency.  
Rebuild after source changes: `pnpm nx build ovds-mcp`
