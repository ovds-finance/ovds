using english language do update gap entire Ovds ካምፓኒታት (Companies) ከምኡ’ውን ሞጁላት (Modules / Apps) ብቐሊሉ ካብ ዳሽቦርድ (Dashboard) ወይ ብኮማንድ (CLI) ምምሕዳር (Manage)

1.	ካምፓኒታት ምምሕዳር (Managing Companies)

ኣብ Akaunting ሓደ ኣካውንት ተጠቒምካ ብዙሓት ካምፓኒታት ክትፈጥርን ክተመሓድርን ትኽእል ኢኻ፦
• ሓድሽ ካምፓኒ ንምፍጣር (Add New Company): ኣብ ጸጋማይ ወገን ዘሎ ናቪጌሽን ሜኑ (Navigation Menu) ናይቲ ሕጂ ዘለኻዮ ካምፓኒ ስም (Company Name) ጠውቕ። ካብኡ Manage Companies ዝብል ምረጽ እሞ New Company ዝብል ብምጥዋቕ ዝርዝር ሓበሬታ (ስም፣ ኢመይል፣ ባጤራ፣ ሃገር) መሊእካ Save ግበር።
• ካብ ሓደ ካምፓኒ ናብ ካልእ ንምቕያር (Switch Company): ኣብ ናይ ካምፓኒታት ዝርዝር (Manage Companies) ኣቲኻ ኣብ ልዕሊ እቲ እትደልዮ ካምፓኒ ማውስ (Hover) ምስ እተጸግዕ Switch ዝብል መማረጺ ይመጽእ። 

ብእኡ ጌርካ ናብቲ ካልእ ካምፓኒ ትሰጋገር።
• ምምሕያሽ፣ ምዕጻው ወይ ምድምሳስ (Edit, Disable, Delete): ኣብቲ Manage Companies ገጽ ኮይንካ ነቲ ካምፓኒ ሓበሬታኡ ንምቕያር Edit፣ ንግዚኡ ደው ንምባል Disable፣ ወይ ንሓዋሩ ንምጥፋእ Delete ክትጥቀም ትኽእል።
• ሓፈሻዊ ቅጥዕታት (Company Settings): ኣብ ውሽጢ እቲ ካምፓኒ ኮይንካ ናብ Settings > Company ብምኻድ ሎጎ (Logo)፣ ታክስ ቁጽሪ (Tax Number)፣ ኣድራሻ፣ ከምኡ’ውን ናይ ፋይናንስ ዓመት መጀመርታ (Financial Year Start) ክተተዓራሪ ትኽእል።

1.	ሞጁላት ምምሕዳር (Managing Modules / Apps)

ኣብ Akaunting ንተጠቀምቲ ተወሳኺ ኣገልግሎት ዝህቡ ሞጁላት ኣብቲ ስርዓት "Apps" ተባሂሎም ይጽውዑ።
• ሓድሽ ሞጁል ንምጽዓን (Install Apps):
1. ኣብ ጸጋማይ ሜኑ Apps ዝብል ጠውቕ።
2. ካብቲ App Store ዝደለኻዮ ሞጁል (ንኣብነት፡ 

Inventory, Payroll, Double-Entry) ምረጽ።
3. Install ዝብል ብምጥዋቕ ኣብቲ ካምፓኒ ክስራሕ ግበሮ (ን On-Premise ተጠቀምቲ ቅድሚ ምጽዓን ኣብ Settings ናይ Akaunting ኣካውንትኩም API Key ከተእትዉ ኣለኩም)።
• ሞጁል ምኽፋት፣ ምዕጻው ወይ ምድምሳስ (Enable, Disable, Uninstall):
• ኣብ Apps ገጽ ናብ Installed ወይ My Apps ዝብል ክፍሊ ብምኻድ፣ ዝተጻዕኑ ሞጁላት ንግዚኡ ንምዕጻው (Disable)፣ ንምኽፋት (Enable) ወይ ንምውጻእ (Uninstall) ይከኣል።
• መዘኻኸሪ፦ ሞጁላት ንነፍሲ ወከፍ ካምፓኒ በበይኑ ስለዝስርሑ፣ ኣብ ሓደ ካምፓኒ ዝተኸፍተ ሞጁል ኣብቲ ካልእ ካምፓኒ ክሰርሕ እንተደሊኻ ናብቲ ካምፓኒ ቀይርካ ክትከፍቶ (Enable ክትገብሮ) ኣለካ።
• ንዴቨሎፐራት (ብ CLI / Terminal): ናይ ባዕልኻ ሞጁል እንተሰሪሕካ ወይ ብሰርቨር (Self-hosted) ትጥቀም እንተኾይንካ፣ በዚ ዝስዕብ ኮማንድ ክትመሓድሮ ትኽእል፦
• ሞጁል ንምጽዓን፦ php artisan module:install [module-alias] [company-id]
• ሞጁል ንምኽፋት/ንምዕጻው፦ php artisan 

module:enable [module-alias] [company-id] ወይ module:disable
ተወሳኺ ሓበሬታ ንምርካብ ኣብ ወግዓዊ Akaunting Help Center Documentation ዝርዝር መምርሒታት ክትረክብ ትኽእል ኢኻ።
ዝያዳ ብዝርዝር ክሕግዘካ ምእንቲ፡ ነዞም ዝስዕቡ ንገረኒ፦
• እትጥቀመሉ ዘለኻ ዓይነት (Akaunting Cloud ወይ ኣብ ናይ ባዕልኻ ሰርቨር ዝተጻዕነ On-Premise)
• ክትገብሮ ዝደለኻ ፍሉይ ተግባር (ሓድሽ ሞጁል ምስራሕ፣ API Key ምትእስሳር፣ ወይ ናይ ተጠቀምቲ ፍቓድ/Roles ምምሕዳር)
YouTube·Elestio
4m
Akaunting: Free Open Source Accounting Platform
YouTube·Akaunting
1m
Akaunting Demo Video
Akaunting
Akaunting: Free Accounting Software for Small 

Businesses
Free, open-source, and online accounting software for small businesses and freelancers. Send invoices and track expenses on the cloud.
YouTube·Brennan Valeski
27:00
How To Use Akaunting for Beginners (Tutorial) - Free Accounting Software & ...
Akaunting
Modules - Help Center - Akaunting
January 21, 2023 — Akaunting Modules: Built using akaunting/laravel-module package; structured like a Laravel package with routes, views, controllers, and models; named "App" in t...
Akaunting
Adding a New Company - Help Center - Akaunting
Dec 16, 2024 — Adding a new company from the Company Dashboard. From the Akaunting UI, 

