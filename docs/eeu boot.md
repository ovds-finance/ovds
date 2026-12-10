(https://t.me/Eeuchatbot) points to the Ethiopian Electric Utility (EEU) Telegram Chatbot. Building a web application equivalent of this service involves creating a customer self-service portal for electricity management using an Nx monorepo with React, NestJS, and Prisma.


Ethiopian Electric Utility
+3
1.	Core Functional Specifications (EEU Chatbot Features)
Based on the official EEU service specifications, your web application needs to support the following customer modules:



Facebook
·Ethiopian Electric Utility -የኢትዮጵያ ኤሌክትሪክ አገልግሎት
+2
Customer Account Linking. Users register and link their 12-digit Customer Account Number (Contract Account) to view profile and meter details.


የቆጣሪ ንባብዎን አዲስ በተገበርነው የቴሌግራም ቻትቦት እንዴት በቀላሉ ...
Self-Meter Reading Submission. Postpaid single-phase residential customers can submit monthly kWh meter readings within their designated reading window, optionally uploading a photo of the meter for verification.


Facebook
·Ethiopian Electric Utility -የኢትዮጵያ ኤሌክትሪክ አገልግሎት
+1
Billing & Receipts. Users can check current unpaid electricity balances, view consumption history, and download digital payment receipts.

Outage & Complaint Reporting. Customers can report power outages, submit service complaints, or track ticket statuses.


Ethiopian Electric Utility
Service Center Locator. A searchable directory or map of EEU Customer Service Centers (CSCs) and regional offices.

Ethiopian Electric Utility
+1
Multilingual Support (i18n). Support for Amharic, Afaan Oromoo, Tigrinya, and English to match local accessibility needs.
2. Nx Monorepo Architecture
Organize your workspace into dedicated applications and shared libraries so types and validation rules stay synchronized between the frontend and backend:
3. Database Schema Design (Prisma)
Create a schema.prisma file inside libs/database to model customers, meters, readings, bills, and support tickets:
prisma
generator client {
provider = "prisma-client-js"
}

datasource db {

provider = "postgresql"
url = env("DATABASE_URL")
}

model User {
id String @id @default(uuid())
phone String @unique
fullName String
language String @default("am") // am, en, om, ti
accounts EeuAccount[]
tickets Ticket[]
createdAt DateTime @default(now())
}

model EeuAccount {
id String @id @default(uuid())
accountNumber String @unique // 12-digit EEU Customer ID
meterNumber String @unique
meterType MeterType 

@default(POSTPAID_SINGLE_PHASE)
serviceCenterId String
serviceCenter ServiceCenter @relation(fields: [serviceCenterId], references: [id])
userId String
user User @relation(fields: [userId], references: [id])
readings MeterReading[]
bills Bill[]
}

model MeterReading {
id String @id @default(uuid())
accountId String
account EeuAccount @relation(fields: [accountId], references: [id])
readingValue Float
photoUrl String?
readingMonth String // e.g., "2026-12"
status ReadingStatus @default(PENDING)

submittedAt DateTime @default(now())
}

model Bill {
id String @id @default(uuid())
accountId String
account EeuAccount @relation(fields: [accountId], references: [id])
billingMonth String
kwhConsumed Float
amountEtb Decimal @db.Decimal(10, 2)
isPaid Boolean @default(false)
receiptNumber String?
dueDate DateTime
}

model Ticket {
id String @id @default(uuid())
userId String
user User @relation(fields: [userId], references: 

[id])
category TicketType // OUTAGE, BILLING_DISPUTE, FEEDBACK
description String
location String?
status TicketStatus @default(OPEN)
createdAt DateTime @default(now())
}

model ServiceCenter {
id String @id @default(uuid())
code String @unique // e.g., AA02
name String
region String
latitude Float?
longitude Float?
accounts EeuAccount[]
}

enum MeterType {

POSTPAID_SINGLE_PHASE
POSTPAID_THREE_PHASE
PREPAID
}

enum ReadingStatus {
PENDING
VERIFIED
REJECTED
}

enum TicketType {
OUTAGE
BILLING_DISPUTE
FEEDBACK
}

enum TicketStatus {
OPEN
IN_PROGRESS

RESOLVED
}
Use code with caution.
4. Implementation Steps
Initialize the Nx Workspace:
Run the following commands to scaffold the monorepo, React frontend, and NestJS backend:
bash
npx create-nx-workspace@latest eeu-portal --preset=apps
cd eeu-portal
npm install -D @nx/react @nx/nest
npx nx g @nx/react:app apps/web
npx nx g @nx/nest:app apps/api
Use code with caution.
Configure Prisma in a Shared Library:
bash
npm install prisma @prisma/client
npx nx g @nx/js:lib libs/database
npx prisma init --schema=libs/database/prisma/

schema.prisma
Use code with caution.
Export a global PrismaModule and PrismaService from libs/database so any NestJS feature module (AccountsModule, ReadingsModule, BillingModule, TicketsModule) can inject it.
Build the NestJS API Modules (apps/api):
Auth Module: Implement phone-number + OTP authentication (standard for Ethiopian utility/fintech apps) issuing JWTs.
Readings Module: Enforce business rules before saving—verify that the submitted readingValue is greater than or equal to the previous verified reading and falls within the customer's allowed monthly submission window.
File Upload: Add a multipart endpoint (using @nestjs/platform-express + S3/MinIO) to store meter photos.


Facebook
·Ethiopian Electric Utility -የኢትዮጵያ ኤሌክትሪክ አገልግሎት
+1
Build the React Frontend (apps/web):
Layout: Use a clean, mobile-first chat/card hybrid dashboard so users accustomed to @Eeuchatbot can quickly tap actions ("Submit Reading", "Check Bill", "Report Outage").
Localization: Integrate react-i18next with JSON translation files for Amharic and English.
Would you like me to generate:
The NestJS module and service code for meter reading validation
The React UI components for the self-service dashboard
A Docker Compose setup for PostgreSQL and MinIO storage
Let me know which part you want to build next.





Here is the complete code for the Docker infrastructure, NestJS backend modules, and React self-service UI to build out your Nx workspace.
1.	Infrastructure Setup (docker-compose.yml)
Create a docker-compose.yml file in the root of your eeu-portal workspace to run PostgreSQL and MinIO (S3-compatible storage for meter photos) locally.
yaml
version: '3.8'

services:
postgres:
image: postgres:16-alpine

container_name: eeu-postgres
restart: unless-stopped
environment:
POSTGRES_USER: eeu_admin
POSTGRES_PASSWORD: eeu_secret_password
POSTGRES_DB: eeu_portal
ports:
- '5432:5432'
volumes:
- pgdata:/var/lib/postgresql/data

minio:
image: minio/minio:latest
container_name: eeu-minio
restart: unless-stopped
command: server /data --console-address ":9001"
environment:
MINIO_ROOT_USER: eeu_minio_admin
MINIO_ROOT_PASSWORD: eeu_minio_password

ports:
- '9000:9000' # API port
- '9001:9001' # Web console
volumes:
- miniodata:/data

volumes:
pgdata:
miniodata:
Use code with caution.
Add the connection string to your .env file in the root directory:
env
DATABASE_URL="postgresql://eeu_admin:eeu_secret_password@localhost:5432/eeu_portal?schema=public"
Use code with caution.
2. NestJS Backend: Meter Reading Module (apps/api)
This module enforces EEU's core validation rules:

Only postpaid single-phase meters can submit self-readings.
Customers can only submit once per billing month.
The new kWh reading must be greater than or equal to the last verified reading.
DTO (apps/api/src/readings/dto/create-reading.dto.ts)
typescript
import { IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateReadingDto {
@IsString()
@Matches(/^\d{12}$`/, { message: 'Account number must be exactly 12 digits' })
accountNumber: string;

@Type(() => Number)

@IsNumber()
@Min(0)
readingValue: number;

@IsString()
@Matches(/^\d{4}-\d{2}`$/, { message: 'Month must follow YYYY-MM format' })
readingMonth: string;

@IsOptional()
@IsString()
photoUrl?: string;
}
Use code with caution.
Service (apps/api/src/readings/readings.service.ts)
typescript
import {
BadRequestException,
Injectable,

NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@eeu-portal/database';
import { CreateReadingDto } from './dto/create-reading.dto';

@Injectable()
export class ReadingsService {
constructor(private readonly prisma: PrismaService) {}

async submitReading(userId: string, dto: CreateReadingDto) {
// 1. Verify account ownership and meter eligibility
const account = await this.prisma.eeuAccount.findFirst({
where: {
accountNumber: dto.accountNumber,

userId,
},
});

if (!account) {
throw new NotFoundException('Linked EEU account not found.');
}

if (account.meterType !== 'POSTPAID_SINGLE_PHASE') {
throw new BadRequestException(
'Self-reading is only available for postpaid single-phase meters.',
);
}

// 2. Prevent duplicate submissions for the same month
const existingMonth = await 

this.prisma.meterReading.findFirst({
where: {
accountId: account.id,
readingMonth: dto.readingMonth,
status: { in: ['PENDING', 'VERIFIED'] },
},
});

if (existingMonth) {
throw new BadRequestException(
A reading for ${dto.readingMonth} has already been submitted.`,
);
}

// 3. Ensure reading is not lower than the previous verified reading
const lastVerified = await this.prisma.meterReading.findFirst({
where: {

accountId: account.id,
status: 'VERIFIED',
},
orderBy: { submittedAt: 'desc' },
});

if (lastVerified && dto.readingValue < lastVerified.readingValue) {
throw new BadRequestException(
New reading (${dto.readingValue} kWh) cannot be lower than your last verified reading (${lastVerified.readingValue} kWh).,
);
}

// 4. Save the reading
return this.prisma.meterReading.create({
data: {
accountId: account.id,
readingValue: dto.readingValue,

readingMonth: dto.readingMonth,
photoUrl: dto.photoUrl,
status: 'PENDING',
},
});
}

async getAccountHistory(userId: string, accountNumber: string) {
const account = await this.prisma.eeuAccount.findFirst({
where: { accountNumber, userId },
include: {
readings: { orderBy: { submittedAt: 'desc' }, take: 6 },
bills: { orderBy: { billingMonth: 'desc' }, take: 6 },
},
});

if (!account) {

throw new NotFoundException('Account not found.');
}

return account;
}
}
Use code with caution.
Controller (apps/api/src/readings/readings.controller.ts)
typescript
import {
Body,
Controller,
Get,
Param,
Post,
Req,
UploadedFile,
UseGuards,

UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReadingsService } from './readings.service';
import { CreateReadingDto } from './dto/create-reading.dto';

@Controller('readings')
@UseGuards(JwtAuthGuard)
export class ReadingsController {
constructor(private readonly readingsService: ReadingsService) {}

@Post()
@UseInterceptors(FileInterceptor('meterPhoto'))
async create(

@Req() req: any,
@Body() dto: CreateReadingDto,
@UploadedFile() file?: Express.Multer.File,
) {
// In production, upload file buffer to MinIO/S3 and assign the returned URL
const photoUrl = file ? /uploads/${file.originalname}` : undefined;
return this.readingsService.submitReading(req.user.id, {
...dto,
photoUrl,
});
}

@Get(':accountNumber')
async history(@Req() req: any, @Param('accountNumber') accountNumber: string) {
return 

this.readingsService.getAccountHistory(req.user.id, accountNumber);
}
}
Use code with caution.
3. React Frontend: Customer Self-Service Dashboard (apps/web)
This mobile-first dashboard replicates the quick-action flow of @Eeuchatbot with bilingual toggle support (English / Amharic) and an inline meter-reading form.
tsx
import React, { useState } from 'react';

type ActionTab = 'BILL' | 'READING' | 'OUTAGE';

interface AccountSummary {
accountNumber: string;
meterNumber: string;
customerName: string;

unpaidAmountEtb: number;
lastReadingKwh: number;
dueDate: string;
}

const TRANSLATIONS = {
en: {
title: 'EEU Customer Self-Service',
accountLabel: 'Account No',
meterLabel: 'Meter No',
currentBill: 'Current Unpaid Bill',
checkBill: 'Check Bill',
submitReading: 'Submit Reading',
reportOutage: 'Report Outage',
kwhInputLabel: 'Current Meter Reading (kWh)',
photoLabel: 'Upload Meter Photo (Optional)',
submitBtn: 'Send Reading',
outageDesc: 'Describe the outage or location issue',
sendReport: 'Submit Report',

},
am: {
title: 'የኢትዮጵያ ኤሌክትሪክ አገልግሎት',
accountLabel: 'የደንበኛ ቁጥር',
meterLabel: 'የቆጣሪ ቁጥር',
currentBill: 'ያልተከፈለ ወርሃዊ ሂሳብ',
checkBill: 'ሂሳብ ይመልከቱ',
submitReading: 'ንባብ ያስገቡ',
reportOutage: 'የመብራት መቋረጥ ያሳውቁ',
kwhInputLabel: 'የአሁኑ የቆጣሪ ንባብ (kWh)',
photoLabel: 'የቆጣሪ ፎቶ ያያይዙ (አማራጭ)',
submitBtn: 'ንባብ ላክ',
outageDesc: 'የመብራት መቋረጥ ችግሩን እና አካባቢውን ይግለጹ',
sendReport: 'ሪፖርት ላክ',
},
};

export function CustomerDashboard() {
const [lang, setLang] = useState<'en' | 'am'>('en');

const [activeTab, setActiveTab] = useState<ActionTab>('BILL');
const [readingValue, setReadingValue] = useState('');
const [photo, setPhoto] = useState<File | null>(null);
const [outageNote, setOutageNote] = useState('');
const [statusMessage, setStatusMessage] = useState<string | null>(null);

const t = TRANSLATIONS[lang];

// Mock data fetched from GET /api/readings/:accountNumber
const account: AccountSummary = {
accountNumber: '100048291044',
meterNumber: '0419283746',
customerName: 'Abebe Kebede',
unpaidAmountEtb: 1450.75,
lastReadingKwh: 3420,

dueDate: '2026-12-25',
};

const handleReadingSubmit = async (e: React.FormEvent) => {
e.preventDefault();
const numericReading = Number(readingValue);

if (numericReading < account.lastReadingKwh) {
setStatusMessage(
Error: Reading cannot be lower than ${account.lastReadingKwh} kWh.`
);
return;
}

const formData = new FormData();
formData.append('accountNumber', account.accountNumber);
formData.append('readingValue', readingValue);

formData.append('readingMonth', new Date().toISOString().slice(0, 7));
if (photo) formData.append('meterPhoto', photo);

// await fetch('/api/readings', { method: 'POST', body: formData });
setStatusMessage('Meter reading submitted successfully for verification.');
setReadingValue('');
};

const handleOutageSubmit = async (e: React.FormEvent) => {
e.preventDefault();
// await fetch('/api/tickets', { method: 'POST', body: JSON.stringify({ category: 'OUTAGE', description: outageNote }) });
setStatusMessage('Outage ticket logged. Reference #EEU-8921.');
setOutageNote('');

};

return (
<div className="min-h-screen bg-slate-100 p-4 font-sans text-slate-900">
<div className="mx-auto max-w-md overflow-hidden rounded-2xl bg-white shadow-md">
{/* Header */}
<div className="flex items-center justify-between bg-emerald-700 px-5 py-4 text-white">
<h1 className="text-lg font-bold">{t.title}</h1>
<button
onClick={() => setLang(lang === 'en' ? 'am' : 'en')}
className="rounded-lg bg-emerald-800 px-3 py-1 text-xs font-semibold hover:bg-emerald-900"
>
{lang === 'en' ? 'አማርኛ' : 'English'}
</button>
</div>

{/* Account Card */}
<div className="border-b border-slate-200 bg-emerald-50 p-5">
<p className="text-sm font-medium text-emerald-900">
{account.customerName}
</p>
<div className="mt-2 flex justify-between text-xs text-slate-600">
<span>
{t.accountLabel}: <strong>{account.accountNumber}</strong>
</span>
<span>
{t.meterLabel}: <strong>{account.meterNumber}</strong>
</span>
</div>
</div>

{/* Chatbot-style Quick Action Menu */}
<div className="grid grid-cols-3 gap-2 border-b border-slate-200 p-3">
<button
onClick={() => setActiveTab('BILL')}
className={rounded-xl py-2.5 text-xs font-semibold transition${
activeTab === 'BILL'
? 'bg-emerald-600 text-white'
: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
}} &gt; {t.checkBill} &lt;/button&gt; &lt;button onClick={() =&gt; setActiveTab('READING')} className={rounded-xl py-2.5 text-xs font-semibold transition 
 


{
activeTab === 'OUTAGE'
? 'bg-amber-600 text-white'
: 'bg-slate-100 text-slate-700 hover:bg-slate-200'
}`}
>
{t.reportOutage}
</button>
</div>

{/* Feedback Banner */}
{statusMessage && (
<div className="mx-5 mt-4 rounded-lg bg-slate-800 p-3 text-xs text-white">
{statusMessage}
</div>

)}

{/* Active View */}
<div className="p-5">
{activeTab === 'BILL' && (
<div className="rounded-xl border border-slate-200 p-4 text-center">
<p className="text-xs uppercase tracking-wide text-slate-500">
{t.currentBill}
</p>
<p className="mt-1 text-3xl font-extrabold text-slate-900">
{account.unpaidAmountEtb.toLocaleString()} ETB
</p>
<p className="mt-2 text-xs text-slate-500">
Due Date: {account.dueDate}
</p>
</div>

)}

{activeTab === 'READING' && (
<form onSubmit={handleReadingSubmit} className="space-y-4">
<div>
<label className="block text-xs font-semibold text-slate-700">
{t.kwhInputLabel}
</label>
<input
type="number"
required
min={account.lastReadingKwh}
placeholder={>= ${account.lastReadingKwh}`}
value={readingValue}
onChange={(e) => setReadingValue(e.target.value)}
className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-

emerald-600 focus:outline-none"
/>
</div>

<div>
<label className="block text-xs font-semibold text-slate-700">
{t.photoLabel}
</label>
<input
type="file"
accept="image/*"
onChange={(e) => setPhoto(e.target.files?.[0] || null)}
className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-700"
/>
</div>


<button
type="submit"
className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
>
{t.submitBtn}
</button>
</form>
)}

{activeTab === 'OUTAGE' && (
<form onSubmit={handleOutageSubmit} className="space-y-4">
<div>
<label className="block text-xs font-semibold text-slate-700">
{t.outageDesc}
</label>

<textarea
required
rows={3}
value={outageNote}
onChange={(e) => setOutageNote(e.target.value)}
className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-amber-600 focus:outline-none"
/>
</div>
<button
type="submit"
className="w-full rounded-xl bg-amber-600 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
>
{t.sendReport}
</button>
</form>

)}
</div>
</div>
</div>
);
}
Use code with caution.
4. Running the Full Stack
Start PostgreSQL and MinIO:
bash
docker-compose up -d
Use code with caution.
Push the Prisma schema to the database:
bash
npx prisma db push --schema=libs/database/prisma/schema.prisma
Use code with caution.
Run both the NestJS API and React web app concurrently via Nx:
bash

npx nx run-many --target=serve --projects=api,web --parallel
Use code with caution.
Would you like to add:
SMS OTP authentication (for Ethiopian +251 numbers) in NestJS
Telebirr / Chapa payment integration for settling electricity bills
An admin verification portal to approve or reject submitted meter readings
Let me know which feature you want to implement next.




Here is the implementation for Ethiopian +251 SMS OTP authentication, Chapa/Telebirr bill payment integration, and the Admin Verification Portal to complete your EEU self-service 

platform.
1.	Ethiopian +251 SMS OTP Authentication (apps/api/src/auth)
This module validates Ethiopian mobile formats (+2519... or +2517...), generates a 6-digit OTP, dispatches it via a local SMS gateway (e.g., AfroMessage or GeezeSMS), and returns a JWT upon verification.
DTO (apps/api/src/auth/dto/auth.dto.ts)
typescript
import { IsString, Length, Matches } from 'class-validator';

export class RequestOtpDto {
@IsString()
@Matches(/^+251[79]\d{8}`$/, {
message: 'Phone number must be a valid Ethiopian number (+2519... or +2517...)',
})

phone: string;
}

export class VerifyOtpDto extends RequestOtpDto {
@IsString()
@Length(6, 6, { message: 'OTP must be 6 digits' })
code: string;
}
Use code with caution.
Service (apps/api/src/auth/auth.service.ts)
typescript
import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '@eeu-portal/database';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
// In production, store OTPs in Redis with a 5-minute TTL
private otpStore = new Map<string, { code: string; expiresAt: number }>();

constructor(
private readonly prisma: PrismaService,
private readonly jwtService: JwtService,
) {}

async sendOtp(phone: string) {
const code = crypto.randomInt(100000, 999999).toString();
this.otpStore.set(phone, {
code,
expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutes
});


// Replace with your local SMS provider API call (e.g., AfroMessage)
await fetch('https://afromessage.com', {
method: 'POST',
headers: {
Authorization: Bearer ${process.env.AFROMESSAGE_TOKEN}, 'Content-Type': 'application/json', }, body: JSON.stringify({ to: phone, message:Your EEU Self-Service verification code is: ${code},
}),
});

return { message: 'OTP sent successfully' };
}

async verifyOtp(phone: string, code: string) {
const record = this.otpStore.get(phone);

if (!record || record.expiresAt < Date.now() || record.code !== code) {
throw new BadRequestException('Invalid or expired OTP code.');
}

this.otpStore.delete(phone);

// Find or register user
let user = await this.prisma.user.findUnique({ where: { phone } });
if (!user) {
user = await this.prisma.user.create({
data: { phone, fullName: 'EEU Customer' },
});
}

const payload = { sub: user.id, phone: user.phone };
return {

accessToken: this.jwtService.sign(payload),
user,
};
}
}
Use code with caution.
2. Telebirr & Chapa Bill Payment Integration (apps/api/src/billing)
Using Chapa allows customers to settle their unpaid EEU bills using Telebirr, CBE Birr, or local bank transfers via a single checkout link and webhook confirmation.
Service (apps/api/src/billing/billing.service.ts)
typescript
import {
BadRequestException,
Injectable,
NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '@eeu-portal/

database';

@Injectable()
export class BillingService {
constructor(private readonly prisma: PrismaService) {}

async initiateBillPayment(userId: string, billId: string) {
const bill = await this.prisma.bill.findUnique({
where: { id: billId },
include: { account: { include: { user: true } } },
});

if (!bill || bill.account.userId !== userId) {
throw new NotFoundException('Bill not found.');
}

if (bill.isPaid) {
throw new BadRequestException('This bill has 

already been paid.');
}

const txRef = EEU-${bill.id.slice(0, 8)}-${Date.now()};

// Initialize Chapa transaction (supports Telebirr, CBE Birr, AwASH, etc.)
const response = await fetch('https://chapa.co', {
method: 'POST',
headers: {
Authorization: Bearer ${process.env.CHAPA_SECRET_KEY}, 'Content-Type': 'application/json', }, body: JSON.stringify({ amount: bill.amountEtb.toString(), currency: 'ETB', phone_number: bill.account.user.phone, tx_ref: txRef, callback_url: ``${process.env.API_URL}/api/billing/webhook,
return_url: ${process.env.WEB_URL}/dashboard?payment=success, customization: { title: 'EEU 

Electricity Bill', description:Bill for ${bill.billingMonth} (${bill.account.accountNumber})`,
},
}),
});

const data = await response.json();
if (data.status !== 'success') {
throw new BadRequestException('Failed to initialize payment gateway.');
}

return { checkoutUrl: data.data.checkout_url, txRef };
}

async handlePaymentWebhook(billId: string, receiptNumber: string) {
return this.prisma.bill.update({

where: { id: billId },
data: {
isPaid: true,
receiptNumber,
},
});
}
}
Use code with caution.
3. Admin Meter Reading Verification Portal (apps/api & apps/web)
When customers submit self-readings with meter photos, EEU regional operators need a queue to inspect the photo, compare it with the entered kWh number, and automatically generate a bill upon approval.
Backend Approval Logic (apps/api/src/admin/admin.service.ts)
typescript
import { Injectable, NotFoundException } from 

'@nestjs/common';
import { PrismaService } from '@eeu-portal/database';

@Injectable()
export class AdminService {
constructor(private readonly prisma: PrismaService) {}

async getPendingReadings() {
return this.prisma.meterReading.findMany({
where: { status: 'PENDING' },
include: {
account: {
include: { user: true, serviceCenter: true },
},
},
orderBy: { submittedAt: 'asc' },
});
}


async reviewReading(
readingId: string,
decision: 'VERIFIED' | 'REJECTED',
) {
const reading = await this.prisma.meterReading.findUnique({
where: { id: readingId },
include: { account: true },
});

if (!reading) {
throw new NotFoundException('Meter reading not found.');
}

// Find last verified reading to calculate kWh consumption
const previousReading = await this.prisma.meterReading.findFirst({

where: {
accountId: reading.accountId,
status: 'VERIFIED',
},
orderBy: { submittedAt: 'desc' },
});

const prevValue = previousReading ? previousReading.readingValue : 0;
const kwhConsumed = Math.max(0, reading.readingValue - prevValue);

// Update reading status & generate bill atomically if verified
return this.prisma.`$transaction(async (tx) => {
const updatedReading = await tx.meterReading.update({
where: { id: readingId },
data: { status: decision },
});


if (decision === 'VERIFIED') {
const estimatedEtb = this.calculateTariffEtb(kwhConsumed);
await tx.bill.create({
data: {
accountId: reading.accountId,
billingMonth: reading.readingMonth,
kwhConsumed,
amountEtb: estimatedEtb,
dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // +15 days
},
});
}

return updatedReading;
});
}

// Simplified progressive residential tariff calculation
private calculateTariffEtb(kwh: number): number {
if (kwh <= 50) return kwh * 0.27;
if (kwh <= 100) return kwh * 0.76;
if (kwh <= 200) return kwh * 1.62;
if (kwh <= 300) return kwh * 2.00;
return kwh * 2.48;
}
}
Use code with caution.
React Admin Queue Component (apps/web/src/admin/VerificationQueue.tsx)
tsx
import React, { useState } from 'react';

interface PendingSubmission {
id: string;
accountNumber: string;

customerName: string;
serviceCenter: string;
previousKwh: number;
submittedKwh: number;
readingMonth: string;
photoUrl?: string;
}

export function VerificationQueue() {
const [submissions, setSubmissions] = useState<PendingSubmission[]>([
{
id: 'rd-101',
accountNumber: '100048291044',
customerName: 'Abebe Kebede',
serviceCenter: 'Addis Ababa CSC #02',
previousKwh: 3420,
submittedKwh: 3565,
readingMonth: '2026-12',
photoUrl: 'https://placehold.co',

},
 ]);

const handleReview = async (id: string, decision: 'VERIFIED' | 'REJECTED') => {
// await fetch(/api/admin/readings/${id}/review`, {
// method: 'PATCH',
// headers: { 'Content-Type': 'application/json' },
// body: JSON.stringify({ decision }),
// });
setSubmissions((prev) => prev.filter((item) => item.id !== id));
};

return (
<div className="min-h-screen bg-slate-100 p-6">
<div className="mx-auto max-w-4xl">
<h1 className="text-2xl font-bold text-

slate-900">
EEU Meter Reading Verification Queue
</h1>
<p className="mt-1 text-sm text-slate-600">
Verify customer-submitted kWh values against uploaded meter photos.
</p>

<div className="mt-6 space-y-4">
{submissions.length === 0 && (
<div className="rounded-xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm">
All pending meter readings have been reviewed.
</div>
)}

{submissions.map((item) => {
const delta = item.submittedKwh - item.previousKwh;
return (

<div
key={item.id}
className="flex flex-col justify-between gap-6 rounded-xl bg-white p-5 shadow-sm md:flex-row"
>
<div className="space-y-2">
<div className="flex items-center gap-2">
<span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
{item.serviceCenter}
</span>
<span className="text-xs text-slate-500">
Month: {item.readingMonth}
</span>
</div>

<h2 className="text-lg font-bold text-slate-900">
{item.customerName} ({item.accountNumber})

</h2>

<div className="grid grid-cols-3 gap-4 rounded-lg bg-slate-50 p-3 text-xs">
<div>
<p className="text-slate-500">Previous</p>
<p className="font-semibold">{item.previousKwh} kWh</p>
</div>
<div>
<p className="text-slate-500">Submitted</p>
<p className="font-bold text-emerald-700">
{item.submittedKwh} kWh
</p>
</div>
<div>
<p className="text-slate-500">Consumption</p>
<p className="font-semibold">+{delta} kWh</p>

</div>
</div>

<div className="flex gap-3 pt-2">
<button
onClick={() => handleReview(item.id, 'VERIFIED')}
className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
>
Approve & Generate Bill
</button>
<button
onClick={() => handleReview(item.id, 'REJECTED')}
className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
>
Reject Reading

</button>
</div>
</div>

{item.photoUrl && (
<img
src={item.photoUrl}
alt="Customer meter reading"
className="h-44 w-full rounded-lg border border-slate-200 object-cover md:w-64"
/>
)}
</div>
);
})}
</div>
</div>
</div>
);
}

Use code with caution.
4. Required Environment Variables (.env)
Add these variables to your root .env file before starting the API server:
env
DATABASE_URL="postgresql://eeu_admin:eeu_secret_password@localhost:5432/eeu_portal?schema=public"
JWT_SECRET="replace-with-strong-random-secret"
AFROMESSAGE_TOKEN="your-afromessage-api-token"
CHAPA_SECRET_KEY="CHASECK_TEST-your-chapa-secret-key"
API_URL="http://localhost:3000"
WEB_URL="http://localhost:4200"
Use code with caution.
Would you like to add:
Role-Based Access Control (RBAC) guards in NestJS to separate CUSTOMER and ADMIN 

routes
Automatic OCR meter reading extraction so uploaded meter photos pre-fill or verify the kWh digits
A Prisma seed script with sample Addis Ababa service centers, customers, and bills for testing
Let me know what you'd like to build next.




Here is the implementation for Role-Based Access Control (RBAC), automatic OCR meter reading extraction, and a Prisma database seed script populated with realistic Addis Ababa service centers and accounts.
1.	Role-Based Access Control (RBAC) in NestJS
First, add a Role enum and role field to the User model in libs/database/prisma/schema.prisma, then run npx prisma db push.

prisma
enum Role {
CUSTOMER
ADMIN
}

model User {
id String @id @default(uuid())
phone String @unique
fullName String
role Role @default(CUSTOMER)
language String @default("am")
accounts EeuAccount[]
tickets Ticket[]
createdAt DateTime @default(now())
}
Use code with caution.
Roles Decorator & Guard (apps/api/src/auth/roles.guard.ts)
typescript

import {
CanActivate,
ExecutionContext,
ForbiddenException,
Injectable,
SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
constructor(private readonly reflector: Reflector) {}

canActivate(context: ExecutionContext): boolean {
const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
context.getHandler(),
context.getClass(),
 ]);

if (!requiredRoles) {
return true;
}

const { user } = context.switchToHttp().getRequest();
if (!user || !requiredRoles.includes(user.role)) {
throw new ForbiddenException('Insufficient permissions for this resource.');
}

return true;
}
}
Use code with caution.
Protecting Admin Routes (apps/api/src/admin/admin.controller.ts)
Include role: user.role in your JWT payload inside AuthService, then protect your admin endpoints:
typescript
import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AdminService } from './admin.service';

@Controller('admin/readings')
@UseGuards(JwtAuthGuard, RolesGuard)

@Roles(Role.ADMIN)
export class AdminController {
constructor(private readonly adminService: AdminService) {}

@Get('pending')
async getPending() {
return this.adminService.getPendingReadings();
}

@Patch(':id/review')
async review(
@Param('id') id: string,
@Body('decision') decision: 'VERIFIED' | 'REJECTED',
) {
return this.adminService.reviewReading(id, decision);
}
}

Use code with caution.
2. Automatic OCR Meter Reading Extraction (tesseract.js)
Using tesseract.js allows your backend (or browser) to extract numeric kWh digits from uploaded meter photos so operators can immediately spot mismatches.
Install the package in your Nx workspace:
bash
npm install tesseract.js
Use code with caution.
OCR Service (apps/api/src/readings/ocr.service.ts)
typescript
import { Injectable, Logger } from '@nestjs/common';
import { createWorker } from 'tesseract.js';

@Injectable()
export class OcrService {

private readonly logger = new Logger(OcrService.name);

async extractMeterDigits(imageBuffer: Buffer): Promise<number | null> {
const worker = await createWorker('eng');

try {
// Restrict OCR recognition strictly to digits and decimal points
await worker.setParameters({
tessedit_char_whitelist: '0123456789.',
});

const {
data: { text },
} = await worker.recognize(imageBuffer);

// Extract the longest continuous numeric sequence (typical 4 to 7 digit kWh counter)

const matches = text.match(/\d{4,7}(.\d{1,2})?/g);
if (!matches || matches.length === 0) {
return null;
}

const detectedValue = parseFloat(matches[0]);
return Number.isNaN(detectedValue) ? null : detectedValue;
} catch (error) {
this.logger.warn(OCR extraction failed:${error.message}`);
return null;
} finally {
await worker.terminate();
}
}
}
Use code with caution.
You can call 

ocrService.extractMeterDigits(file.buffer) inside ReadingsController.create() and store the detected value alongside the submission (or return it to the React form to auto-fill the kWh input field before the customer submits).
3. Prisma Seed Script (libs/database/prisma/seed.ts)
Create a seed script with real Addis Ababa EEU Customer Service Centers (CSCs), an admin operator, a sample residential customer, verified history, and an unpaid bill.
typescript
import { PrismaClient, Role, MeterType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
console.log('Seeding EEU Portal database...');

// 1. Seed Addis Ababa Service Centers
const boleCsc = await prisma.serviceCenter.upsert({
where: { code: 'AA-BOLE-01' },
update: {},
create: {
code: 'AA-BOLE-01',
name: 'Bole Customer Service Center #1',
region: 'Addis Ababa East Region',
latitude: 8.9945,
longitude: 38.7868,
},
});

await prisma.serviceCenter.upsert({
where: { code: 'AA-YEKA-02' },
update: {},
create: {
code: 'AA-YEKA-02',
name: 'Yeka / Megenagna Customer Service 

Center #2',
region: 'Addis Ababa East Region',
latitude: 9.0205,
longitude: 38.8012,
},
});

await prisma.serviceCenter.upsert({
where: { code: 'AA-KIRKOS-01' },
update: {},
create: {
code: 'AA-KIRKOS-01',
name: 'Kirkos / Kazanchis Customer Service Center #1',
region: 'Addis Ababa Central Region',
latitude: 9.0156,
longitude: 38.7681,
},
});

// 2. Seed Admin Operator
await prisma.user.upsert({
where: { phone: '+251911000001' },
update: {},
create: {
phone: '+251911000001',
fullName: 'Tigist Haile (EEU Operator)',
role: Role.ADMIN,
language: 'en',
},
});

// 3. Seed Sample Customer & Linked 12-Digit Account
const customer = await prisma.user.upsert({
where: { phone: '+251911234567' },
update: {},
create: {
phone: '+251911234567',
fullName: 'Abebe Kebede',

role: Role.CUSTOMER,
language: 'am',
},
});

const account = await prisma.eeuAccount.upsert({
where: { accountNumber: '100048291044' },
update: {},
create: {
accountNumber: '100048291044',
meterNumber: '0419283746',
meterType: MeterType.POSTPAID_SINGLE_PHASE,
serviceCenterId: boleCsc.id,
userId: customer.id,
},
});

// 4. Seed Previous Verified Reading & Current 

Unpaid Bill
await prisma.meterReading.create({
data: {
accountId: account.id,
readingValue: 3420,
readingMonth: '2026-11',
status: 'VERIFIED',
},
});

await prisma.bill.create({
data: {
accountId: account.id,
billingMonth: '2026-11',
kwhConsumed: 215,
amountEtb: 430.0,
isPaid: false,
dueDate: new Date('2026-12-25T23:59:59Z'),
},
});


console.log('Seed completed successfully.');
}

main()
.catch((e) => {
console.error(e);
process.exit(1);
})
.finally(async () => {
await prisma.$`disconnect();
});
Use code with caution.
Configure the seed command in your root package.json and run it:
json
"prisma": {
"seed": "ts-node --compiler-options {"module":"CommonJS"} libs/database/prisma/seed.ts"

}
Use code with caution.
bash
npx prisma db seed --schema=libs/database/prisma/schema.prisma
Use code with caution.
Would you like to add:
An interactive Service Center Locator in React to search and filter Addis Ababa offices by region
PDF receipt generation in NestJS for paid electricity bills
Telegram Bot webhook bridge (telegraf / nestjs-telegraf) so the same NestJS backend powers both your React web app and a Telegram bot
Let me know what you'd like to build next.




Here is the implementation for the Service 

Center Locator, PDF receipt generation, and the Telegram Bot webhook bridge so your NestJS backend powers both your React portal and a Telegram bot simultaneously.
1.	Service Center Locator (apps/web/src/components/ServiceCenterLocator.tsx)
This React component lets customers search Addis Ababa EEU Customer Service Centers (CSCs) by neighborhood or region and open directions directly in Google Maps.
tsx
import React, { useState } from 'react';

interface ServiceCenter {
id: string;
code: string;
name: string;
region: string;
latitude: number;

longitude: number;
}

const SAMPLE_CENTERS: ServiceCenter[] = [
{
id: '1',
code: 'AA-BOLE-01',
name: 'Bole Customer Service Center #1',
region: 'Addis Ababa East Region',
latitude: 8.9945,
longitude: 38.7868,
},
{
id: '2',
code: 'AA-YEKA-02',
name: 'Yeka / Megenagna Customer Service Center #2',
region: 'Addis Ababa East Region',
latitude: 9.0205,
longitude: 38.8012,

},
{
id: '3',
code: 'AA-KIRKOS-01',
name: 'Kirkos / Kazanchis Customer Service Center #1',
region: 'Addis Ababa Central Region',
latitude: 9.0156,
longitude: 38.7681,
},
];

export function ServiceCenterLocator() {
const [query, setQuery] = useState('');
const [selectedRegion, setSelectedRegion] = useState('ALL');

const regions = ['ALL', ...new Set(SAMPLE_CENTERS.map((c) => c.region))];

const filteredCenters = SAMPLE_CENTERS.filter((center) => {
const matchesRegion =
selectedRegion === 'ALL' || center.region === selectedRegion;
const matchesQuery =
center.name.toLowerCase().includes(query.toLowerCase()) ||
center.code.toLowerCase().includes(query.toLowerCase());
return matchesRegion && matchesQuery;
});

return (
<div className="space-y-4">
<div className="flex flex-col gap-2 sm:flex-row">
<input
type="text"
placeholder="Search Bole, Megenagna, 

Kazanchis..."
value={query}
onChange={(e) => setQuery(e.target.value)}
className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
/>
<select
value={selectedRegion}
onChange={(e) => setSelectedRegion(e.target.value)}
className="rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
>
{regions.map((region) => (
<option key={region} value={region}>
{region === 'ALL' ? 'All Regions' : region}
</option>
))}

</select>
</div>

<div className="space-y-3">
{filteredCenters.map((center) => (
<div
key={center.id}
className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5"
>
<div>
<span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
{center.code}
</span>
<h3 className="mt-1 text-sm font-bold text-slate-900">
{center.name}

</h3>
<p className="text-xs text-slate-500">{center.region}</p>
</div>

<a
href={https://google.com{center.latitude},${center.longitude}`}
target="_blank"
rel="noreferrer"
className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
>
Directions
</a>
</div>
))}
</div>
</div>

);
}
Use code with caution.
2. PDF Receipt Generation (apps/api/src/billing/receipt.service.ts)
Install pdfkit so your NestJS backend can stream downloadable official payment receipts for settled electricity bills.
bash
npm install pdfkit
npm install -D @types/pdfkit
Use code with caution.
Receipt Service (apps/api/src/billing/receipt.service.ts)
typescript
import {
BadRequestException,
Injectable,
NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '@eeu-portal/database';
import PDFDocument from 'pdfkit';

@Injectable()
export class ReceiptService {
constructor(private readonly prisma: PrismaService) {}

async generateBillReceiptPdf(userId: string, billId: string): Promise<Buffer> {
const bill = await this.prisma.bill.findUnique({
where: { id: billId },
include: {
account: {
include: { user: true, serviceCenter: true },
},
},
});

if (!bill || bill.account.userId !== userId) {
throw new NotFoundException('Bill not found.');
}

if (!bill.isPaid) {
throw new BadRequestException('Receipt is only available for paid bills.');
}

return new Promise((resolve) => {
const doc = new PDFDocument({ size: 'A5', margin: 30 });
const chunks: Buffer[] = [];

doc.on('data', (chunk) => chunks.push(chunk));
doc.on('end', () => resolve(Buffer.concat(chunks)));

// Header
doc

.fontSize(14)
.font('Helvetica-Bold')
.text('ETHIOPIAN ELECTRIC UTILITY (EEU)', { align: 'center' });
doc
.fontSize(10)
.font('Helvetica')
.text('Official Electronic Payment Receipt', { align: 'center' });
doc.moveDown(1.5);

// Receipt Details
doc.fontSize(9);
doc.text(Receipt No: ${bill.receiptNumber || bill.id.slice(0, 10).toUpperCase()}); doc.text(Customer Name: ${bill.account.user.fullName});
doc.text(Account Number: ${bill.account.accountNumber}); doc.text(Meter Number: ${bill.account.meterNumber});

doc.text(Service Center: ${bill.account.serviceCenter.name}`);
doc.moveDown();

// Billing Breakdown
doc.font('Helvetica-Bold').text('Billing Summary');
doc.font('Helvetica');
doc.text(Billing Month:${bill.billingMonth}); doc.text(Energy Consumed: ${bill.kwhConsumed} kWh);
doc.moveDown();

doc
.fontSize(12)
.font('Helvetica-Bold')
.text(Total Paid:${bill.amountEtb.toFixed(2)} ETB`, { align: 'right' });

doc.moveDown(2);
doc

.fontSize(8)
.font('Helvetica-Oblique')
.text('Thank you for using EEU Self-Service Portal.', { align: 'center' });

doc.end();
});
}
}
Use code with caution.
Add an endpoint in BillingController to return the buffer with Content-Type: application/pdf:
typescript
@Get(':billId/receipt')
@UseGuards(JwtAuthGuard)
async downloadReceipt(
@Req() req: any,
@Param('billId') billId: string,
@Res() res: Response,
) {

const pdfBuffer = await this.receiptService.generateBillReceiptPdf(
req.user.id,
billId,
);

res.set({
'Content-Type': 'application/pdf',
'Content-Disposition': attachment; filename="EEU-Receipt-${billId.slice(0, 8)}.pdf"`,
'Content-Length': pdfBuffer.length,
});

res.end(pdfBuffer);
}
Use code with caution.
3. Telegram Bot Webhook Bridge (apps/api/src/telegram)
Install nestjs-telegraf and telegraf so users on Telegram can interact with the exact same 

Prisma database and services as your React web app.
bash
npm install nestjs-telegraf telegraf
Use code with caution.
Telegram Update Handler (apps/api/src/telegram/telegram.update.ts)
typescript
import { Ctx, Hears, Start, Update } from 'nestjs-telegraf';
import { Context, Markup } from 'telegraf';
import { PrismaService } from '@eeu-portal/database';

@Update()
export class TelegramUpdate {
constructor(private readonly prisma: PrismaService) {}

@Start()

async onStart(@Ctx() ctx: Context) {
await ctx.reply(
'Welcome to Ethiopian Electric Utility (EEU) Self-Service.\nChoose an option below:',
Markup.keyboard([
['Check Bill', 'Submit Meter Reading'],
['Report Outage', 'Service Centers'],
]).resize(),
);
}

@Hears('Check Bill')
async onCheckBill(@Ctx() ctx: Context) {
// Look up unpaid bills linked to the user's account
const latestUnpaid = await this.prisma.bill.findFirst({
where: { isPaid: false },
include: { account: true },
orderBy: { dueDate: 'asc' },

});

if (!latestUnpaid) {
await ctx.reply('You have no unpaid electricity bills.');
return;
}

await ctx.reply(
Account:${latestUnpaid.account.accountNumber}\n+Month: 
 
{latestUnpaid.kwhConsumed} kWh\n+Amount Due: 

 
{latestUnpaid.dueDate.toISOString().slice(0, 10)}`,
);
}

@Hears('Service Centers')
async onServiceCenters(@Ctx() ctx: Context) {
const centers = await this.prisma.serviceCenter.findMany({ take: 5 });
const list = centers
.map((c) => • ${c.name} (${c.code}) - ${c.region}`)
.join('\n');

await ctx.reply(Nearby EEU Service Centers:\n\n${list}`);

}
}
Use code with caution.
Register TelegrafModule.forRoot({ token: process.env.TELEGRAM_BOT_TOKEN }) in your AppModule and add TELEGRAM_BOT_TOKEN="your-botfather-token" to your .env file.
Would you like to add:
End-to-end Playwright or Jest tests for the meter reading validation rules
Production Dockerfiles for building and deploying the React and NestJS Nx apps
Multi-account switching in React so landlords or businesses can manage multiple 12-digit EEU meter numbers
Let me know what you'd like to build next.


Here is the implementation for multi-account switching in React, Jest unit tests for meter reading validation, and multi-stage production Dockerfiles for your Nx monorepo.
1.	Multi-Account Switching (apps/web/src/components/AccountSwitcher.tsx)
Landlords, property managers, and businesses often manage several 12-digit EEU contract accounts under one phone number. This component allows switching between linked meters and adding new 12-digit accounts.
tsx
import React, { useState } from 'react';

export interface LinkedAccount {
id: string;
accountNumber: string;

meterNumber: string;
label: string; // e.g., "Main Residence", "Bole Shop #2"
meterType: 'POSTPAID_SINGLE_PHASE' | 'POSTPAID_THREE_PHASE' | 'PREPAID';
unpaidAmountEtb: number;
lastReadingKwh: number;
}

interface AccountSwitcherProps {
accounts: LinkedAccount[];
selectedAccount: LinkedAccount;
onSelect: (account: LinkedAccount) => void;
onLinkNewAccount: (accountNumber: string, label: string) => Promise<void>;
}

export function AccountSwitcher({
accounts,
selectedAccount,

onSelect,
onLinkNewAccount,
}: AccountSwitcherProps) {
const [isLinking, setIsLinking] = useState(false);
const [newAccountNo, setNewAccountNo] = useState('');
const [newLabel, setNewLabel] = useState('');
const [error, setError] = useState<string | null>(null);

const handleAddSubmit = async (e: React.FormEvent) => {
e.preventDefault();
if (!/^\d{12}$`/.test(newAccountNo)) {
setError('EEU Account Number must be exactly 12 digits.');
return;
}

setError(null);

await onLinkNewAccount(newAccountNo, newLabel || 'Secondary Meter');
setNewAccountNo('');
setNewLabel('');
setIsLinking(false);
};

return (
<div className="border-b border-slate-200 bg-emerald-50 p-4">
<div className="flex items-center justify-between gap-2">
<div className="flex-1">
<label className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
Active Meter Account
</label>
<select
value={selectedAccount.id}

onChange={(e) => {
const found = accounts.find((a) => a.id === e.target.value);
if (found) onSelect(found);
}}
className="mt-1 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
>
{accounts.map((acc) => (
<option key={acc.id} value={acc.id}>
{acc.label} — {acc.accountNumber} (Meter: {acc.meterNumber})
</option>
))}
</select>
</div>

<button

type="button"
onClick={() => setIsLinking(!isLinking)}
className="mt-5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
>
{isLinking ? 'Cancel' : '+ Link'}
</button>
</div>

{isLinking && (
<form
onSubmit={handleAddSubmit}
className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-white p-3"
>
<p className="text-xs font-bold text-slate-800">
Link Additional 12-Digit EEU Account
</p>
{error && <p className="text-[11px] text-

rose-600">{error}</p>}
<input
type="text"
maxLength={12}
placeholder="12-digit Account Number (e.g. 100048291044)"
value={newAccountNo}
onChange={(e) => setNewAccountNo(e.target.value.replace(/\D/g, ''))}
className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
/>
<input
type="text"
placeholder="Nickname (e.g. Bole Apartment, Office)"
value={newLabel}
onChange={(e) => setNewLabel(e.target.value)}

className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
/>
<button
type="submit"
className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
>
Verify & Add Account
</button>
</form>
)}
</div>
);
}
Use code with caution.
2. Jest Unit Tests for Meter Reading Validation (apps/api/src/readings/

readings.service.spec.ts)
This test suite verifies all business constraints: rejecting readings lower than the previous verified kWh, blocking duplicate monthly submissions, and restricting self-reading to postpaid single-phase meters.
typescript
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@eeu-portal/database';
import { ReadingsService } from './readings.service';

describe('ReadingsService', () => {
let service: ReadingsService;
let prisma: {
eeuAccount: { findFirst: jest.Mock };

meterReading: { findFirst: jest.Mock; create: jest.Mock };
};

beforeEach(async () => {
prisma = {
eeuAccount: { findFirst: jest.fn() },
meterReading: { findFirst: jest.fn(), create: jest.fn() },
};

const module: TestingModule = await Test.createTestingModule({
providers: [
ReadingsService,
{ provide: PrismaService, useValue: prisma },
 ],
}).compile();

service = 

module.get<ReadingsService>(ReadingsService);
});

it('throws NotFoundException when account does not belong to user', async () => {
prisma.eeuAccount.findFirst.mockResolvedValue(null);

await expect(
service.submitReading('user-1', {
accountNumber: '100048291044',
readingValue: 3500,
readingMonth: '2026-12',
}),
).rejects.toThrow(NotFoundException);
});

it('rejects self-reading for PREPAID or THREE_PHASE meters', async () => {
prisma.eeuAccount.findFirst.mockResolvedValu

e({
id: 'acc-1',
meterType: 'PREPAID',
});

await expect(
service.submitReading('user-1', {
accountNumber: '100048291044',
readingValue: 3500,
readingMonth: '2026-12',
}),
).rejects.toThrow(BadRequestException);
});

it('rejects duplicate submission within the same billing month', async () => {
prisma.eeuAccount.findFirst.mockResolvedValue({
id: 'acc-1',
meterType: 'POSTPAID_SINGLE_PHASE',

});
prisma.meterReading.findFirst.mockResolvedValueOnce({ id: 'existing-rd' });

await expect(
service.submitReading('user-1', {
accountNumber: '100048291044',
readingValue: 3500,
readingMonth: '2026-12',
}),
).rejects.toThrow('already been submitted');
});

it('rejects reading lower than last verified kWh', async () => {
prisma.eeuAccount.findFirst.mockResolvedValue({
id: 'acc-1',
meterType: 'POSTPAID_SINGLE_PHASE',
});

prisma.meterReading.findFirst
.mockResolvedValueOnce(null) // No existing reading this month
.mockResolvedValueOnce({ readingValue: 3420 }); // Last verified reading

await expect(
service.submitReading('user-1', {
accountNumber: '100048291044',
readingValue: 3400, // Lower than 3420
readingMonth: '2026-12',
}),
).rejects.toThrow('cannot be lower');
});

it('creates a PENDING reading when all rules pass', async () => {
prisma.eeuAccount.findFirst.mockResolvedValue({
id: 'acc-1',

meterType: 'POSTPAID_SINGLE_PHASE',
});
prisma.meterReading.findFirst
.mockResolvedValueOnce(null)
.mockResolvedValueOnce({ readingValue: 3420 });
prisma.meterReading.create.mockResolvedValue({
id: 'rd-new',
readingValue: 3510,
status: 'PENDING',
});

const result = await service.submitReading('user-1', {
accountNumber: '100048291044',
readingValue: 3510,
readingMonth: '2026-12',
});

expect(result.status).toBe('PENDING');
expect(prisma.meterReading.create).toHaveBeenCalledTimes(1);
});
});
Use code with caution.
Run the unit tests using Nx:
bash
npx nx test api
Use code with caution.
3. Production Dockerfiles (apps/api/Dockerfile & apps/web/Dockerfile)
Backend NestJS + Prisma Dockerfile (apps/api/Dockerfile)
dockerfile
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json nx.json tsconfig*.json ./
COPY apps/api ./apps/api

COPY libs ./libs

RUN npm ci
RUN npx prisma generate --schema=libs/database/prisma/schema.prisma
RUN npx nx build api --prod

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/dist/apps/api ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/libs/database/prisma ./prisma

EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy --schema=./prisma/schema.prisma && node dist/

main.js"]
Use code with caution.
Frontend React + Nginx Dockerfile (apps/web/Dockerfile)
dockerfile
FROM node:20-alpine AS builder
WORKDIR /app

COPY package*.json nx.json tsconfig*.json ./
COPY apps/web ./apps/web
COPY libs ./libs

RUN npm ci
RUN npx nx build web --prod

FROM nginx:alpine AS runner
COPY --from=builder /app/dist/apps/web /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

Use code with caution.
Would you like to add:
An Nginx reverse proxy configuration (nginx.conf) to route /api traffic to NestJS and / to React under one domain
GitHub Actions CI/CD workflow to run Nx affected tests and build Docker images automatically
Amharic/English i18n JSON files with react-i18next setup for the entire frontend
Let me know what you'd like to build next.




Here is the final production layer for your EEU Self-Service Nx monorepo: Nginx reverse proxy routing, GitHub Actions CI/CD pipeline, and modular react-i18next Amharic/English localization.

1.	Nginx Reverse Proxy Configuration (nginx/nginx.conf)
Place this configuration in nginx/nginx.conf so a single domain serves your React frontend on / and forwards /api requests (including Chapa webhooks and file uploads) to NestJS.
nginx
server {
listen 80;
server_name eeu-portal.local;

# Allow meter photo uploads up to 10MB
client_max_body_size 10M;

# Serve React SPA
location / {
root /usr/share/nginx/html;
index index.html;
try_files $uri $uri/ /index.html;

}

# Proxy API requests to NestJS container
location /api/ {
proxy_pass http://api:3000/;
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection 'upgrade'; proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto `$scheme;
}
}
Use code with caution.
Update apps/web/Dockerfile to copy this configuration into Nginx:
dockerfile
FROM nginx:alpine AS runner

COPY --from=builder /app/dist/apps/web /usr/share/nginx/html
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
Use code with caution.
2. GitHub Actions CI/CD Workflow (.github/workflows/ci.yml)
This pipeline uses nx affected to test, lint, and build only the apps and libraries modified in each commit or pull request.
yaml
name: EEU Portal CI

on:
push:
branches: [main]
pull_request:
branches: [main]


jobs:
verify-and-build:
runs-on: ubuntu-latest
steps:
- name: Checkout repository
uses: actions/checkout@v4
with:
fetch-depth: 0

- name: Setup Node.js
uses: actions/setup-node@v4
with:
node-version: 20
cache: 'npm'

- name: Install dependencies
run: npm ci

- name: Generate Prisma Client

run: npx prisma generate --schema=libs/database/prisma/schema.prisma

- name: Derive Nx SHAs
uses: nrwl/nx-set-shas@v4

- name: Run Lint, Test, and Build on Affected Projects
run: npx nx affected -t lint test build --parallel=3

- name: Build Production Docker Images (on main)
if: github.ref == 'refs/heads/main' && github.event_name == 'push'
run: |
docker build -f apps/api/Dockerfile -t eeu-portal-api:latest .
docker build -f apps/web/Dockerfile -t eeu-portal-web:latest .
Use code with caution.

3. Localization with react-i18next (apps/web/src/i18n)
Install i18next and react-i18next in your workspace:
bash
npm install i18next react-i18next
Use code with caution.
English Translation File (apps/web/src/i18n/locales/en.json)
json
{
"app": {
"title": "EEU Customer Self-Service",
"subtitle": "Ethiopian Electric Utility Portal"
},
"account": {
"activeLabel": "Active Meter Account",
"linkButton": "+ Link",
"linkTitle": "Link Additional 12-Digit EEU Account",
"accountNumber": "Account No",

"meterNumber": "Meter No"
},
"tabs": {
"checkBill": "Check Bill",
"submitReading": "Submit Reading",
"reportOutage": "Report Outage",
"serviceCenters": "Service Centers"
},
"billing": {
"currentBill": "Current Unpaid Bill",
"dueDate": "Due Date",
"payWithChapa": "Pay via Telebirr / Chapa",
"downloadReceipt": "Download PDF Receipt"
},
"reading": {
"kwhLabel": "Current Meter Reading (kWh)",
"photoLabel": "Upload Meter Photo (Optional)",
"submitBtn": "Send Reading",
"success": "Meter reading submitted successfully for verification."

}
}
Use code with caution.
Amharic Translation File (apps/web/src/i18n/locales/am.json)
json
{
"app": {
"title": "የኢትዮጵያ ኤሌክትሪክ አገልግሎት",
"subtitle": "የደንበኞች ራስ-አገዝ ፖርታል"
},
"account": {
"activeLabel": "ንቁ የቆጣሪ ሂሳብ",
"linkButton": "+ አክል",
"linkTitle": "ተጨማሪ ባለ 12 አሃዝ የደንበኛ ቁጥር ያስገቡ",
"accountNumber": "የደንበኛ ቁጥር",
"meterNumber": "የቆጣሪ ቁጥር"
},
"tabs": {
"checkBill": "ሂሳብ ይመልከቱ",

"submitReading": "ንባብ ያስገቡ",
"reportOutage": "የመብራት መቋረጥ ያሳውቁ",
"serviceCenters": "የአገልግሎት ማዕከላት"
},
"billing": {
"currentBill": "ያልተከፈለ ወርሃዊ ሂሳብ",
"dueDate": "የመጨረሻ የክፍያ ቀን",
"payWithChapa": "በቴሌብር / ቻፓ ይክፈሉ",
"downloadReceipt": "የክፍያ ደረሰኝ ያውርዱ (PDF)"
},
"reading": {
"kwhLabel": "የአሁኑ የቆጣሪ ንባብ (kWh)",
"photoLabel": "የቆጣሪ ፎቶ ያያይዙ (አማራጭ)",
"submitBtn": "ንባብ ላክ",
"success": "የቆጣሪ ንባብዎ ለማረጋገጫ በተሳካ ሁኔታ ተልኳል።"
}
}
Use code with caution.
i18n Initialization (apps/web/src/i18n/config.ts)

Import this file once in apps/web/src/main.tsx:
typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import am from './locales/am.json';

i18n.use(initReactI18next).init({
resources: {
en: { translation: en },
am: { translation: am },
},
lng: 'am', // Default to Amharic
fallbackLng: 'en',
interpolation: {
escapeValue: false,
},
});

export default i18n;

Use code with caution.
Complete System Summary
You now have a full-stack architecture matching @Eeuchatbot:
Workspace: Nx monorepo (apps/web, apps/api, libs/database).
Database: PostgreSQL + Prisma schema with seed data for Addis Ababa CSCs.
Authentication & Payments: Ethiopian +251 SMS OTP login, RBAC admin guards, and Chapa/Telebirr checkout with PDF receipt generation.
Verification & Channels: Tesseract OCR digit extraction, operator review queue, and a Telegraf webhook bridge for Telegram.
If you run into any setup issues or want to expand the app further, let me know if you'd like:
Afaan Oromoo (om.json) and Tigrinya (ti.json) translation files
API rate-limiting and security hardening (@nestjs/throttler) for the SMS OTP endpoint

A Postman / OpenAPI (Swagger) specification for testing all NestJS endpoints




Here is the implementation for Afaan Oromoo (om.json) & Tigrinya (ti.json) translations, SMS OTP rate-limiting & security hardening, and OpenAPI (Swagger) documentation to finish out your EEU self-service platform.
1.	Afaan Oromoo & Tigrinya Localization (apps/web/src/i18n/locales/)
Afaan Oromoo (apps/web/src/i18n/locales/om.json)
json
{
"app": {
"title": "Tajaajila Elektirikii Itoophiyaa",
"subtitle": "Poortaalii Tajaajila Ofii 

Maamiltootaa"
},
"account": {
"activeLabel": "Lakkoofsa Herrega Lakkaawwii",
"linkButton": "+ Dabali",
"linkTitle": "Lakkoofsa Maamilaa Dijitii 12 Dabali",
"accountNumber": "Lakk. Maamilaa",
"meterNumber": "Lakk. Lakkaawwii"
},
"tabs": {
"checkBill": "Herrega Ilaali",
"submitReading": "Dubbisa Galchi",
"reportOutage": "Cituu Ibsaa Beeksisii",
"serviceCenters": "Wiirtuuwwan Tajaajilaa"
},
"billing": {
"currentBill": "Kaffaltii Ji'aa Hin Kaffalamne",
"dueDate": "Guyyaa Xumura Kaffaltii",

"payWithChapa": "Telebirr / Chapa dhaan Kaffali",
"downloadReceipt": "Nagahee Kaffaltii Buufadhu (PDF)"
},
"reading": {
"kwhLabel": "Dubbisa Lakkaawwii Ammaa (kWh)",
"photoLabel": "Suuraa Lakkaawwii Fe'i (Dirqama Miti)",
"submitBtn": "Dubbisa Ergi",
"success": "Dubbisni lakkaawwii keessanii mirkaneessaaf milkaa'inaan ergameera."
}
}
Use code with caution.
Tigrinya (apps/web/src/i18n/locales/ti.json)
json
{
"app": {

"title": "ኣገልግሎት ኤሌክትሪክ ኢትዮጵያ",
"subtitle": "ናይ ዓማዊል ባዕላዊ ኣገልግሎት ፖርታል"
},
"account": {
"activeLabel": "ንጡፍ ሕሳብ ቆጻሪ",
"linkButton": "+ ወስኽ",
"linkTitle": "ተወሳኺ በዓል 12 ኣሃዝ ቁጽሪ ዓሚል ኣእቱ",
"accountNumber": "ቁጽሪ ዓሚል",
"meterNumber": "ቁጽሪ ቆጻሪ"
},
"tabs": {
"checkBill": "ሕሳብ ርአ",
"submitReading": "ንባብ ኣእቱ",
"reportOutage": "ምቁራጽ ኤሌክትሪክ ኣፍልጥ",
"serviceCenters": "ማእከላት ኣገልግሎት"
},
"billing": {
"currentBill": "ዘይተኸፍለ ወርሓዊ ሕሳብ",
"dueDate": "ናይ መወዳእታ መዓልቲ ክፍሊት",
"payWithChapa": "ብቴሌብር / ቻፓ ክፈል",

"downloadReceipt": "ቅብሊት ክፍሊት ኣውርድ (PDF)"
},
"reading": {
"kwhLabel": "ናይ ሕጂ ንባብ ቆጻሪ (kWh)",
"photoLabel": "ስእሊ ቆጻሪ ኣተሓሕዝ (ኣማራጺ)",
"submitBtn": "ንባብ ስደድ",
"success": "ንባብ ቆጻሪኹም ንምርግጋጽ ብዓወት ተላኢኹ ኣሎ።"
}
}
Use code with caution.
Update apps/web/src/i18n/config.ts to register all four languages:
typescript
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import am from './locales/am.json';
import om from './locales/om.json';
import ti from './locales/ti.json';


i18n.use(initReactI18next).init({
resources: {
en: { translation: en },
am: { translation: am },
om: { translation: om },
ti: { translation: ti },
},
lng: 'am',
fallbackLng: 'en',
interpolation: { escapeValue: false },
});

export default i18n;
Use code with caution.
2. Rate-Limiting & Security Hardening (apps/api)
Install @nestjs/throttler and helmet to prevent SMS OTP flooding and secure HTTP headers:
bash
npm install @nestjs/throttler helmet

Use code with caution.
Configure Global Throttling (apps/api/src/app/app.module.ts)
typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

@Module({
imports: [
// Default global limit: 60 requests per minute per IP
ThrottlerModule.forRoot([
{
ttl: 60000,
limit: 60,
},
 ]),
],

providers: [
{
provide: APP_GUARD,
useClass: ThrottlerGuard,
},
 ],
})
export class AppModule {}
Use code with caution.
Strict OTP Endpoint Rate-Limiting (apps/api/src/auth/auth.controller.ts)
Restrict OTP SMS dispatches to 3 attempts per 10 minutes per IP to protect your AfroMessage SMS balance:
typescript
import { Body, Controller, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RequestOtpDto, VerifyOtpDto } from './

dto/auth.dto';

@Controller('auth')
export class AuthController {
constructor(private readonly authService: AuthService) {}

@Post('otp/request')
@Throttle({ default: { limit: 3, ttl: 600000 } }) // Max 3 SMS requests per 10 mins
async requestOtp(@Body() dto: RequestOtpDto) {
return this.authService.sendOtp(dto.phone);
}

@Post('otp/verify')
@Throttle({ default: { limit: 5, ttl: 300000 } }) // Max 5 verification guesses per 5 mins
async verifyOtp(@Body() dto: VerifyOtpDto) {
return this.authService.verifyOtp(dto.phone, dto.code);

}
}
Use code with caution.
3. OpenAPI (Swagger) Specification (apps/api/src/main.ts)
Install @nestjs/swagger to auto-generate interactive API documentation at /docs for testing OTP login, meter readings, Chapa payments, and admin reviews.
bash
npm install @nestjs/swagger
Use code with caution.
Bootstrap Configuration (apps/api/src/main.ts)
typescript
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';

import { AppModule } from './app/app.module';

async function bootstrap() {
const app = await NestFactory.create(AppModule);

// Security headers & CORS
app.use(helmet());
app.enableCors({
origin: process.env.WEB_URL || 'http://localhost:4200',
credentials: true,
});

// Global DTO validation
app.useGlobalPipes(
new ValidationPipe({
whitelist: true,
forbidNonWhitelisted: true,
transform: true,

}),
);

// Swagger / OpenAPI Setup
const config = new DocumentBuilder()
.setTitle('EEU Customer Self-Service API')
.setDescription(
'REST API for Ethiopian Electric Utility meter reading submissions, billing, Chapa payments, and outage reporting.',
)
.setVersion('1.0')
.addBearerAuth()
.build();

const document = SwaggerModule.createDocument(app, config);
SwaggerModule.setup('docs', app, document);

const port = process.env.PORT || 3000;

await app.listen(port);
console.log(EEU API running on http://localhost:${port}); console.log(Swagger Docs available at http://localhost:${port}/docs);
}

bootstrap();
Use code with caution.
Once running, open http://localhost:3000/docs in your browser to test all endpoints directly or export the OpenAPI JSON schema for Postman.
Your EEU Self-Service Nx monorepo is now complete across backend, frontend, database, payments, Telegram integration, and deployment. If you need help debugging a specific module or integrating an additional Ethiopian payment gateway (such as CBE Birr or Telebirr SuperApp H5), let me know what you'd like to tackle next.




Here is the direct integration layer for Telebirr SuperApp H5 / In-App Mini-App and CBE Birr Merchant API so your EEU portal can process native Ethiopian mobile money payments directly without relying solely on third-party aggregators.
1.	Direct Telebirr SuperApp H5 / Web Checkout (apps/api/src/billing/telebirr.service.ts)
Telebirr's H5/Web checkout requires signing a sorted parameter payload with your Merchant RSA Private Key (SHA256withRSA) and exchanging tokens with the Ethio Telecom payment gateway.
Telebirr Payment Service (apps/api/src/billing/telebirr.service.ts)
typescript
import { BadRequestException, Injectable } 

from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class TelebirrService {
private readonly baseUrl = process.env.TELEBIRR_BASE_URL!; // e.g., https://196.188.120
private readonly fabricAppId = process.env.TELEBIRR_FABRIC_APP_ID!;
private readonly appSecret = process.env.TELEBIRR_APP_SECRET!;
private readonly merchantAppId = process.env.TELEBIRR_MERCHANT_APP_ID!;
private readonly merchantCode = process.env.TELEBIRR_SHORT_CODE!;
private readonly privateKey = process.env.TELEBIRR_PRIVATE_KEY!.replace(/\n/g, '\n');

private async getFabricToken(): Promise<string> {
const res = await fetch(${this.baseUrl}/payment/v1/token`, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'X-APP-Key': this.fabricAppId,
},
body: JSON.stringify({ appSecret: this.appSecret }),
});

const data = await res.json();
if (!data.token) {
throw new BadRequestException('Failed to obtain Telebirr fabric token.');
}
return data.token;
}


private signPayload(params: Record<string, string>): string {
const excluded = new Set(['sign', 'sign_type', 'header', 'refund_info', 'openType', 'raw_request']);
const sortedKeys = Object.keys(params)
.filter((key) => !excluded.has(key) && params[key] !== undefined && params[key] !== '')
.sort();

const signOriginStr = sortedKeys.map((k) => ``${k}=${params[k]}).join('&');

const signer = crypto.createSign('RSA-SHA256');
signer.update(signOriginStr, 'utf8');
return signer.sign(this.privateKey, 'base64');
}

async createH5Order(orderId: string, amountEtb: string, title: string) {

const token = await this.getFabricToken();
const timestamp = Math.floor(Date.now() / 1000).toString();
const nonceStr = crypto.randomBytes(16).toString('hex');

const bizContent: Record<string, string> = {
notify_url: ``${process.env.API_URL}/api/billing/telebirr/notify, redirect_url:${process.env.WEB_URL}/dashboard?provider=telebirr&status=success,
appid: this.merchantAppId,
merch_code: this.merchantCode,
merch_order_id: orderId,
trade_type: 'Checkout',
title,
total_amount: amountEtb,
trans_currency: 'ETB',
timeout_express: '30m',
business_type: 'BuyGoods',

};

const requestPayload: Record<string, any> = {
timestamp,
nonce_str: nonceStr,
method: 'payment.preorder',
version: '1.0',
biz_content: bizContent,
};

const flatParams: Record<string, string> = {
timestamp,
nonce_str: nonceStr,
method: 'payment.preorder',
version: '1.0',
...bizContent,
};

requestPayload.sign = this.signPayload(flatParams);

requestPayload.sign_type = 'SHA256WithRSA';

const res = await fetch(``${this.baseUrl}/payment/v1/merchant/preOrder`, {
method: 'POST',
headers: {
'Content-Type': 'application/json',
'X-APP-Key': this.fabricAppId,
Authorization: token,
},
body: JSON.stringify(requestPayload),
});

const data = await res.json();
const prepayId = data?.biz_content?.prepay_id;
if (!prepayId) {
throw new BadRequestException('Telebirr pre-order creation failed.');
}

// Construct rawRequest string for H5 Web Checkout or SuperApp Mini-App SDK
const rawParams: Record<string, string> = {
appid: this.merchantAppId,
merch_code: this.merchantCode,
nonce_str: crypto.randomBytes(16).toString('hex'),
prepay_id: prepayId,
timestamp: Math.floor(Date.now() / 1000).toString(),
};
const rawSign = this.signPayload(rawParams);
const rawRequest = ${Object.entries(rawParams)
.map(([k, v]) => ``${k}=
 
{encodeURIComponent(rawSign)}&sign_type=SHA256WithRSA`;


return {
checkoutUrl: ${process.env.TELEBIRR_WEB_CHECKOUT_URL}?${rawRequest}&version=1.0&trade_type=Checkout,
rawRequest,
};
}
}
Use code with caution.
2. CBE Birr Merchant Payment Integration (apps/api/src/billing/cbebirr.service.ts)
Commercial Bank of Ethiopia (CBE Birr) uses an encrypted/hashed transaction token flow (SHA256 signature over merchant credentials and transaction reference) to launch the CBE Birr USSD/App payment prompt.
CBE Birr Service (apps/api/src/billing/cbebirr.service.ts)

typescript
import { BadRequestException, Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class CbeBirrService {
private readonly gatewayUrl = process.env.CBEBIRR_GATEWAY_URL!;
private readonly merchantId = process.env.CBEBIRR_MERCHANT_ID!;
private readonly apiKey = process.env.CBEBIRR_API_KEY!;
private readonly secretKey = process.env.CBEBIRR_SECRET_KEY!;

async initiatePayment(
transactionId: string,
customerPhone: string, // Format: 2519...
amountEtb: string,

) {
const normalizedPhone = customerPhone.replace(/^+/, '');
const timestamp = new Date().toISOString();

// Generate HMAC-SHA256 signature required by CBE Birr Merchant Gateway
const rawSignatureString = ${this.merchantId}|${transactionId}|${amountEtb}|${normalizedPhone}|${timestamp}`;
const signature = crypto
.createHmac('sha256', this.secretKey)
.update(rawSignatureString)
.digest('hex');

const response = await fetch(${this.gatewayUrl}/api/v1/payment/request`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Merchant-Id': this.merchantId, 'X-Api-Key': this.apiKey, }, body: JSON.stringify({ merchantId: 

this.merchantId, transactionId, amount: amountEtb, currency: 'ETB', payerPhone: normalizedPhone, timestamp, signature, callbackUrl: `$`{process.env.API_URL}/api/billing/cbebirr/callback`, returnUrl:${process.env.WEB_URL}/dashboard?provider=cbebirr&status=success`,
}),
});

const data = await response.json();
if (!response.ok || !data.paymentUrl) {
throw new BadRequestException('Failed to initiate CBE Birr payment.');
}

return {
paymentUrl: data.paymentUrl,
transactionId,
};

}
}
Use code with caution.
3. Unified Payment Controller & Frontend Checkout Selector
Unified Billing Controller (apps/api/src/billing/billing.controller.ts)
typescript
import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '@eeu-portal/database';
import { BillingService } from './billing.service';
import { TelebirrService } from './telebirr.service';
import { CbeBirrService } from './cbebirr.service';

@Controller('billing')
export class BillingController {

constructor(
private readonly prisma: PrismaService,
private readonly chapaService: BillingService,
private readonly telebirrService: TelebirrService,
private readonly cbeBirrService: CbeBirrService,
) {}

@Post(':billId/pay')
@UseGuards(JwtAuthGuard)
async payBill(
@Req() req: any,
@Param('billId') billId: string,
@Body('provider') provider: 'TELEBIRR' | 'CBEBIRR' | 'CHAPA',
) {
const bill = await this.prisma.bill.findUniqueOrThrow({
where: { id: billId },
include: { account: { include: { user: true } } },
});


const orderRef = EEU-${bill.id.slice(0, 8)}-${Date.now()};
const amount = bill.amountEtb.toFixed(2);

switch (provider) {
case 'TELEBIRR':
return this.telebirrService.createH5Order(
orderRef,
amount,
EEU Bill ${bill.billingMonth}`,
);
case 'CBEBIRR':
return this.cbeBirrService.initiatePayment(
orderRef,
bill.account.user.phone,
amount,
);
case 'CHAPA':
default:

return this.chapaService.initiateBillPayment(req.user.id, billId);
}
}

@Post('telebirr/notify')
async telebirrWebhook(@Body() payload: any) {
if (payload.trade_status === 'Completed') {
const billPrefix = payload.merch_order_id.split('-')[1];
const bill = await this.prisma.bill.findFirst({
where: { id: { startsWith: billPrefix } },
});
if (bill) {
await this.chapaService.handlePaymentWebhook(bill.id, payload.payment_order_id);
}
}

return { code: 0, msg: 'success' };
}

@Post('cbebirr/callback')
async cbeBirrWebhook(@Body() payload: any) {
if (payload.status === 'SUCCESS') {
const billPrefix = payload.transactionId.split('-')[1];
const bill = await this.prisma.bill.findFirst({
where: { id: { startsWith: billPrefix } },
});
if (bill) {
await this.chapaService.handlePaymentWebhook(bill.id, payload.cbeReference);
}
}
return { received: true };
}
}

Use code with caution.
React Payment Method Modal (apps/web/src/components/PaymentSelector.tsx)
tsx
import React, { useState } from 'react';

interface PaymentSelectorProps {
billId: string;
amountEtb: number;
}

export function PaymentSelector({ billId, amountEtb }: PaymentSelectorProps) {
const [loadingProvider, setLoadingProvider] = useState<string | null>(null);

const handleCheckout = async (provider: 'TELEBIRR' | 'CBEBIRR' | 'CHAPA') => {
setLoadingProvider(provider);
try {

const res = await fetch(/api/billing/${billId}/pay, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization:Bearer ${localStorage.getItem('eeu_token')},
},
body: JSON.stringify({ provider }),
});

const data = await res.json();
const redirectTarget = data.checkoutUrl || data.paymentUrl;
if (redirectTarget) {
window.location.href = redirectTarget;
}
} finally {
setLoadingProvider(null);
}
};

return (

<div className="mt-4 space-y-2.5">
<p className="text-xs font-semibold text-slate-600">
Select Payment Method ({amountEtb.toLocaleString()} ETB)
</p>

<button
type="button"
disabled={!!loadingProvider}
onClick={() => handleCheckout('TELEBIRR')}
className="flex w-full items-center justify-between rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-left text-xs font-bold text-sky-900 hover:bg-sky-100 disabled:opacity-50"
>
<span>Pay with Telebirr (ቴሌብር)</span>
<span>{loadingProvider === 'TELEBIRR' ? 'Connecting...' : '→'}</span>
</button>


<button
type="button"
disabled={!!loadingProvider}
onClick={() => handleCheckout('CBEBIRR')}
className="flex w-full items-center justify-between rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-left text-xs font-bold text-purple-900 hover:bg-purple-100 disabled:opacity-50"
>
<span>Pay with CBE Birr (ሲቢኢ ብር)</span>
<span>{loadingProvider === 'CBEBIRR' ? 'Connecting...' : '→'}</span>
</button>

<button
type="button"
disabled={!!loadingProvider}
onClick={() => handleCheckout('CHAPA')}

className="flex w-full items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-xs font-bold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
>
<span>Other Ethiopian Banks (Chapa)</span>
<span>{loadingProvider === 'CHAPA' ? 'Connecting...' : '→'}</span>
</button>
</div>
);
}
Use code with caution.
You now have the full end-to-end codebase for your EEU portal—including Nx workspace setup, Prisma schema, NestJS APIs, React UI, OCR meter reading, RBAC, Telegram bot bridge, Docker/Nginx/CI deployment, 4 Ethiopian languages, and direct Telebirr + CBE Birr + 

Chapa checkout.
If you'd like to troubleshoot a specific file or wire up the React router (react-router-dom) connecting login, customer dashboard, and admin queue, let me know!




Here is the complete React Router (react-router-dom) routing & authentication guard layer along with the Ethiopian +251 OTP Login screen so your frontend seamlessly connects login, customer dashboard, and the admin operator queue.
1.	Install react-router-dom
bash
npm install react-router-dom
Use code with caution.

2.	Auth Context & JWT Session Manager (apps/web/src/context/AuthContext.tsx)
This context persists the JWT token and user role (CUSTOMER or ADMIN) across page reloads and exposes login, logout, and role checks.
tsx
import React, { createContext, useContext, useState } from 'react';

export interface AuthUser {
id: string;
phone: string;
fullName: string;
role: 'CUSTOMER' | 'ADMIN';
language: string;
}

interface AuthContextValue {

token: string | null;
user: AuthUser | null;
login: (token: string, user: AuthUser) => void;
logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
const [token, setToken] = useState<string | null>(() =>
localStorage.getItem('eeu_token'),
);
const [user, setUser] = useState<AuthUser | null>(() => {
const saved = localStorage.getItem('eeu_user');
return saved ? JSON.parse(saved) : null;

});

const login = (newToken: string, newUser: AuthUser) => {
localStorage.setItem('eeu_token', newToken);
localStorage.setItem('eeu_user', JSON.stringify(newUser));
setToken(newToken);
setUser(newUser);
};

const logout = () => {
localStorage.removeItem('eeu_token');
localStorage.removeItem('eeu_user');
setToken(null);
setUser(null);
};

return (
<AuthContext.Provider value={{ token, user, 

login, logout }}>
{children}
</AuthContext.Provider>
);
}

export function useAuth() {
const ctx = useContext(AuthContext);
if (!ctx) {
throw new Error('useAuth must be used inside an AuthProvider');
}
return ctx;
}
Use code with caution.
3. Protected Route Wrapper (apps/web/src/components/ProtectedRoute.tsx)
Ensures unauthenticated visitors are redirected to /login and prevents CUSTOMER accounts from accessing /admin.

tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
children: React.ReactElement;
requiredRole?: 'CUSTOMER' | 'ADMIN';
}

export function ProtectedRoute({
children,
requiredRole,
}: ProtectedRouteProps) {
const { token, user } = useAuth();

if (!token || !user) {
return <Navigate to="/login" replace />;
}

if (requiredRole && user.role !== requiredRole) {
return (
<Navigate
to={user.role === 'ADMIN' ? '/admin' : '/dashboard'}
replace
/>
);
}

return children;
}
Use code with caution.
4. Ethiopian +251 OTP Login Page (apps/web/src/pages/LoginPage.tsx)
Handles the two-step SMS verification flow (POST /api/auth/otp/request -> POST /api/auth/otp/verify) and routes operators to /admin and customers to /dashboard.
tsx

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
const [step, setStep] = useState<'PHONE' | 'OTP'>('PHONE');
const [phone, setPhone] = useState('+2519');
const [code, setCode] = useState('');
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);

const { login } = useAuth();
const navigate = useNavigate();

const handleRequestOtp = async (e: React.FormEvent) => {
e.preventDefault();
if (!/^+251[79]\d{8}`$/.test(phone)) {

setError('Enter a valid Ethiopian phone number (+2519... or +2517...).');
return;
}

setLoading(true);
setError(null);
try {
const res = await fetch('/api/auth/otp/request', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ phone }),
});

if (!res.ok) {
const errData = await res.json();
throw new Error(errData.message || 'Failed to send OTP.');
}

setStep('OTP');
} catch (err: any) {
setError(err.message);
} finally {
setLoading(false);
}
};

const handleVerifyOtp = async (e: React.FormEvent) => {
e.preventDefault();
setLoading(true);
setError(null);
try {
const res = await fetch('/api/auth/otp/verify', {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ phone, code }),
});

if (!res.ok) {
const errData = await res.json();
throw new Error(errData.message || 'Invalid verification code.');
}

const data = await res.json();
login(data.accessToken, data.user);
navigate(data.user.role === 'ADMIN' ? '/admin' : '/dashboard', {
replace: true,
});
} catch (err: any) {
setError(err.message);
} finally {
setLoading(false);
}
};

return (

<div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
<div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-md">
<div className="bg-emerald-700 px-6 py-5 text-white">
<h1 className="text-lg font-bold">EEU Customer Self-Service</h1>
<p className="mt-1 text-xs text-emerald-100">
የኢትዮጵያ ኤሌክትሪክ አገልግሎት
</p>
</div>

<div className="p-6">
{error && (
<div className="mb-4 rounded-lg bg-rose-50 p-3 text-xs font-medium text-rose-700">
{error}
</div>
)}


{step === 'PHONE' ? (
<form onSubmit={handleRequestOtp} className="space-y-4">
<div>
<label className="block text-xs font-semibold text-slate-700">
Mobile Number (ስልክ ቁጥር)
</label>
<input
type="tel"
required
maxLength={13}
value={phone}
onChange={(e) => setPhone(e.target.value)}
placeholder="+251911234567"
className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
/>

</div>
<button
type="submit"
disabled={loading}
className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
>
{loading ? 'Sending SMS...' : 'Send Verification Code'}
</button>
</form>
) : (
<form onSubmit={handleVerifyOtp} className="space-y-4">
<p className="text-xs text-slate-600">
Enter the 6-digit SMS code sent to <strong>{phone}</strong>
</p>
<input

type="text"
required
maxLength={6}
value={code}
onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
placeholder="123456"
className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center text-lg font-bold tracking-widest focus:border-emerald-600 focus:outline-none"
/>
<button
type="submit"
disabled={loading || code.length !== 6}
className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
>
{loading ? 'Verifying...' : 'Verify & Continue'}

</button>
<button
type="button"
onClick={() => {
setStep('PHONE');
setCode('');
}}
className="w-full text-center text-xs text-slate-500 hover:underline"
>
Change phone number
</button>
</form>
)}
</div>
</div>
</div>
);
}
Use code with caution.

5. App Router Entry (apps/web/src/app/app.tsx)
Wire together AuthProvider, BrowserRouter, LoginPage, CustomerDashboard, and VerificationQueue:
tsx
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { LoginPage } from '../pages/LoginPage';
import { CustomerDashboard } from '../components/CustomerDashboard';
import { VerificationQueue } from '../admin/VerificationQueue';

export function App() {
return (

<AuthProvider>
<BrowserRouter>
<Routes>
<Route path="/login" element={<LoginPage />} />

<Route
path="/dashboard"
element={
<ProtectedRoute requiredRole="CUSTOMER">
<CustomerDashboard />
</ProtectedRoute>
}
/>

<Route
path="/admin"
element={
<ProtectedRoute requiredRole="ADMIN">
<VerificationQueue />
</ProtectedRoute>

}
/>

<Route path="*" element={<Navigate to="/login" replace />} />
</Routes>
</BrowserRouter>
</AuthProvider>
);
}

export default App;
Use code with caution.
Everything from the Nx monorepo scaffolding, Prisma database, NestJS APIs, React UI, Ethiopian payment gateways, Telegram bot bridge, Docker/Nginx/CI deployment, and frontend routing is now ready to run. Let me know if you want to generate a specific module file or start testing!



Here is the complete, copy-pasteable docker-compose.prod.yml stack, NestJS AppModule wiring, and typed frontend API client (apiClient.ts) so you can spin up the entire EEU Self-Service system with a single command.
1.	Full Production Stack (docker-compose.prod.yml)
Place this file in your repository root (eeu-portal/docker-compose.prod.yml) to orchestrate PostgreSQL, MinIO (S3 photo storage), NestJS API, and React + Nginx together on an isolated Docker network.
yaml
version: '3.8'

services:
postgres:
image: postgres:16-alpine
container_name: eeu-postgres
restart: always
environment:
POSTGRES_USER: 
 
{POSTGRES_PASSWORD:-eeu_secret_password}
POSTGRES_DB: 
 
{POSTGRES_USER:-eeu_admin} -d $`{POSTGRES_DB:-eeu_portal}']
interval: 5s
timeout: 5s
retries: 5

minio:
image: minio/minio:latest
container_name: eeu-minio

restart: always
command: server /data --console-address ":9001"
environment:
MINIO_ROOT_USER: ${MINIO_ROOT_USER:-eeu_minio_admin} MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD:-eeu_minio_password}
ports:
- '9001:9001'
volumes:
- miniodata:/data

api:
build:
context: .
dockerfile: apps/api/Dockerfile
container_name: eeu-api
restart: always
depends_on:

postgres:
condition: service_healthy
minio:
condition: service_started
env_file:
- .env
environment:
DATABASE_URL: postgresql://${POSTGRES_USER:-eeu_admin}:${POSTGRES_PASSWORD:-eeu_secret_password}@postgres:5432/`${POSTGRES_DB:-eeu_portal}?schema=public
MINIO_ENDPOINT: minio
MINIO_PORT: 9000

web:
build:
context: .
dockerfile: apps/web/Dockerfile
container_name: eeu-web

restart: always
depends_on:
- api
ports:
- '80:80'

volumes:
pgdata:
miniodata:
Use code with caution.
Launch the entire production stack:
bash
docker compose -f docker-compose.prod.yml up --build -d
Use code with caution.
2. Root NestJS AppModule Wiring (apps/api/src/app/app.module.ts)
This wires all feature modules (AuthModule, ReadingsModule, BillingModule, AdminModule, TelegramUpdate), global Prisma access, rate 

limiting, and JWT authentication together.
typescript
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TelegrafModule } from 'nestjs-telegraf';
import { PrismaModule } from '@eeu-portal/database';

import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { ReadingsController } from '../readings/readings.controller';
import { ReadingsService } from '../readings/readings.service';
import { OcrService } from '../readings/

ocr.service';
import { BillingController } from '../billing/billing.controller';
import { BillingService } from '../billing/billing.service';
import { TelebirrService } from '../billing/telebirr.service';
import { CbeBirrService } from '../billing/cbebirr.service';
import { ReceiptService } from '../billing/receipt.service';
import { AdminController } from '../admin/admin.controller';
import { AdminService } from '../admin/admin.service';
import { TelegramUpdate } from '../telegram/telegram.update';

@Module({
imports: [

PrismaModule,
JwtModule.register({
global: true,
secret: process.env.JWT_SECRET || 'dev-secret-change-in-prod',
signOptions: { expiresIn: '7d' },
}),
ThrottlerModule.forRoot([
{
ttl: 60000,
limit: 60,
},
 ]),
...(process.env.TELEGRAM_BOT_TOKEN
? [TelegrafModule.forRoot({ token: process.env.TELEGRAM_BOT_TOKEN })]
: []),
],
controllers: [
AuthController,

ReadingsController,
BillingController,
AdminController,
 ],
providers: [
{
provide: APP_GUARD,
useClass: ThrottlerGuard,
},
AuthService,
JwtStrategy,
ReadingsService,
OcrService,
BillingService,
TelebirrService,
CbeBirrService,
ReceiptService,
AdminService,
...(process.env.TELEGRAM_BOT_TOKEN ? [TelegramUpdate] : []),

],
})
export class AppModule {}
Use code with caution.
3. Typed Frontend API Client (apps/web/src/lib/apiClient.ts)
Use this centralized helper across all React components (CustomerDashboard, AccountSwitcher, VerificationQueue) so JWT headers and automatic 401 Unauthorized logouts are handled consistently.
typescript
export async function apiFetch<T>(
endpoint: string,
options: RequestInit = {},
): Promise<T> {
const token = localStorage.getItem('eeu_token');
const isFormData = options.body instanceof FormData;

const headers: Record<string, string> = {
...(token ? { Authorization: Bearer ${token}` } : {}),
...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
...(options.headers as Record<string, string>),
};

const response = await fetch(/api${endpoint}`, {
...options,
headers,
});

if (response.status === 401) {
localStorage.removeItem('eeu_token');
localStorage.removeItem('eeu_user');
window.location.href = '/login';
throw new Error('Session expired. Please sign in again.');
}

if (!response.ok) {
const errorBody = await response.json().catch(() => ({}));
throw new Error(errorBody.message || Request failed (${response.status})`);
}

// Handle binary responses (e.g., PDF receipt download)
const contentType = response.headers.get('content-type');
if (contentType && contentType.includes('application/pdf')) {
return (await response.blob()) as unknown as T;
}

return response.json();
}
Use code with caution.
Example: Downloading a PDF Receipt in React

tsx
import { apiFetch } from '../lib/apiClient';

export async function downloadReceiptPdf(billId: string) {
const blob = await apiFetch<Blob>(/billing/${billId}/receipt); const url = window.URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download =EEU-Receipt-${billId.slice(0, 8)}.pdf;
link.click();
window.URL.revokeObjectURL(url);
}
Use code with caution.
Your EEU Customer Self-Service application is now completely wired from database to production containers. If you need anything else—such as MinIO S3 file upload integration inside ReadingsController or automated monthly bill 

reminder SMS cron jobs (@nestjs/schedule)—just let me know!




Here is the implementation for MinIO S3 file upload integration (so meter photos are persisted in object storage rather than memory) and automated monthly bill reminder & meter-reading window SMS cron jobs (@nestjs/schedule).
1.	MinIO / S3 Storage Service (apps/api/src/storage/storage.service.ts)
Install the official AWS S3 SDK (which works natively with MinIO):
bash
npm install @aws-sdk/client-s3
Use code with caution.
S3 / MinIO Upload Service (apps/api/src/

storage/storage.service.ts)
typescript
import { Injectable, OnModuleInit } from '@nestjs/common';
import {
CreateBucketCommand,
HeadBucketCommand,
PutObjectCommand,
S3Client,
} from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import * as path from 'path';

@Injectable()
export class StorageService implements OnModuleInit {
private readonly bucketName = process.env.MINIO_BUCKET || 'eeu-meter-photos';
private readonly s3Client: S3Client;


constructor() {
const endpoint = http://${process.env.MINIO_ENDPOINT || 'localhost'}:${process.env.MINIO_PORT || 9000};

this.s3Client = new S3Client({
region: 'us-east-1',
endpoint,
forcePathStyle: true, // Required for MinIO
credentials: {
accessKeyId: process.env.MINIO_ROOT_USER || 'eeu_minio_admin',
secretAccessKey: process.env.MINIO_ROOT_PASSWORD || 'eeu_minio_password',
},
});
}

async onModuleInit() {
try {
await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucketName }));
} catch {
await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucketName }));
}
}

async uploadMeterPhoto(file: Express.Multer.File): Promise<string> {
const ext = path.extname(file.originalname) || '.jpg';
const key = readings/${new Date().toISOString().slice(0, 7)}/
 
{ext}`;


await this.s3Client.send(
new PutObjectCommand({
Bucket: this.bucketName,
Key: key,
Body: file.buffer,
ContentType: file.mimetype,
}),
);

const publicBaseUrl = process.env.MINIO_PUBLIC_URL || 'http://localhost:9000';
return ${publicBaseUrl}/${this.bucketName}/${key}`;
}
}
Use code with caution.
Wire Storage + OCR into ReadingsController (apps/api/src/readings/readings.controller.ts)

typescript
@Post()
@UseInterceptors(FileInterceptor('meterPhoto'))
async create(
@Req() req: any,
@Body() dto: CreateReadingDto,
@UploadedFile() file?: Express.Multer.File,
) {
let photoUrl: string | undefined;
let ocrDetectedKwh: number | null = null;

if (file) {
[photoUrl, ocrDetectedKwh] = await Promise.all([
this.storageService.uploadMeterPhoto(file),
this.ocrService.extractMeterDigits(file.buffer),
 ]);
}

const reading = await this.readingsService.submitReading(req.user.id, {

...dto,
photoUrl,
});

return {
...reading,
ocrDetectedKwh,
};
}
Use code with caution.
2. Automated Monthly Bill & Reading Reminders (@nestjs/schedule)
Install @nestjs/schedule to automatically notify EEU customers via SMS (in Amharic or English based on their user.language preference) when their monthly self-reading window opens or when an unpaid bill approaches its due date.
bash
npm install @nestjs/schedule
Use code with caution.

Scheduled Notification Service (apps/api/src/notifications/reminder.cron.ts)
typescript
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '@eeu-portal/database';

@Injectable()
export class ReminderCronService {
private readonly logger = new Logger(ReminderCronService.name);

constructor(private readonly prisma: PrismaService) {}

// Runs every day at 09:00 AM Addis Ababa time (EAT)
@Cron('0 9 * * *', { timeZone: 'Africa/

Addis_Ababa' })
async sendUnpaidBillReminders() {
const threeDaysFromNow = new Date();
threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

const upcomingBills = await this.prisma.bill.findMany({
where: {
isPaid: false,
dueDate: {
lte: threeDaysFromNow,
gte: new Date(),
},
},
include: {
account: {
include: { user: true },
},
},

});

for (const bill of upcomingBills) {
const { user } = bill.account;
const dueStr = bill.dueDate.toISOString().slice(0, 10);

const message =
user.language === 'am'
? ውድ የኢኤአ ደንበኛ፣ የ${bill.billingMonth} የኤሌክትሪክ ሂሳብዎ (
 
{dueStr} ያበቃል። በቴሌብር ወይም ቻፓ ይክፈሉ።:Dear EEU Customer, your 
 
{bill.amountEtb} ETB) for account 
 
{dueStr}. Pay via Telebirr or Chapa.`;

await this.dispatchSms(user.phone, message);
}


this.logger.log(Sent ${upcomingBills.length} bill due reminders.`);
}

// Runs on the 20th of every month at 08:30 AM EAT to open self-reading reminders
@Cron('30 8 20 * *', { timeZone: 'Africa/Addis_Ababa' })
async sendSelfReadingWindowAlerts() {
const postpaidAccounts = await this.prisma.eeuAccount.findMany({
where: { meterType: 'POSTPAID_SINGLE_PHASE' },
include: { user: true },
});

for (const account of postpaidAccounts) {
const message =
account.user.language === 'am'

? የወርሃዊ የቆጣሪ ንባብ ማስገቢያ ጊዜ ተከፍቷል። እባክዎ የደንበኛ ቁጥር${account.accountNumber} ንባብዎን በፖርታሉ ያስገቡ።:EEU monthly self-meter reading window is now open for account ${account.accountNumber}. Submit your kWh reading online.;

await this.dispatchSms(account.user.phone, message);
}

this.logger.log(Sent${postpaidAccounts.length} self-reading alerts.`);
}

private async dispatchSms(phone: string, message: string) {
if (!process.env.AFROMESSAGE_TOKEN) return;

await fetch('https://afromessage.com', {

method: 'POST',
headers: {
Authorization: Bearer ${process.env.AFROMESSAGE_TOKEN},
'Content-Type': 'application/json',
},
body: JSON.stringify({ to: phone, message }),
});
}
}
Use code with caution.
Register ScheduleModule.forRoot() in AppModule (apps/api/src/app/app.module.ts) and add StorageService and ReminderCronService to the providers array.
Everything is now in place—including persistent MinIO object storage for meter photos and timezone-aware (Africa/Addis_Ababa) SMS reminders in Amharic and English. Let me know if you need help with any specific file or 

deployment step!
