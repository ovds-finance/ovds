---
name: ethiopia-fullstack-nx-react-nestjs-prisma
description: Comprehensive architectural, technical, and go-to-market skill guide for building software in Ethiopia using Nx, React, NestJS, and Prisma across getting hired, B2B freelancing, and startup MVPs.
---

# Ethiopia Full-Stack Engineering & Business Execution Skill
**Stack:** Nx Monorepo · React · NestJS · Prisma · PostgreSQL  
**Region:** Ethiopia (Addis Ababa, Mekelle, Hawassa, Bahir Dar, Adama) & Global Remote

---

## 1. Core Technical Architecture (Ethiopia-Ready Stack)

When building software for the Ethiopian market or remote engineering teams, structure your Nx workspace to maximize code reuse, offline resilience, and local API compliance.

### 1.1 Standard Nx Workspace Topology
```text
workspace/
├── apps/
│   ├── web-portal/          # React (Vite) - Customer/Public interface
│   ├── backoffice/          # React (Vite) - Admin, Finance, & Operations dashboard
│   └── core-api/            # NestJS - Modular REST/GraphQL backend
├── libs/
│   ├── database/            # Prisma schema, migrations, seed scripts, PrismaService
│   ├── shared-contracts/    # Shared TypeScript DTOs, interfaces, & Zod schemas
│   ├── ethiopia-integrations/ # Chapa, ArifPay, SantimPay, AfroMessage, Ethiopian Calendar utils
│   ├── auth-rbac/           # JWT, Phone OTP auth, Guards, Role decorators
│   └── ui-components/       # Reusable accessible React UI kit (Tailwind + Radix/shadcn)
└── docker-compose.yml       # PostgreSQL + Redis + MinIO (local S3-compatible storage)
```

### 1.2 Essential Local Technical Patterns
1. **Phone-Number-First Authentication:** Many Ethiopian users rely on phone numbers rather than email. Normalize inputs to E.164 (`+2519...` or `+2517...`) and authenticate via SMS OTP (AfroMessage / GeezSMS).
2. **Idempotent Payment Webhooks:** When integrating Chapa, ArifPay, or Telebirr, always verify HMAC signatures, store raw webhook payloads, and wrap balance/order updates inside `prisma.$transaction()` using unique transaction reference keys (`tx_ref`) to prevent double-crediting.
3. **Dual Calendar & Localization Support:** Store all timestamps in UTC in PostgreSQL via Prisma, and convert on the React frontend using `i18next` (Amharic, Tigrinya, Afaan Oromo, English) plus an Ethiopian Calendar (EC) formatter.
4. **Offline-First & Low-Bandwidth Resilience:** Configure React Vite PWA plugins + TanStack Query persistence so POS cashiers and clinic receptionists can queue writes locally during brief ISP drops.

---

## 2. Track A: Getting Hired (Ethiopian Tech Firms & Remote Agencies)

### 2.1 Target Employer Categories
* **Ethiopian Fintech & Payment Infrastructure:** Chapa, ArifPay, SantimPay, Kacha, Telebirr ecosystem integrators, and commercial bank digital innovation labs.
* **Remote Outsourcing & Talent Networks:** Ethiopian tech agencies and global talent networks serving US/EU startups (e.g., Gebeya, A2SV / Eskalate network companies, Addis Ababa software studios).
* **Enterprise & NGO Contractors:** Firms building ERP, logistics, and M&E (Monitoring & Evaluation) platforms for telecoms, airlines, and international NGOs.

### 2.2 Flagship Portfolio Project Spec
Build one production-grade Nx monorepo that proves senior-level engineering:
* **System:** Multi-Tenant Payment & Invoicing Gateway.
* **Must-Have Technical Proof Points:**
  * Strict Nx module boundary enforcement (`@nx/enforce-module-boundaries`).
  * Prisma multi-tenant row isolation, composite indexes, and zero N+1 queries.
  * NestJS custom decorators, global exception filters, Swagger/OpenAPI docs, and BullMQ background retry queues.
  * CI pipeline running `nx affected -t lint test build`.

---

## 3. Track B: Freelancing & Selling Ready-Made B2B Software

### 3.1 High-Demand Ready-Made Software Products
| Sector | Product | Key Local Features | Monetization |
| :--- | :--- | :--- | :--- |
| **Pharmacies & Retail** | Cloud/Hybrid POS & Stock System | Batch/expiry alerts, barcode scanner support, 15% VAT calculation, thermal receipt printing | Setup fee + Monthly SaaS fee |
| **SACCOs & Microfinance** | Member Savings & Loan Manager | Share capital ledger, automated loan amortization, Chapa/Telebirr deposit links, SMS receipts | Tiered monthly fee by member count |
| **Clinics & Diagnostic Labs** | Clinic Management System (HMS) | Triage queue, doctor EMR notes, printable lab result PDFs, cashier billing | One-time license + Annual support |
| **Private Schools** | School ERP & Fee Portal | Student attendance, report card PDF generator, parent SMS alerts, bank transfer slip verification | Per-student per-term fee |
| **Commercial Buildings** | Property & Utility Billing App | Rent invoicing, shared water/power bill splitting, automated SMS overdue reminders | Flat monthly fee per building |

### 3.2 Local Go-to-Market Execution
1. **Pre-Seeded Local Demo:** Load realistic Ethiopian data (ETB pricing, local names, Amharic/Tigrinya UI toggle) before pitching.
2. **Hybrid Deployment Option:** Offer cloud hosting (VPS) for connected offices or a local Docker mini-PC setup for shops that want data stored on-site.

---

## 4. Track C: Building & Launching a Startup MVP

### 4.1 High-Potential Ethiopian Startup Verticals
* **B2B FMCG Distribution:** Direct ordering & inventory restocking between wholesalers and neighborhood kiosks (*suk*).
* **AgriTech Cooperative Ledger:** Digital crop weighing, quality grading, and instant farmer payouts for agricultural unions.
* **Diaspora & Local Property Booking:** Verified furnished apartment/guesthouse marketplace supporting both ETB (Chapa/Telebirr) and international cards.
* **On-Demand Home & Auto Services:** Vetted technician dispatch platform (electricians, plumbers, mechanics) in major urban centers.

### 4.2 4-Week MVP Sprint Plan
* **Week 1:** Initialize Nx workspace, design Prisma schema, implement `+251` Phone OTP auth & RBAC.
* **Week 2:** Build core user transaction loop and internal operations admin portal.
* **Week 3:** Integrate Chapa/ArifPay checkout + webhook handler + AfroMessage SMS notifications.
* **Week 4:** Deploy via Docker/Coolify on a VPS, onboard 10–20 pilot users, and measure retention.

---

## 5. Starter Code Reference (NestJS + Prisma Webhook Pattern)

```typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@workspace/database';
import * as crypto from 'crypto';

@Injectable()
export class PaymentWebhookService {
  constructor(private readonly prisma: PrismaService) {}

  verifySignature(rawBody: string, signature: string, secret: string): boolean {
    const hash = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(signature));
  }

  async handleVerifiedPayment(txRef: string, amount: number, providerRef: string) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { txRef } });
      if (!payment) throw new BadRequestException('Transaction not found');
      if (payment.status === 'COMPLETED') return payment; // Idempotent guard

      return tx.payment.update({
        where: { txRef },
        data: {
          status: 'COMPLETED',
          providerRef,
          paidAt: new Date(),
        },
      });
    });
  }
}
```