Click on the Company name on the Navigation menu. Select Manage Companies. Click New Com...
Akaunting
Managing Companies - Help Center
December 16, 2024 — on the Navigation Menu. * Select Manage Companies. * On the Companies page, you can Enable or Disable a company by tickşng the checkbox(es) for menu options. * ...
Akaunting
Documentation - Help Center - Akaunting
Akaunting Help Center Documentation: Setup & UI covers Getting Started (20 topics: Cloud, migration, plans, company), User Interface (5 topics: dashboards, navi...
Akaunting
Setting-Up Your Company - Help Center - Akaunting
Apr 16, 2024 — Setting up your company. The set-up wizard guides your company's setup on 

Akaunting. Company set up wiz. Enter your API key. · The set-up wizard guides your com...
Akaunting
Getting Started - Help Center - Akaunting
Oct 15, 2024 — Getting Started. Estimated reading: 1 minute. You can send invoices and manage your day-to-day bookkeeping and business finances on Akaunting with Double-Entry,
Akaunting
Managing Companies in CRM - Help Center
April 24, 2023 — Ticking the checkbox allows you to take bulk actions such as Enable, Disable, or Delete a company. * On the Company Detail Page, You can: Add Notes and Schedule...
YouTube·SimplyStep
2:07
How To Set Up Akaunting Self Hosted (Full Guide)


ናይ ባዕለይ ክሰርሕ ስለዝደለኩ ንድፊ እየ ክጥቀም ደልየ እና ኩሎም ኣርእየኒ። ኣነ ከም service provider ኮይነ ግን ድማ ንባዕሉ ኣዉሪዱ ክጥቀም ዝደሊን ምሳይ ኮይኑ ትራንስ ኣክሽን ክሰርሕ ንዝደልን nx react nestjs prisma ዝሰራሕኩዎ ሲስተም ልክዕ ከም akaunting ክኮነለይ ደልየ እና ሓግዘኒ

ልክዕ ከም Akaunting ዝሰርሕ፣ ንስኻ ከም Service Provider (SaaS) ተገልገልቲ እተተኣናግደሉ፣ ከምኡ’ውን ዓማዊል ኣብ ናይ ባዕሎም ሰርቨር ኣውሪዶም ክጥቀሙሉ (Self-hosted / On-Premise) ዘኽእል ስርዓት (Architecture) ብ Nx, React, NestJS, Prisma ምስራሕ ብጣዕሚ ጽቡቕ ምርጫ እዩ።
እዚ ከምዚ ዓይነት ሲስተም ንምስራሕ እቲ ዝበለጸ ንድፊ Hybrid Multi-Tenant Modular Architecture ይበሃል።

1.	ናይቲ ሲስተም ንድፊ (System Architecture Overview)

Show Code
Download diagram SVG

1.	ካምፓኒታት ከመይ ይመሓደሩ? (Multi-Tenancy Design)

ልክዕ ከም Akaunting ሓደ ተጠቃሚ ብዙሓት ካምፓኒታት ክፈጥርን ክቀያይርን ምእንቲ ክኽእል Row-Level Multi-Tenancy ምጥቃም ይምረጽ።

ዳታቤዝ ንድፊ (Prisma Schema ኣብነት)፦

ነፍሲ ወከፍ ዳታ (Invoice, Product, Customer) ምስ companyId ክተኣሳሰር ኣለዎ።
prisma
model User {
id String @id @default(uuid())
email String @unique
password String

companies CompanyUser[]
}

model Company {
id String @id @default(uuid())
name String
currency String @default("ETB")
users CompanyUser[]
modules CompanyModule[]
invoices Invoice[]
}

// ተጠቃሚ ኣብ ዝተፈላለዩ ካምፓኒታት ዝተፈላለየ ስልጣን (Role) ክህልዎ የኽእል
model CompanyUser {
userId String
companyId String
role String // OWNER, ACCOUNTANT, STAFF
user User @relation(fields: [userId], references: [id])

company Company @relation(fields: [companyId], references: [id])
@@id([userId, companyId])
}
Use code with caution.

ኣብ NestJS ዝስራሕ መስርሕ (Tenant Interceptor)፦

• ካብ Frontend (React) ዝኾነ ሕቶ (API Request) ክመጽእ ከሎ፣ ኣብ Header x-company-id ይልእኽ።
• ኣብ NestJS ሓደ Middleware / Guard ነቲ x-company-id ተቐቢሉ፣ እቲ ተጠቃሚ ኣብቲ ካምፓኒ ፍቓድ ከምዘለዎ የረጋግጽ እሞ፣ ኩሉ ናይ Prisma ሕቶታት (findMany, create) በቲ companyId ጥራይ ከምዝጽረ ይገብሮ።

1.	ሞጁላት ከመይ ይመሓደሩ? (Modular Architecture & App Store)

ልክዕ ከም Akaunting ሞጁላት (Apps) ንነፍሲ ወከፍ ካምፓኒ በበይኑ ክኽፈቱን ክዕጸዉን ኣለዎም።

ዳታቤዝ ንድፊ ንሞጁላት፦

prisma
model Module {
id String @id @default(uuid())
alias String @unique // ንኣብነት: "inventory", "payroll"
name String
version String
isFree Boolean @default(true)
companies CompanyModule[]
}

model CompanyModule {
companyId String
moduleId String
isEnabled Boolean @default(true)

installedAt DateTime @default(now())
company Company @relation(fields: [companyId], references: [id])
module Module @relation(fields: [moduleId], references: [id])
@@id([companyId, moduleId])
}
Use code with caution.

ኣብ Nx Monorepo ዝህልዎ ኣቃውማ፦

1.	Backend (NestJS): ነፍሲ ወከፍ ሞጁል ኣብ packages/modules/inventory ተባሂሉ ይስራሕ። ሓደ ModuleGuard ኣብ ነፍሲ ወከፍ API Endpoint ተተኺሉ፣ እቲ ካምፓኒ ነቲ ሞጁል ከፊትዎ (isEnabled: true) እንተዘይኮይኑ 403 Forbidden ይመልስ።
2.	Frontend (React): ካብ Backend ናይቲ ካምፓኒ ዝተኸፍቱ ሞጁላት ዝርዝር (['core', 'inventory']) ይመጽእ። React ነዚ ዝርዝር ተጠቒሙ፡

• ኣብ Sidebar Menu ነቶም ዝተኸፍቱ ሞጁላት ጥራይ የርኢ።
• ብ React.lazy() ጌሩ ናይቲ ዝተኸፍተ ሞጁል ገጻት (Routes) ጥራይ ይጽዕን።

1.	SaaS (ምሳኻ ዝሰርሕ) vs Self-Hosted (ዓሚል ኣውሪዱ ዝጥቀመሉ)

ንስኻ ዝደለኻዮ ክልተ ዓይነት ኣጠቓቕማ ብሓደ ኮድ (Single Codebase) ንምምሕዳር፦

ባህሪ (Feature) SaaS Mode (ንስኻ እተመሓድሮ) Self-Hosted Mode (ዓሚል ዘውርዶ)
Deployment ኣብ ናትካ Cloud Server ይጽዓን ብ Docker Compose ተጠቕሊሉ ዓሚል ኣብ ናቱ ሰርቨር የውርዶ
Company Limit ካምፓኒ ዝፍጠር ብናትካ ክፍሊት (Subscription) መሰረት እዩ ኣብ .env ፋይል 

APP_MODE=SELF_HOSTED ተባሂሉ ይውሰን
App Store / Modules ዓሚል ብኦንላይን ከፊሉ ብቀጥታ የኽፍቶ ዓሚል ካብ ናትካ ማእከላይ ሰርቨር API License Key ኣእትዩ ሞጁላት የውርድ
Transactions / Sync ኩሉ ትራንስኣክሽን ኣብ ናትካ ዳታቤዝ ይዕቀብ ዓሚል ኣብ ናቱ ዳታቤዝ ይሰርሕ፤ ምሳኻ ክተኣሳሰር እንተደልዩ ብ Webhook / REST API ይራኸብ


1.	ከመይ ጌርካ ትጅምሮ? (Implementation Roadmap)

1.	ደረጃ 1 (Core & Auth): ኣብ Nx api (NestJS) ከምኡ’ውን web (React) ፍጠር። User, Company, እና CompanyUser ኣብ Prisma ሰሪሕካ Login ምስ Company Switcher ስራሕ።
2.	ደረጃ 2 (Module Engine): Module እና CompanyModule ሰሪሕካ፣ ኣብ Frontend ሞጁል ምኽፋትን ምዕጻውን (Enable/Disable) ዘኽእል ገጽ 

(App Store UI) ስራሕ።
3.	ደረጃ 3 (Sample Module): ሓደ ንኡስ ሞጁል (ንኣብነት Inventory) ኣብ packages/modules/inventory ሰሪሕካ ምስቲ ስርዓት ኣተኣሳስሮ።
4.	ደረጃ 4 (Docker & Licensing): ንዓማዊል ኣውሪዶም ክጥቀሙሉ ዝኽእሉ ናይ docker-compose.yml ፋይል ኣዳሉ፣ ከምኡ’ውን ሞጁላት ዝፈቅድ License API ስራሕ።
ካብዞም ዝስዕቡ ኣየናይ ክፍሊ ብዝርዝር ኮድ (Code Example) ከርእየካ ትደሊ?
Prisma Schema ምስ ሙሉእ ዝምድናታቱ (Relations)NestJS Multi-Tenant & Module Guard ኣሰራርሓReact Dynamic Sidebar & Route Loader (ሞጁላት ብዳይናሚክ ዝጽዕን)Docker & API Licensing (ዓማዊል ኣውሪዶም ዝጥቀሙሉ መንገዲ)

ናብ ኢንግሊሽ ቀይረለይ

Building a system like Akaunting—where you operate as a Service Provider (SaaS) while also 

allowing clients to download and Self-Host (On-Premise)—using Nx, React, NestJS, and Prisma is an excellent architectural choice.
The ideal blueprint for this is a Hybrid Multi-Tenant Modular Architecture.

1.	System Architecture Overview

Show Code
Download diagram SVG

1.	Managing Companies (Multi-Tenancy Design)

Just like Akaunting, a single user should be able to create and switch between multiple companies seamlessly. A Row-Level Multi-Tenancy approach works best here.

Database Design (Prisma Schema Example):

Every transactional record (Invoice, Product, Customer) must be tied to a companyId.
prisma
model User {
id String @id @default(uuid())
email String @unique
password String
companies CompanyUser[]
}

model Company {
id String @id @default(uuid())
name String
currency String @default("ETB")
users CompanyUser[]
modules CompanyModule[]
invoices Invoice[]
}


// Allows a user to hold different roles across different companies
model CompanyUser {
userId String
companyId String
role String // OWNER, ACCOUNTANT, STAFF
user User @relation(fields: [userId], references: [id])
company Company @relation(fields: [companyId], references: [id])
@@id([userId, companyId])
}
Use code with caution.

Backend Implementation (NestJS Tenant Interceptor):

• Whenever the Frontend (React) makes an API request, it passes an x-company-id header.

• A NestJS Middleware / Guard extracts the x-company-id, verifies that the user belongs to that company, and scopes all Prisma queries (findMany, create, etc.) strictly to that companyId.

1.	Managing Modules (Modular Architecture & App Store)

Similar to Akaunting, modules (Apps) need to be enabled or disabled independently per company.

Database Design for Modules:

prisma
model Module {
id String @id @default(uuid())
alias String @unique // e.g., "inventory", "payroll"
name String

version String
isFree Boolean @default(true)
companies CompanyModule[]
}

model CompanyModule {
companyId String
moduleId String
isEnabled Boolean @default(true)
installedAt DateTime @default(now())
company Company @relation(fields: [companyId], references: [id])
module Module @relation(fields: [moduleId], references: [id])
@@id([companyId, moduleId])
}
Use code with caution.

Nx Monorepo Structure:

1.	Backend (NestJS): Build each module as an isolated Nx library under packages/modules/inventory. Attach a custom ModuleGuard to the module's API endpoints that checks if isEnabled: true for the active company; otherwise, return 403 Forbidden.
2.	Frontend (React): Fetch the active company's enabled module list (['core', 'inventory']) upon login or company switch. React uses this list to:
• Dynamically render only the enabled items in the Sidebar Menu.
• Lazy-load the module's routes and UI components using React.lazy().

1.	SaaS (Cloud) vs. Self-Hosted (On-Premise)

To support both deployment models from a 

single codebase, control behavior via environment configuration and licensing:

Feature SaaS Mode (Hosted by You) Self-Hosted Mode (Downloaded by Client)
Deployment Hosted on your central Cloud Server Packaged via Docker Compose for clients to run locally
Company Limits Controlled by your subscription billing tiers Controlled via .env flag (APP_MODE=SELF_HOSTED)
App Store / Modules Users pay online and unlock modules instantly Clients enter an API License Key to fetch/unlock modules from your central server
Transactions / Sync All transactions live in your central database Transactions live in the client's local DB; syncs with your platform via Webhooks / REST API


1.	Implementation Roadmap

1.	Phase 1 (Core & Auth): Generate api (NestJS) and web (React) in Nx. Implement User, Company, and CompanyUser in Prisma along with authentication and the Company Switcher UI.
2.	Phase 2 (Module Engine): Set up Module and CompanyModule tables, and build the App Store UI to toggle modules on/off per company.
3.	Phase 3 (Sample Module): Build one standalone module (e.g., Inventory) inside packages/modules/inventory and wire it up to the dynamic loader and guards.
4.	Phase 4 (Docker & Licensing): Create a production docker-compose.yml for self-

hosted distribution and build a central Licensing API to validate module access keys.
Which part would you like to see detailed code examples for next?
Prisma Schema with full multi-tenant relationshipsNestJS Multi-Tenant & Module Guard implementationReact Dynamic Sidebar & Route LoaderDocker & API Licensing setup for self-hosted clients

continue all

Here is the complete technical implementation covering all four pillars of your Hybrid Multi-Tenant Modular System in Nx, React, NestJS, and Prisma.

1.	Complete Prisma Schema (packages/database/prisma/schema.prisma)


This schema supports multiple companies per user, per-company module activation, and licensing for self-hosted instances.
prisma
generator client {
provider = "prisma-client-js"
}

datasource db {
provider = "postgresql"
url = env("DATABASE_URL")
}

enum Role {
OWNER
ADMIN
ACCOUNTANT
STAFF
}


model User {
id String @id @default(uuid())
email String @unique
password String
fullName String
companies CompanyUser[]
createdAt DateTime @default(now())
}

model Company {
id String @id @default(uuid())
name String
currency String @default("ETB")
taxNumber String?
licenseKey String? // Used in Self-Hosted mode to verify paid modules
users CompanyUser[]
modules CompanyModule[]
invoices Invoice[]

products Product[]
createdAt DateTime @default(now())
}

model CompanyUser {
userId String
companyId String
role Role @default(STAFF)
user User @relation(fields: [userId], references: [id], onDelete: Cascade)
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)

@@id([userId, companyId])
}

model Module {
id String @id @default(uuid())
alias String @unique // e.g., "inventory", "payroll", "pos"

name String
description String?
isFree Boolean @default(true)
companies CompanyModule[]
}

model CompanyModule {
companyId String
moduleId String
isEnabled Boolean @default(true)
installedAt DateTime @default(now())
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
module Module @relation(fields: [moduleId], references: [id], onDelete: Cascade)

@@id([companyId, moduleId])
}

// Example Core Model (Tenant Scoped)

model Invoice {
id String @id @default(uuid())
companyId String
number String
amount Decimal
status String @default("DRAFT")
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
createdAt DateTime @default(now())

@@index([companyId])
}

// Example Module Model: Inventory (Tenant Scoped)
model Product {
id String @id @default(uuid())
companyId String
name String
sku String

stock Int @default(0)
price Decimal
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)

@@index([companyId])
}
Use code with caution.

1.	NestJS Multi-Tenant & Module Guards (packages/core/src/guards/)

These guards intercept every API request, verify the user belongs to the active x-company-id, and block access if the requested module is disabled for that company.

A. Tenant Guard & Decorator (tenant.guard.ts)

typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@my-org/database';

@Injectable()
export class TenantGuard implements CanActivate {
constructor(private prisma: PrismaService) {}

async canActivate(context: ExecutionContext): Promise<boolean> {
const request = context.switchToHttp().getRequest();
const user = request.user; // Populated by JwtAuthGuard
const companyId = request.headers['x-company-id'];


if (!companyId) {
throw new BadRequestException('x-company-id header is required');
}

const membership = await this.prisma.companyUser.findUnique({
where: { userId_companyId: { userId: user.id, companyId } },
});

if (!membership) {
throw new ForbiddenException('You do not have access to this company');
}

// Attach tenant context to request for controllers/services
request.tenant = { companyId, role: 

membership.role };
return true;
}
}
Use code with caution.

B. Module Guard (module.guard.ts)

typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '@my-org/database';

export const REQUIRED_MODULE_KEY = 'required_module';
export const RequireModule = (alias: string) => SetMetadata(REQUIRED_MODULE_KEY, alias);


@Injectable()
export class ModuleGuard implements CanActivate {
constructor(private reflector: Reflector, private prisma: PrismaService) {}

async canActivate(context: ExecutionContext): Promise<boolean> {
const moduleAlias = this.reflector.getAllAndOverride<string>(REQUIRED_MODULE_KEY, [
context.getHandler(),
context.getClass(),
 ]);

if (!moduleAlias) return true; // Core route, no module restriction

const request = 

context.switchToHttp().getRequest();
const companyId = request.tenant?.companyId;

const activeModule = await this.prisma.companyModule.findFirst({
where: {
companyId,
isEnabled: true,
module: { alias: moduleAlias },
},
});

if (!activeModule) {
throw new ForbiddenException(Module "${moduleAlias}" is not enabled for this company.`);
}

return true;
}
}

Use code with caution.

Usage in a Module Controller (packages/modules/inventory/src/inventory.controller.ts)

typescript
@Controller('inventory/products')
@UseGuards(JwtAuthGuard, TenantGuard, ModuleGuard)
@RequireModule('inventory')
export class InventoryController {
constructor(private readonly inventoryService: InventoryService) {}

@Get()
findAll(@Req() req) {
// Strictly scoped to req.tenant.companyId
return this.inventoryService.findAllByCompany(req.tenant.companyId);

}
}
Use code with caution.

1.	React Dynamic Sidebar & Route Loader (apps/web/src/)

The frontend dynamically loads only the UI and routes for modules enabled on the currently selected company.

Module Registry (module-registry.tsx)

tsx
import React, { lazy } from 'react';

export interface AppModuleConfig {
alias: string;
label: string;

path: string;
component: React.LazyExoticComponent<React.ComponentType<any>>;
}

export const MODULE_REGISTRY: AppModuleConfig[] = [
{
alias: 'inventory',
label: 'Inventory',
path: '/inventory/',
component: lazy(() => import('@my-org/modules/inventory-ui')),
},
{
alias: 'payroll',
label: 'Payroll',
path: '/payroll/',
component: lazy(() => import('@my-org/

modules/payroll-ui')),
},
];
Use code with caution.

Dynamic Layout & Router (AppLayout.tsx)

tsx
import React, { Suspense } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { MODULE_REGISTRY } from './module-registry';

export function AppLayout({ activeCompany, enabledModules }: { activeCompany: any; enabledModules: string[] }) {
// Filter modules based on active company's enabled list from API
const availableModules = 

MODULE_REGISTRY.filter((mod) => enabledModules.includes(mod.alias));

return (
<div className="flex h-screen">
{/* Sidebar */}
<aside className="w-64 bg-slate-900 text-white p-4">
<div className="font-bold text-lg mb-6">{activeCompany.name}</div>
<nav className="space-y-2">
<Link to="/dashboard" className="block p-2 rounded hover:bg-slate-800">Dashboard</Link>
<Link to="/invoices" className="block p-2 rounded hover:bg-slate-800">Invoices</Link>

{/* Dynamically Rendered Module Links /}
{availableModules.map((mod) => (
<Link key={mod.alias} to={mod.path.replace('/', '')} className="block p-2 rounded hover:bg-

slate-800">
{mod.label}
</Link>
))}

<Link to="/apps" className="block p-2 mt-6 text-emerald-400 border border-emerald-500 rounded">
+ App Store
</Link>
</nav>
</aside>

{/* Main Content Area */}
<main className="flex-1 p-6 overflow-y-auto">
<Suspense fallback={<div>Loading module...</div>}>
<Routes>
<Route path="/dashboard" element={<DashboardPage />} />

<Route path="/invoices" element={<InvoicesPage />} />
<Route path="/apps" element={<AppStorePage />} />

{/* Dynamically Mounted Module Routes */}
{availableModules.map((mod) => {
const Component = mod.component;
return <Route key={mod.alias} path={mod.path} element={<Component />} />;
})}
</Routes>
</Suspense>
</main>
</div>
);
}
Use code with caution.

1.	Docker & Licensing for Self-Hosted Clients


A. Licensing & Transaction Sync (packages/core/src/licensing/license.service.ts)

When APP_MODE=SELF_HOSTED, the client's local NestJS server validates their license key against your central SaaS server and optionally syncs transactions (e.g., B2B orders or payment gateway webhooks).
typescript
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class LicenseService {
constructor(private http: HttpService) {}


async verifyAndSyncModules(companyId: string, licenseKey: string) {
if (process.env.APP_MODE === 'SAAS') {
return; // Handled directly via local SaaS billing tables
}

// Self-hosted instance calls your central SaaS server
const { data } = await firstValueFrom(
this.http.post('https://your-central-saas.com', {
licenseKey,
})
);

// data.unlockedModules = ['inventory', 'payroll']
// Update local CompanyModule table to enable purchased modules
return data.unlockedModules;

}
}
Use code with caution.

B. Self-Hosted Distribution (docker-compose.yml)

Package your built Nx api and web apps into Docker images so clients can deploy the entire stack with a single command (docker compose up -d).
yaml
version: '3.8'

services:
db:
image: postgres:16-alpine
restart: always
environment:
POSTGRES_USER: appuser

POSTGRES_PASSWORD: strongpassword
POSTGRES_DB: accounting_db
volumes:
- pgdata:/var/lib/postgresql/data

api:
image: yourdockerhub/accounting-api:latest
restart: always
depends_on:
- db
environment:
APP_MODE: SELF_HOSTED
DATABASE_URL: postgresql://appuser:strongpassword@db:5432/accounting_db
JWT_SECRET: change-this-secret
CENTRAL_SAAS_URL: https://your-central-saas.com
ports:
- "3000:3000"


web:
image: yourdockerhub/accounting-web:latest
restart: always
depends_on:
- api
environment:
VITE_API_URL: http://localhost:3000
ports:
- "80:80"

volumes:
pgdata:
Use code with caution.
If you'd like to refine any specific workflow, let me know which area to focus on:
Transaction sync webhooks between self-hosted instances and your central SaaSSubscription & billing integration (e.g., Chapa, Telebirr, or Stripe) for unlocking SaaS 

plans and modulesNx monorepo folder structure and build commands for packaging Docker images

continue all

Here is the complete implementation covering Transaction Sync Webhooks, Local & Global Payment Integration (Chapa / Stripe), and the Nx Monorepo Structure & Docker Build Pipeline.

1.	Transaction Sync Webhooks (Self-Hosted (\leftrightarrow ) Central SaaS)

When a self-hosted client wants to transact with your central platform (e.g., B2B invoicing, centralized payment processing, or marketplace orders), use HMAC-SHA256 signed webhooks so both sides can trust the payload.


A. Outgoing Webhook Dispatcher (Self-Hosted → Central SaaS)

typescript
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as crypto from 'crypto';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class SyncService {
constructor(private http: HttpService) {}

async pushTransactionToCentral(licenseKey: string, event: string, payload: any) {
const body = JSON.stringify({ event, timestamp: Date.now(), payload });

// Sign payload using the client's licenseKey as 

the shared secret
const signature = crypto
.createHmac('sha256', licenseKey)
.update(body)
.digest('hex');

await firstValueFrom(
this.http.post(``${process.env.CENTRAL_SAAS_URL}/v1/sync/receive`, body, {
headers: {
'Content-Type': 'application/json',
'x-license-key': licenseKey,
'x-webhook-signature': signature,
},
})
);
}
}
Use code with caution.


B. Central SaaS Webhook Receiver (central-sync.controller.ts)

typescript
import { Controller, Post, Headers, Body, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '@my-org/database';

@Controller('v1/sync')
export class CentralSyncController {
constructor(private prisma: PrismaService) {}

@Post('receive')
async receiveTransaction(
@Headers('x-license-key') licenseKey: string,
@Headers('x-webhook-signature') signature: 

string,
@Body() rawBody: any,
) {
const clientLicense = await this.prisma.license.findUnique({ where: { key: licenseKey } });
if (!clientLicense) throw new UnauthorizedException('Invalid license key');

const expectedSig = crypto
.createHmac('sha256', licenseKey)
.update(JSON.stringify(rawBody))
.digest('hex');

if (signature !== expectedSig) {
throw new UnauthorizedException('Invalid webhook signature');
}

// Process synced transaction (e.g., record B2B 

invoice or settlement)
return { status: 'synced', event: rawBody.event };
}
}
Use code with caution.

1.	Subscription & Module Billing (Chapa + Stripe)

To monetize both SaaS subscriptions and Self-Hosted module licenses (supporting ETB via Chapa as well as international currencies via Stripe), use a unified Payment Strategy Pattern.

Payment Service (packages/core/src/billing/billing.service.ts)

typescript
import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';

import { firstValueFrom } from 'rxjs';
import { PrismaService } from '@my-org/database';

@Injectable()
export class BillingService {
constructor(private http: HttpService, private prisma: PrismaService) {}

async initiateModulePurchase(companyId: string, moduleAlias: string, currency: 'ETB' | 'USD') {
const txRef = MOD-${companyId}-${moduleAlias}-${Date.now()}`;

if (currency === 'ETB') {
// Chapa Payment Initialization
const { data } = await firstValueFrom(
this.http.post(
'https://chapa.co',

{
amount: '1500',
currency: 'ETB',
tx_ref: txRef,
callback_url: ``${process.env.API_URL}/v1/billing/webhook/chapa, return_url:
 
{process.env.CHAPA_SECRET_KEY}` } }
)
);
return { checkoutUrl: data.data.checkout_url };
}

// Fallback to Stripe Checkout for USD / International

// ... stripe.checkout.sessions.create(...)
}

async handlePaymentSuccess(companyId: string, moduleAlias: string) {
const module = await this.prisma.module.findUnique({ where: { alias: moduleAlias } });

// 1. Unlock module in SaaS database
await this.prisma.companyModule.upsert({
where: { companyId_moduleId: { companyId, moduleId: module.id } },
update: { isEnabled: true },
create: { companyId, moduleId: module.id, isEnabled: true },
});

// 2. If company has a Self-Hosted License Key, append module to their license

await this.prisma.license.updateMany({
where: { companyId },
data: { allowedModules: { push: moduleAlias } },
});
}
}
Use code with caution.

1.	Nx Monorepo Folder Structure & Docker Build Pipeline


Recommended Nx Workspace Layout

Show Code
Download diagram SVG

Multi-Stage Production Dockerfile (docker/Dockerfile.api)


dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate --schema=packages/database/prisma/schema.prisma
RUN npx nx build api --prod

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist/apps/api ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/database/prisma ./prisma

EXPOSE 3000
Run pending database migrations automatically on self-hosted startup
CMD ["sh", "-c", "npx prisma migrate deploy && node main.js"]
Use code with caution.

Build & Publish Commands for Self-Hosted Releases

Whenever you release a new version or a new module, run:
bash
1. Build both apps with Nx
npx nx run-many --target=build --

projects=api,web --prod

2. Build and push Docker images for self-hosted clients
docker build -f docker/Dockerfile.api -t yourdockerhub/accounting-api:v1.0.0 .
docker build -f docker/Dockerfile.web -t yourdockerhub/accounting-web:v1.0.0 .
docker push yourdockerhub/accounting-api:v1.0.0
docker push yourdockerhub/accounting-web:v1.0.0
Use code with caution.
Would you like to dive deeper into any of the remaining implementation details?
Prisma Client Extension to automatically inject companyId into every query without repeating where: { companyId }CLI / Artisan-style scripts 

for scaffolding new Nx modules (nx g @nx/nest:lib + auto-registering in Module table)Offline grace-period caching so self-hosted clients keep working if their internet connection drops

continue all

Here is the final part of the blueprint covering Automatic Tenant Isolation with Prisma Client Extensions, CLI Module Scaffolding Scripts, and Offline Grace-Period Licensing for self-hosted deployments.

1.	Automatic companyId Injection (packages/database/src/tenant-prisma.service.ts)

To prevent developers from accidentally forgetting where: { companyId } and leaking data 

across companies, use a Prisma Client Extension combined with Node's AsyncLocalStorage.

A. Tenant Context (tenant-context.ts)

typescript
import { AsyncLocalStorage } from 'async_hooks';

export interface TenantStore {
companyId: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantStore>();
Use code with caution.

B. Extended Prisma Client (prisma.service.ts)

typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { tenantStorage } from './tenant-context';

// List all models that contain a companyId column
const TENANT_MODELS = ['Invoice', 'Product', 'Customer', 'Transaction'];

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
async onModuleInit() {
await this.$`connect();
}

// Returns a tenant-scoped Prisma instance automatically

get tenantClient() {
return this.$extends({ query: { $allModels: {
async `$allOperations({ model, operation, args, query }) {
const store = tenantStorage.getStore();

if (store?.companyId && TENANT_MODELS.includes(model)) {
if (['findMany', 'findFirst', 'updateMany', 'deleteMany', 'count'].includes(operation)) {
args.where = { ...args.where, companyId: store.companyId };
}
if (operation === 'create') {
args.data = { ...args.data, companyId: store.companyId };
}
}
return query(args);
},

},
},
});
}
}
Use code with caution.
In your TenantGuard, wrap next.handle() inside tenantStorage.run({ companyId }, () => ...) so every service call (this.prisma.tenantClient.invoice.findMany()) is automatically scoped.

1.	Artisan-Style Module Generator Script (tools/scripts/create-module.ts)

Similar to Akaunting's php artisan module:make, create a custom script to generate both the NestJS API library and React UI library in Nx and register the module in your database.

typescript
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const moduleAlias = process.argv[2]?.toLowerCase(); // e.g., "pos"
const moduleName = process.argv[3] || moduleAlias.toUpperCase();

async function scaffoldModule() {
if (!moduleAlias) {
console.error('Usage: npx ts-node tools/scripts/create-module.ts <alias> "<Display Name>"');
process.exit(1);
}

console.log(1. Generating Nx NestJS library: packages/modules/${moduleAlias}-api...); execSync(npx nx g @nx/nest:library ${moduleAlias}-api --

directory=packages/modules/${moduleAlias}-api --no-interactive`, { stdio: 'inherit' });

console.log(2. Generating Nx React library: packages/modules/${moduleAlias}-ui...); execSync(npx nx g @nx/react:library 
 
{moduleAlias}-ui --no-interactive`, { stdio: 'inherit' });

console.log(3. Registering "${moduleName}" in database Module registry...); await prisma.module.upsert({ where: { alias: moduleAlias }, update: { name: moduleName }, create: { alias: moduleAlias, name: moduleName, description: ``${moduleName} module,
isFree: false,
},
});


console.log(✅ Module "${moduleName}" created! Next: Register its lazy route in apps/web/src/module-registry.tsx.`);
}

scaffoldModule().finally(() => prisma.`$disconnect());
Use code with caution.

1.	Offline Grace-Period Licensing (packages/core/src/licensing/offline-license.service.ts)

For self-hosted clients operating in areas with intermittent internet connectivity, sign their active modules into a JWT License Token issued by your central server so their local instance can verify entitlements offline for up to 14 days.
typescript

import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import * as jwt from 'jsonwebtoken';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '@my-org/database';

@Injectable()
export class OfflineLicenseService {
private readonly logger = new Logger(OfflineLicenseService.name);
// Public key embedded in self-hosted builds; private key stays on your Central SaaS
private readonly PUBLIC_KEY = process.env.LICENSE_PUBLIC_KEY;

constructor(private http: HttpService, private prisma: PrismaService) {}

async syncOrValidateOffline(companyId: string, licenseKey: string) {
const company = await this.prisma.company.findUnique({ where: { id: companyId } });

try {
// 1. Try online sync with Central SaaS (returns a signed JWT valid for 14 days)
const { data } = await firstValueFrom(
this.http.post(${process.env.CENTRAL_SAAS_URL}/v1/licensing/refresh-token`, { licenseKey }, { timeout: 5000 })
);

// Save signed license token locally in DB
await this.prisma.company.update({
where: { id: companyId },
data: { cachedLicenseToken: data.signedToken },

});

return this.applyTokenEntitlements(companyId, data.signedToken);
} catch (error) {
// 2. Internet unreachable: fallback to cached signed token if within 14-day grace period
this.logger.warn('Central SaaS unreachable. Falling back to offline license cache...');
if (company?.cachedLicenseToken) {
return this.applyTokenEntitlements(companyId, company.cachedLicenseToken);
}
throw new Error('Unable to verify license online and no valid offline cache found.');
}
}

private async applyTokenEntitlements(companyId: string, 

token: string) {
// Verifies signature & 14-day expiration offline without internet
const decoded = jwt.verify(token, this.PUBLIC_KEY, { algorithms: ['RS256'] }) as {
modules: string[];
};

// Enable only modules signed inside the token
const allModules = await this.prisma.module.findMany();
for (const mod of allModules) {
const isAllowed = mod.isFree || decoded.modules.includes(mod.alias);
await this.prisma.companyModule.upsert({
where: { companyId_moduleId: { companyId, moduleId: mod.id } },
update: { isEnabled: isAllowed },
create: { companyId, moduleId: mod.id, isEnabled: isAllowed },

});
}

return decoded.modules;
}
}
Use code with caution.
You now have the full end-to-end architecture and code blocks. Would you like help with:
Accounting double-entry ledger schema (Chart of Accounts, Journal Entries, Debit/Credit balance validation in Prisma)Role-Based Access Control (RBAC) permissions per module (e.g., Accountant can view Payroll, Staff cannot)Generating a starter repository setup script to initialize this exact Nx workspace

continue all

Here is the complete implementation covering 

the Double-Entry Accounting Engine, Module-Level RBAC Permissions, and a One-Command Workspace Setup Script to initialize your Nx repository.

1.	Double-Entry Accounting Ledger (packages/database/prisma/schema.prisma)

Just like Akaunting's Double-Entry module, every financial transaction must record balanced Debits and Credits across a Chart of Accounts.

Prisma Models for Double-Entry Bookkeeping

prisma
enum AccountType {
ASSET // Cash, Bank, Accounts Receivable, Inventory
LIABILITY // Accounts Payable, VAT Payable, 

Loans
EQUITY // Owner's Capital, Retained Earnings
REVENUE // Sales Income, Service Revenue
EXPENSE // Rent, Salaries, Utilities
}

model Account {
id String @id @default(uuid())
companyId String
code String // e.g., "1000" (Cash), "4000" (Sales)
name String
type AccountType
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
journalLines JournalLine[]

@@unique([companyId, code])
@@index([companyId])
}

model JournalEntry {
id String @id @default(uuid())
companyId String
date DateTime @default(now())
reference String? // e.g., "INV-001"
description String
company Company @relation(fields: [companyId], references: [id], onDelete: Cascade)
lines JournalLine[]
createdAt DateTime @default(now())

@@index([companyId])
}

model JournalLine {
id String @id @default(uuid())
journalEntryId String
accountId String
debit Decimal @default(0) @db.Decimal(15, 2)
credit Decimal @default(0) @db.Decimal(15, 2)

journalEntry JournalEntry @relation(fields: [journalEntryId], references: [id], onDelete: Cascade)
account Account @relation(fields: [accountId], references: [id])
}
Use code with caution.

Atomic Journal Posting Service (ledger.service.ts)

typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@my-org/database';
import { Prisma } from '@prisma/client';

@Injectable()
export class LedgerService {

constructor(private prisma: PrismaService) {}

async postJournalEntry(
companyId: string,
description: string,
lines: { accountId: string; debit: number; credit: number }[],
reference?: string,
) {
const totalDebit = lines.reduce((sum, l) => sum + Number(l.debit), 0);
const totalCredit = lines.reduce((sum, l) => sum + Number(l.credit), 0);

// Enforce fundamental accounting equation: Debits MUST equal Credits
if (Math.abs(totalDebit - totalCredit) > 0.001 || totalDebit === 0) {
throw new BadRequestException(Unbalanced entry: Debit (${totalDebit}) != Credit ($

{totalCredit}));
}

return this.prisma.`$transaction(async (tx) => {
return tx.journalEntry.create({
data: {
companyId,
description,
reference,
lines: {
create: lines.map((line) => ({
accountId: line.accountId,
debit: new Prisma.Decimal(line.debit),
credit: new Prisma.Decimal(line.credit),
})),
},
},
include: { lines: true },
});
});

}
}
Use code with caution.

1.	Module-Level Role-Based Access Control (RBAC)

Beyond checking if a module is enabled for a company, you need granular permissions per user role (e.g., ACCOUNTANT can view payroll, while STAFF cannot).

Permission Matrix & Guard (packages/core/src/guards/permissions.guard.ts)

typescript
import { Injectable, CanActivate, ExecutionContext, ForbiddenException, SetMetadata } from '@nestjs/common';

import { Reflector } from '@nestjs/core';

export const PERMISSION_KEY = 'required_permission';
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_KEY, permission);

// Granular permissions mapped by CompanyUser Role
const ROLE_PERMISSIONS: Record<string, string[]> = {
OWNER: ['*'], // Full access to all enabled modules
ADMIN: ['invoices:', 'inventory:', 'payroll:*', 'reports:read'],
ACCOUNTANT: ['invoices:', 'ledger:', 'payroll:read', 'reports:read'],
STAFF: ['invoices:create', 'invoices:read', 'inventory:read'],

};

@Injectable()
export class PermissionsGuard implements CanActivate {
constructor(private reflector: Reflector) {}

canActivate(context: ExecutionContext): boolean {
const required = this.reflector.getAllAndOverride<string>(PERMISSION_KEY, [
context.getHandler(),
context.getClass(),
 ]);

if (!required) return true;

const request = context.switchToHttp().getRequest();

const userRole: string = request.tenant?.role;
const userPerms = ROLE_PERMISSIONS[userRole] || [];

const [moduleScope] = required.split(':');
const hasAccess =
userPerms.includes('') ||
userPerms.includes(${moduleScope}:`) ||
userPerms.includes(required);

if (!hasAccess) {
throw new ForbiddenException(Role "${userRole}" lacks permission "${required}".);
}

return true;
}
}
Use code with caution.
Usage on any controller endpoint: 

@RequirePermission('payroll:read')

1.	One-Command Starter Workspace Setup Script (setup-workspace.sh)

Save this script and run bash setup-workspace.sh to automatically scaffold the entire Nx monorepo, install Prisma, NestJS, React, and generate your core libraries.
bash
#!/bin/bash
set -e

APP_NAME="hybrid-accounting"

echo "🚀 1. Creating Nx Monorepo..."
npx create-nx-workspace@latest `$APP_NAME 
 --preset=apps 
 --pm=npm 

 --nxCloud=skip 
 --interactive=false

cd $`APP_NAME

echo "📦 2. Installing NestJS, React, Prisma, and Security dependencies..."
npm install @nestjs/common @nestjs/core @nestjs/platform-express @nestjs/axios @nestjs/jwt 
 @prisma/client rxjs reflect-metadata jsonwebtoken react-router-dom
npm install -D @nx/nest @nx/react prisma typescript @types/jsonwebtoken

echo "🏗️ 3. Generating API (NestJS) and Web (React) applications..."
npx nx g @nx/nest:application api --directory=apps/api --no-interactive
npx nx g @nx/react:application web --

directory=apps/web --bundler=vite --style=css --routing=true --no-interactive

echo "📚 4. Generating Shared Core, Database, and Sample Inventory Module..."
npx nx g @nx/nest:library core --directory=packages/core --no-interactive
npx nx g @nx/nest:library database --directory=packages/database --no-interactive
npx nx g @nx/nest:library inventory-api --directory=packages/modules/inventory-api --no-interactive
npx nx g @nx/react:library inventory-ui --directory=packages/modules/inventory-ui --no-interactive

echo "🗄️ 5. Initializing Prisma inside packages/database..."
mkdir -p packages/database/prisma
npx prisma init --datasource-provider postgresql 

--schema=packages/database/prisma/schema.prisma

echo "✅ Workspace '`$APP_NAME' is ready!"
echo "👉 Next steps:"
echo " 1. Paste the Prisma schema into packages/database/prisma/schema.prisma"
echo " 2. Run: npx prisma migrate dev --name init --schema=packages/database/prisma/schema.prisma"
echo " 3. Run: npx nx run-many --target=serve --projects=api,web"
Use code with caution.
Everything is ready for you to build and deploy your platform. If you need any final help, let me know if you want to generate:
Seed script (prisma/seed.ts) with a standard Ethiopian/International Chart of Accounts (Assets, Liabilities, VAT, Revenue, Expenses)React App Store & Company Switcher UI components with Tailwind CSS


continue all

Here is the final implementation covering the Database Seed Script (including a standard Chart of Accounts with VAT/Tax accounts) and the React App Store & Company Switcher UI components.

1.	Database Seed Script (packages/database/prisma/seed.ts)

This script populates your initial App Store modules and creates a reusable helper function (seedCompanyDefaults) that sets up a standard Chart of Accounts whenever a new company is created.
typescript
import { PrismaClient, AccountType } from 

'@prisma/client';

const prisma = new PrismaClient();

export const DEFAULT_CHART_OF_ACCOUNTS: { code: string; name: string; type: AccountType }[] = [
// Assets (1000 - 1999)
{ code: '1000', name: 'Cash on Hand', type: AccountType.ASSET },
{ code: '1010', name: 'Commercial Bank Account', type: AccountType.ASSET },
{ code: '1200', name: 'Accounts Receivable', type: AccountType.ASSET },
{ code: '1300', name: 'Inventory Asset', type: AccountType.ASSET },

// Liabilities (2000 - 2999)
{ code: '2000', name: 'Accounts Payable', type: AccountType.LIABILITY },

{ code: '2100', name: 'VAT Payable (15%)', type: AccountType.LIABILITY },
{ code: '2200', name: 'Withholding Tax Payable', type: AccountType.LIABILITY },
{ code: '2300', name: 'Payroll & Pension Payable', type: AccountType.LIABILITY },

// Equity (3000 - 3999)
{ code: '3000', name: 'Owner Capital', type: AccountType.EQUITY },
{ code: '3100', name: 'Retained Earnings', type: AccountType.EQUITY },

// Revenue (4000 - 4999)
{ code: '4000', name: 'Sales Revenue', type: AccountType.REVENUE },
{ code: '4100', name: 'Service Income', type: AccountType.REVENUE },

// Expenses (5000 - 5999)

{ code: '5000', name: 'Cost of Goods Sold', type: AccountType.EXPENSE },
{ code: '5100', name: 'Salaries & Wages', type: AccountType.EXPENSE },
{ code: '5200', name: 'Office Rent & Utilities', type: AccountType.EXPENSE },
];

export async function seedCompanyDefaults(companyId: string) {
await prisma.account.createMany({
data: DEFAULT_CHART_OF_ACCOUNTS.map((acc) => ({
companyId,
code: acc.code,
name: acc.name,
type: acc.type,
})),
skipDuplicates: true,

});
}

async function main() {
console.log('🌱 Seeding App Store Modules...');
const modules = [
{ alias: 'double-entry', name: 'Double-Entry Accounting', description: 'Chart of accounts, journal entries, and trial balance.', isFree: true },
{ alias: 'inventory', name: 'Inventory Management', description: 'Track stock levels, SKUs, and warehouses.', isFree: false },
{ alias: 'payroll', name: 'Payroll & HR', description: 'Manage employee salaries, income tax, and pension.', isFree: false },
{ alias: 'pos', name: 'Point of Sale (POS)', description: 'Retail checkout synced directly with inventory and accounting.', isFree: false },
 ];

for (const mod of modules) {
await prisma.module.upsert({
where: { alias: mod.alias },
update: mod,
create: mod,
});
}

console.log('✅ App Store modules seeded successfully.');
}

main()
.catch((e) => {
console.error(e);
process.exit(1);
})
.finally(() => prisma.$`disconnect());
Use code with caution.
Add "prisma": { "seed": "ts-node packages/database/

prisma/seed.ts" } to your root package.json, then run npx prisma db seed.

1.	React Company Switcher & App Store UI (apps/web/src/components/)


A. Company Switcher Dropdown (CompanySwitcher.tsx)

Allows users to switch active tenants (x-company-id) or create a new company on the fly.
tsx
import React, { useState } from 'react';

interface Company {
id: string;
name: string;
currency: string;

}

interface CompanySwitcherProps {
companies: Company[];
activeCompany: Company;
onSwitch: (company: Company) => void;
onCreateNew: () => void;
}

export function CompanySwitcher({ companies, activeCompany, onSwitch, onCreateNew }: CompanySwitcherProps) {
const [open, setOpen] = useState(false);

return (
<div className="relative mb-6">
<button
onClick={() => setOpen(!open)}
className="w-full flex items-center justify-between bg-slate-800 hover:bg-slate-700 text-

white px-3 py-2.5 rounded-lg border border-slate-700 transition"
>
<div className="text-left truncate">
<div className="font-semibold text-sm truncate">{activeCompany.name}</div>
<div className="text-xs text-slate-400">Currency: {activeCompany.currency}</div>
</div>
<span className="text-slate-400 text-xs ml-2">▼</span>
</button>

{open && (
<div className="absolute left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 overflow-hidden">
<div className="max-h-48 overflow-y-auto divide-y divide-slate-700">

{companies.map((comp) => (
<button
key={comp.id}
onClick={() => {
onSwitch(comp);
setOpen(false);
}}
className={w-full text-left px-3 py-2 text-sm hover:bg-slate-700 flex items-center justify-between${
comp.id === activeCompany.id ? 'bg-slate-700/60 text-emerald-400 font-medium' : 'text-slate-200'
}`}
>
<span className="truncate">{comp.name}</span>
{comp.id === activeCompany.id && <span>✓</span>}
</button>

))}
</div>

<button
onClick={() => {
setOpen(false);
onCreateNew();
}}
className="w-full text-left px-3 py-2.5 text-sm font-medium text-emerald-400 bg-slate-900 hover:bg-slate-950 border-t border-slate-700"
>
+ Add New Company
</button>
</div>
)}
</div>
);
}
Use code with caution.


B. App Store / Module Manager Page (AppStorePage.tsx)

Displays available modules, allows toggling enabled/disabled status per company, and triggers Chapa/Stripe checkout or License Key activation for paid modules.
tsx
import React from 'react';

interface ModuleItem {
id: string;
alias: string;
name: string;
description: string;
isFree: boolean;
isPurchased: boolean;
isEnabled: boolean;
}


interface AppStoreProps {
modules: ModuleItem[];
appMode: 'SAAS' | 'SELF_HOSTED';
onToggleModule: (alias: string, enable: boolean) => void;
onPurchaseModule: (alias: string) => void;
onSyncLicenseKey: () => void;
}

export function AppStorePage({
modules,
appMode,
onToggleModule,
onPurchaseModule,
onSyncLicenseKey,
}: AppStoreProps) {
return (
<div className="max-w-5xl mx-auto">
<div className="flex items-center justify-

between mb-6">
<div>
<h1 className="text-2xl font-bold text-slate-900">App Store & Modules</h1>
<p className="text-sm text-slate-500">Enable, disable, or unlock additional modules for this company.</p>
</div>

{appMode === 'SELF_HOSTED' && (
<button
onClick={onSyncLicenseKey}
className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
>
Sync License Key
</button>
)}
</div>


<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
{modules.map((mod) => (
<div key={mod.alias} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col justify-between">
<div>
<div className="flex items-center justify-between mb-2">
<h3 className="font-bold text-lg text-slate-900">{mod.name}</h3>
<span
className={text-xs font-semibold px-2.5 py-0.5 rounded-full ${
mod.isFree ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
}`}
>
{mod.isFree ? 'Free' : 'Paid'}

</span>
</div>
<p className="text-sm text-slate-600 mb-6">{mod.description}</p>
</div>

<div className="pt-4 border-t border-slate-100 flex items-center justify-between">
{mod.isFree || mod.isPurchased ? (
<button
onClick={() => onToggleModule(mod.alias, !mod.isEnabled)}
className={w-full py-2 rounded-lg text-sm font-semibold transition${
mod.isEnabled
? 'bg-red-50 text-red-600 hover:bg-red-100 border border-red-200'
: 'bg-emerald-600 text-white hover:bg-emerald-700'
}`}

>
{mod.isEnabled ? 'Disable Module' : 'Enable Module'}
</button>
) : (
<button
onClick={() => onPurchaseModule(mod.alias)}
className="w-full py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition"
>
{appMode === 'SAAS' ? 'Unlock Module' : 'Buy License'}
</button>
)}
</div>
</div>
))}
</div>
</div>

);
}
Use code with caution.
Your entire SaaS + Self-Hosted blueprint is now complete. Let me know if you want to explore any specific edge cases, such as:
Automated reporting queries (Balance Sheet, Profit & Loss, and Trial Balance SQL/Prisma aggregations)Automated CI/CD GitHub Actions workflow to build and publish your self-hosted Docker images on every release

continue all

Here is the final implementation covering Financial Reporting Aggregations (Trial Balance, Profit & Loss, and Balance Sheet) and an Automated CI/CD GitHub Actions Pipeline to build and publish Docker images for your self-hosted clients.


1.	Financial Reporting Engine (packages/modules/double-entry-api/src/reports.service.ts)

Using Prisma's groupBy aggregation on JournalLine, you can compute real-time Trial Balance, Profit & Loss (Income Statement), and Balance Sheet reports strictly scoped to companyId.
typescript
import { Injectable } from '@nestjs/common';
import { PrismaService } from '@my-org/database';
import { AccountType } from '@prisma/client';

@Injectable()
export class ReportsService {
constructor(private prisma: PrismaService) {}

async getTrialBalance(companyId: string, startDate?: Date, endDate?: Date) {
// 1. Fetch all company accounts
const accounts = await this.prisma.account.findMany({
where: { companyId },
orderBy: { code: 'asc' },
});

// 2. Aggregate debits and credits per account
const aggregations = await this.prisma.journalLine.groupBy({
by: ['accountId'],
where: {
journalEntry: {
companyId,
...(startDate && endDate ? { date: { gte: startDate, lte: endDate } } : {}),
},
},

_sum: {
debit: true,
credit: true,
},
});

const totalsMap = new Map(
aggregations.map((agg) => [
agg.accountId,
{
debit: Number(agg._sum.debit || 0),
credit: Number(agg._sum.credit || 0),
},
 ])
);

// 3. Map balances per account
return accounts.map((acc) => {
const { debit = 0, credit = 0 } = totalsMap.get(acc.id) || {};

// Normal balance calculation: Assets & Expenses increase with Debit; Liabilities, Equity & Revenue with Credit
const isDebitNormal = acc.type === AccountType.ASSET || acc.type === AccountType.EXPENSE;
const netBalance = isDebitNormal ? debit - credit : credit - debit;

return {
code: acc.code,
name: acc.name,
type: acc.type,
totalDebit: debit,
totalCredit: credit,
netBalance,
};
});
}

async getProfitAndLoss(companyId: string, startDate: Date, endDate: Date) {
const trial = await this.getTrialBalance(companyId, startDate, endDate);

const revenue = trial.filter((a) => a.type === AccountType.REVENUE);
const expenses = trial.filter((a) => a.type === AccountType.EXPENSE);

const totalRevenue = revenue.reduce((sum, a) => sum + a.netBalance, 0);
const totalExpenses = expenses.reduce((sum, a) => sum + a.netBalance, 0);

return {
period: { startDate, endDate },
revenue,
expenses,

totalRevenue,
totalExpenses,
netProfit: totalRevenue - totalExpenses,
};
}

async getBalanceSheet(companyId: string, asOfDate: Date) {
const trial = await this.getTrialBalance(companyId, new Date(0), asOfDate);

const assets = trial.filter((a) => a.type === AccountType.ASSET);
const liabilities = trial.filter((a) => a.type === AccountType.LIABILITY);
const equity = trial.filter((a) => a.type === AccountType.EQUITY);

// Calculate current year net income to include in 

Equity
const revenueTotal = trial
.filter((a) => a.type === AccountType.REVENUE)
.reduce((sum, a) => sum + a.netBalance, 0);
const expenseTotal = trial
.filter((a) => a.type === AccountType.EXPENSE)
.reduce((sum, a) => sum + a.netBalance, 0);
const currentNetIncome = revenueTotal - expenseTotal;

const totalAssets = assets.reduce((sum, a) => sum + a.netBalance, 0);
const totalLiabilities = liabilities.reduce((sum, a) => sum + a.netBalance, 0);
const totalEquity = equity.reduce((sum, a) => sum + a.netBalance, 0) + currentNetIncome;

return {
asOfDate,
assets,

liabilities,
equity,
currentNetIncome,
totalAssets,
totalLiabilitiesAndEquity: totalLiabilities + totalEquity,
isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01,
};
}
}
Use code with caution.

1.	Automated CI/CD Release Pipeline (.github/workflows/release-docker.yml)

Whenever you push a version tag (e.g., git tag v1.0.0 && git push --tags), GitHub Actions automatically builds your Nx api and web apps 

and publishes Docker images for self-hosted clients to pull.
yaml
name: Build & Publish Self-Hosted Docker Images

on:
push:
tags:
- 'v*' # Triggers on releases like v1.0.0, v1.1.0

env:
DOCKER_USERNAME: $`{{ secrets.DOCKER_USERNAME }}

jobs:
build-and-push:
runs-on: ubuntu-latest

steps:

- name: Checkout repository
uses: actions/checkout@v4

- name: Set up Docker Buildx
uses: docker/setup-buildx-action@v3

- name: Log in to Docker Hub
uses: docker/login-action@v3
with:
username: ${{ secrets.DOCKER_USERNAME }} password: ${{ secrets.DOCKER_PASSWORD }}

- name: Extract version tag
id: meta
run: echo "VERSION=${GITHUB_REF#refs/tags/}" &gt;&gt; $GITHUB_OUTPUT

- name: Build and push API image
uses: docker/build-push-action@v5
with:

context: .
file: ./docker/Dockerfile.api
push: true
tags: |
${{ env.DOCKER_USERNAME }}/accounting-api:latest ${{ env.DOCKER_USERNAME }}/accounting-api:`${{ steps.meta.outputs.VERSION }}

- name: Build and push Web image
uses: docker/build-push-action@v5
with:
context: .
file: ./docker/Dockerfile.web
push: true
tags: |
 
{{ env.DOCKER_USERNAME }}/accounting-web:$`{{ steps.meta.outputs.VERSION }}

Use code with caution.

How Self-Hosted Clients Upgrade

Once your pipeline finishes publishing a new tag, self-hosted clients upgrade their local instance in two commands without losing any database data:
bash
docker compose pull
docker compose up -d
Use code with caution.
You now have a complete, production-ready blueprint from database schema to CI/CD deployment. Let me know if you need any assistance debugging specific code as you start building, or if you'd like to explore automated backup & restore scripts for self-hosted Postgres databases.

continue all

Here is the final implementation covering Automated Database Backup & Restore Scripts (both CLI and in-app download/restore for self-hosted clients) and an Audit Log System to track every financial and module change per company.

1.	Automated Backup & Restore (docker-compose.yml + NestJS Service)

Self-hosted clients need reliable local backups as well as the ability to download .sql.gz snapshots from the UI or restore from a backup file.

A. Automated Daily Backup Container (docker-compose.yml addition)

Add a lightweight db-backup service to your docker-compose.yml that automatically dumps the Postgres database every night and retains the last 14 days of backups.
yaml
db-backup:
image: prodrigestivill/postgres-backup-local:16-alpine
restart: always
depends_on:
- db
environment:
POSTGRES_HOST: db
POSTGRES_DB: accounting_db
POSTGRES_USER: appuser
POSTGRES_PASSWORD: strongpassword
SCHEDULE: "@daily" # Runs every midnight
BACKUP_KEEP_DAYS: 14 # Keep daily backups for 14 days
BACKUP_KEEP_WEEKS: 4 # Keep weekly 

backups for 4 weeks
volumes:
- ./backups:/backups
Use code with caution.

B. On-Demand UI Backup & Restore (packages/core/src/backup/backup.controller.ts)

Allows a self-hosted OWNER to download an instant compressed database backup or upload a backup file to restore their system.
typescript
import {
Controller,
Get,
Post,
Res,
UseGuards,
UseInterceptors,
UploadedFile,

ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import { JwtAuthGuard, TenantGuard, RequirePermission, PermissionsGuard } from '../guards';

const execAsync = promisify(exec);

@Controller('system/backup')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class BackupController {
@Get('download')
@RequirePermission('*') // Restricted to OWNER

async downloadBackup(@Res() res: Response) {
if (process.env.APP_MODE !== 'SELF_HOSTED') {
throw new ForbiddenException('Full database dumps are only available in Self-Hosted mode.');
}

const fileName = backup-${new Date().toISOString().split('T')[0]}.sql.gz; const filePath =/tmp/${fileName};

await execAsync(pg_dump "${process.env.DATABASE_URL}" | gzip > ${filePath});

res.download(filePath, fileName, () => {
if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
});
}

@Post('restore')
@RequirePermission('*')
@UseInterceptors(FileInterceptor('file'))
async restoreBackup(@UploadedFile() file: Express.Multer.File) {
if (process.env.APP_MODE !== 'SELF_HOSTED') {
throw new ForbiddenException('Database restore is only available in Self-Hosted mode.');
}

const tempPath = /tmp/restore-${Date.now()}.sql.gz`;
fs.writeFileSync(tempPath, file.buffer);

try {
await execAsync(gunzip -c ${tempPath} | psql "${process.env.DATABASE_URL}");
return { status: 'restored', message: 'Database restored successfully.' };
} finally {

if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
}
}
}
Use code with caution.

1.	Company Audit Log (packages/core/src/audit/audit.interceptor.ts)

In accounting platforms, every state-changing action (POST, PUT, PATCH, DELETE)—such as creating an invoice, posting a journal entry, or enabling a module—must be logged with the userId, companyId, timestamp, and payload.

Prisma Model (schema.prisma)

prisma

model AuditLog {
id String @id @default(uuid())
companyId String
userId String
action String // e.g., "POST /invoices", "PATCH /apps/inventory/enable"
payload Json?
ipAddress String?
createdAt DateTime @default(now())

@@index([companyId, createdAt])
}
Use code with caution.

Global Audit Interceptor (audit.interceptor.ts)

typescript
import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';

import { Observable, tap } from 'rxjs';
import { PrismaService } from '@my-org/database';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
constructor(private prisma: PrismaService) {}

intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
const req = context.switchToHttp().getRequest();
const method = req.method;

// Only log mutating requests
if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
return next.handle();
}

return next.handle().pipe(
tap(async () => {
const companyId = req.tenant?.companyId;
const userId = req.user?.id;

if (companyId && userId) {
// Strip sensitive fields like passwords before saving payload
const sanitizedBody = { ...req.body };
delete sanitizedBody.password;

await this.prisma.auditLog.create({
data: {
companyId,
userId,
action: ${method} ${req.originalUrl},
payload: sanitizedBody,
ipAddress: req.ip,
},
});

}
}),
);
}
}
Use code with caution.

Complete Architecture Summary

You now have every layer required to run your Hybrid SaaS & Self-Hosted Accounting Platform:
1.	Multi-Tenancy: Row-level companyId isolation enforced automatically via TenantGuard + Prisma Client Extensions.
2.	Modular App Store: Per-company module toggles (CompanyModule), backend ModuleGuard, and lazy-loaded React routes.
3.	Hybrid Monetization: Unified Chapa/Stripe billing for SaaS and RS256-signed offline 

JWT licenses + HMAC sync webhooks for Self-Hosted clients.
4.	Core Accounting & Compliance: Double-entry ledger validation, automated financial reports (Trial Balance, P&L, Balance Sheet), RBAC permissions, audit logs, and automated Docker backups.
Would you like to review or troubleshoot any specific file once you run the workspace setup script, or is there another custom module (such as Payroll tax/pension calculation or POS barcode receipt printing) you'd like designed?

continue all

Here is the final implementation covering the Ethiopian Payroll & Pension Module (including income tax brackets, 7% employee / 11% employer pension rules, and automated double-

entry ledger posting) and the POS Module (barcode scanning checkout, stock deduction, and thermal receipt printing).

1.	Payroll & Pension Module (packages/modules/payroll-api/)

Designed with Ethiopian progressive income tax brackets and statutory pension contributions, automatically posting salary expenses and liabilities to your Double-Entry Ledger.

A. Payroll Tax & Pension Calculator (payroll-calculator.ts)

typescript
export interface PayrollCalculation {
grossSalary: number;
taxableIncome: number;

incomeTax: number;
employeePension: number; // 7%
employerPension: number; // 11%
netPay: number;
}

export function calculateEthiopianPayroll(
basicSalary: number,
taxableAllowances = 0,
nonTaxableAllowances = 0,
): PayrollCalculation {
const grossSalary = basicSalary + taxableAllowances + nonTaxableAllowances;
const taxableIncome = basicSalary + taxableAllowances;

// Ethiopian Employment Income Tax Brackets (ETB)
let incomeTax = 0;
if (taxableIncome <= 600) {

incomeTax = 0;
} else if (taxableIncome <= 1650) {
incomeTax = taxableIncome * 0.10 - 60;
} else if (taxableIncome <= 3200) {
incomeTax = taxableIncome * 0.15 - 142.5;
} else if (taxableIncome <= 5250) {
incomeTax = taxableIncome * 0.20 - 302.5;
} else if (taxableIncome <= 7800) {
incomeTax = taxableIncome * 0.25 - 565;
} else if (taxableIncome <= 10900) {
incomeTax = taxableIncome * 0.30 - 955;
} else {
incomeTax = taxableIncome * 0.35 - 1500;
}

const employeePension = basicSalary * 0.07; // 7% Employee contribution
const employerPension = basicSalary * 0.11; // 11% Employer contribution
const netPay = grossSalary - incomeTax - 

employeePension;

return {
grossSalary,
taxableIncome,
incomeTax: Number(incomeTax.toFixed(2)),
employeePension: Number(employeePension.toFixed(2)),
employerPension: Number(employerPension.toFixed(2)),
netPay: Number(netPay.toFixed(2)),
};
}
Use code with caution.

B. Payroll Run & Ledger Posting (payroll.service.ts)

typescript
import { Injectable } from '@nestjs/common';

import { PrismaService } from '@my-org/database';
import { LedgerService } from '@my-org/modules/double-entry-api';
import { calculateEthiopianPayroll } from './payroll-calculator';

@Injectable()
export class PayrollService {
constructor(private prisma: PrismaService, private ledger: LedgerService) {}

async runMonthlyPayroll(companyId: string, monthLabel: string, employees: { id: string; basicSalary: number }[]) {
let totalGross = 0;
let totalTax = 0;
let totalEmpPension = 0;
let totalEmployerPension = 0;
let totalNet = 0;


for (const emp of employees) {
const calc = calculateEthiopianPayroll(emp.basicSalary);
totalGross += calc.grossSalary;
totalTax += calc.incomeTax;
totalEmpPension += calc.employeePension;
totalEmployerPension += calc.employerPension;
totalNet += calc.netPay;
}

// Fetch company's default accounts (from seed)
const accounts = await this.prisma.account.findMany({ where: { companyId } });
const getAcc = (code: string) => accounts.find((a) => a.code === code)!.id;

// Post balanced Double-Entry Journal for the entire payroll run

return this.ledger.postJournalEntry(
companyId,
Payroll Run - ${monthLabel}, [ { accountId: getAcc('5100'), debit: totalGross + totalEmployerPension, credit: 0 }, // Salaries & Pension Expense { accountId: getAcc('1010'), debit: 0, credit: totalNet }, // Bank Payment (Net Salaries) { accountId: getAcc('2200'), debit: 0, credit: totalTax }, // Income Tax Payable { accountId: getAcc('2300'), debit: 0, credit: totalEmpPension + totalEmployerPension }, // Pension Payable (18%) ],PAY-${monthLabel},
);
}
}
Use code with caution.

1.	Point of Sale (POS) Module (packages/modules/pos-api/ & pos-ui/)


Handles barcode scanning checkout, atomic inventory stock deduction, VAT calculation, and 80mm thermal receipt printing.

A. Atomic POS Checkout Service (pos.service.ts)

typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '@my-org/database';
import { LedgerService } from '@my-org/modules/double-entry-api';

@Injectable()
export class PosService {
constructor(private prisma: PrismaService, private ledger: LedgerService) {}

async processSale(companyId: string, items: { productId: string; quantity: number }[]) {
return this.prisma.$`transaction(async (tx) => {
let subtotal = 0;

for (const item of items) {
const product = await tx.product.findFirst({ where: { id: item.productId, companyId } });
if (!product || product.stock < item.quantity) {
throw new BadRequestException(Insufficient stock for${product?.name || 'item'}`);
}

subtotal += Number(product.price) * item.quantity;

// Deduct stock atomically
await tx.product.update({
where: { id: product.id },
data: { stock: { decrement: item.quantity } },

});
}

const vat = Number((subtotal * 0.15).toFixed(2)); // 15% VAT
const grandTotal = subtotal + vat;

const accounts = await tx.account.findMany({ where: { companyId } });
const getAcc = (code: string) => accounts.find((a) => a.code === code)!.id;

// Record POS Cash Sale + VAT in Double-Entry Ledger
await this.ledger.postJournalEntry(companyId, 'POS Retail Sale', [
{ accountId: getAcc('1000'), debit: grandTotal, credit: 0 }, // Cash on Hand
{ accountId: getAcc('4000'), debit: 0, credit: subtotal }, // Sales Revenue

{ accountId: getAcc('2100'), debit: 0, credit: vat }, // VAT Payable (15%)
 ]);

return { subtotal, vat, grandTotal, timestamp: new Date() };
});
}
}
Use code with caution.

B. React Barcode Scanner & 80mm Thermal Receipt Component (PosTerminal.tsx)

tsx
import React, { useState, useRef, useEffect } from 'react';

interface CartItem {
id: string;

sku: string;
name: string;
price: number;
quantity: number;
}

export function PosTerminal({ companyName, tinNumber, products, onCheckout }: any) {
const [barcode, setBarcode] = useState('');
const [cart, setCart] = useState<CartItem[]>([]);
const scannerInputRef = useRef<HTMLInputElement>(null);

// Keep barcode input focused for USB/Bluetooth hardware scanners
useEffect(() => {
scannerInputRef.current?.focus();
}, [cart]);

const handleScan = (e: React.FormEvent) => {

e.preventDefault();
const matched = products.find((p: any) => p.sku === barcode.trim());
if (matched) {
setCart((prev) => {
const existing = prev.find((item) => item.id === matched.id);
if (existing) {
return prev.map((item) =>
item.id === matched.id ? { ...item, quantity: item.quantity + 1 } : item
);
}
return [...prev, { id: matched.id, sku: matched.sku, name: matched.name, price: Number(matched.price), quantity: 1 }];
});
}
setBarcode('');
};


const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
const vat = subtotal * 0.15;
const total = subtotal + vat;

const handlePrintAndComplete = async () => {
await onCheckout(cart);
window.print(); // Triggers browser print formatted for 80mm thermal receipt
setCart([]);
};

return (
<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
{/* Left: Barcode Scanner & Product Grid */}
<div className="lg:col-span-2 space-y-4 print:hidden">
<form onSubmit={handleScan}>

<input
ref={scannerInputRef}
type="text"
value={barcode}
onChange={(e) => setBarcode(e.target.value)}
placeholder="Scan barcode or enter SKU..."
className="w-full p-3 border-2 border-slate-300 rounded-lg text-lg focus:border-emerald-600 outline-none"
/>
</form>

<div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
{products.map((p: any) => (
<button
key={p.id}
onClick={() => handleScan({ preventDefault: () => {} } as any)}
className="p-3 bg-white border rounded-lg text-

left hover:border-emerald-500 shadow-sm"
>
<div className="font-semibold text-sm truncate">{p.name}</div>
<div className="text-xs text-slate-400">Stock: {p.stock}</div>
<div className="font-bold text-emerald-600 mt-1">{Number(p.price).toFixed(2)} ETB</div>
</button>
))}
</div>
</div>

{/* Right: 80mm Thermal Receipt Preview */}
<div className="bg-white p-4 border rounded-lg shadow-sm font-mono text-xs print:w-[80mm] print:border-none print:shadow-none">
<div className="text-center border-b border-dashed pb-2 mb-2">
<div className="font-bold text-

sm">{companyName}</div>
{tinNumber && <div>TIN: {tinNumber}</div>}
<div>{new Date().toLocaleString()}</div>
</div>

<div className="space-y-1 border-b border-dashed pb-2 mb-2">
{cart.map((item) => (
<div key={item.id} className="flex justify-between">
<span>{item.name} x{item.quantity}</span>
<span>{(item.price * item.quantity).toFixed(2)}</span>
</div>
))}
</div>

<div className="space-y-1 text-right">
<div>Subtotal: {subtotal.toFixed(2)} ETB</div>
<div>VAT (15%): {vat.toFixed(2)} ETB</div>

<div className="font-bold text-sm pt-1">TOTAL: {total.toFixed(2)} ETB</div>
</div>

<button
onClick={handlePrintAndComplete}
disabled={cart.length === 0}
className="w-full mt-4 py-2.5 bg-emerald-600 text-white font-sans font-semibold rounded-lg hover:bg-emerald-700 disabled:opacity-50 print:hidden"
>
Complete Sale & Print Receipt
</button>
</div>
</div>
);
}
Use code with caution.
You now have the complete code blueprint 

across every core and add-on layer. Let me know if you want to generate any specific configuration file (such as nginx.conf for routing React and NestJS inside Docker) or if you're ready to start building.

continue

Here is the final production configuration covering Nginx Reverse Proxy Routing (nginx.conf) and the Frontend Dockerfile (docker/Dockerfile.web) so your React SPA and NestJS API run seamlessly under a single domain/port in both SaaS and Self-Hosted Docker environments.

1.	Nginx Reverse Proxy Configuration (docker/nginx.conf)

This configuration serves your compiled React app, supports client-side React Router paths (try_files), and proxies /api/* requests directly to your NestJS backend without CORS issues.
nginx
server {
listen 80;
server_name _;

root /usr/share/nginx/html;
index index.html;

# Allow large database backup uploads (up to 100MB)
client_max_body_size 100M;

# Gzip compression for fast UI loading
gzip on;
gzip_types text/plain text/css application/json application/javascript text/xml application/xml;


# 1. Proxy API requests to NestJS container
location /api/ {
proxy_pass http://api:3000/;
proxy_http_version 1.1;
proxy_set_header Upgrade 
 
host;
proxy_set_header X-Real-IP 
 
proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $`scheme;
}

# 2. React SPA Fallback (prevents 404 on browser refresh for /inventory, /payroll, etc.)
location / {
try_files `$uri $uri/ /index.html;
}

}
Use code with caution.

1.	Frontend Production Dockerfile (docker/Dockerfile.web)

Builds the Nx React application and bundles it into an ultra-lightweight Nginx container using docker/nginx.conf.
dockerfile
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

Set API base path to /api so Nginx routes it to NestJS
ENV VITE_API_URL=/api
RUN npx nx build web --prod

FROM nginx:alpine AS runner
Copy custom Nginx config
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
Copy built React static assets
COPY --from=builder /app/dist/apps/web /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

Use code with caution.

1.	Production docker-compose.yml (With Unified Nginx Routing)

With Nginx handling /api routing, self-hosted clients only need one open port (80) to access both the web UI and API.
yaml
version: '3.8'

services:
db:
image: postgres:16-alpine
restart: always
environment:
POSTGRES_USER: appuser
POSTGRES_PASSWORD: strongpassword
POSTGRES_DB: accounting_db

volumes:
- pgdata:/var/lib/postgresql/data

api:
image: yourdockerhub/accounting-api:latest
restart: always
depends_on:
- db
environment:
APP_MODE: SELF_HOSTED
DATABASE_URL: postgresql://appuser:strongpassword@db:5432/accounting_db
JWT_SECRET: change-this-secret
CENTRAL_SAAS_URL: https://your-central-saas.com
LICENSE_PUBLIC_KEY: |
-----BEGIN PUBLIC KEY-----
YOUR_RSA_PUBLIC_KEY_HERE
-----END PUBLIC KEY-----


web:
image: yourdockerhub/accounting-web:latest
restart: always
depends_on:
- api
ports:
- "80:80"

db-backup:
image: prodrigestivill/postgres-backup-local:16-alpine
restart: always
depends_on:
- db
environment:
POSTGRES_HOST: db
POSTGRES_DB: accounting_db
POSTGRES_USER: appuser
POSTGRES_PASSWORD: strongpassword

SCHEDULE: "@daily"
BACKUP_KEEP_DAYS: 14
volumes:
- ./backups:/backups

volumes:
pgdata:
Use code with caution.
Your entire system architecture, code, and deployment files are complete. Let me know if you want to start generating or debugging any sp

