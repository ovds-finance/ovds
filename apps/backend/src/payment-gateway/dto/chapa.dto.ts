import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsEnum, Min, IsUUID } from 'class-validator';

export enum ChapaPaymentStatus {
  PENDING    = 'pending',
  SUCCESS    = 'success',
  FAILED     = 'failed',
  CANCELLED  = 'cancelled',
  EXPIRED    = 'expired',
}

/** Supported sub-channels behind the Chapa aggregator. */
export enum ChapaSubChannel {
  TELEBIRR   = 'TELEBIRR',
  CBEBIRR    = 'CBEBIRR',
  AMOLE      = 'AMOLE',
  AWASH_PAY  = 'AWASH_PAY',
  DASHEN_PAY = 'DASHEN_PAY',
  HELLOCASH  = 'HELLOCASH',
  MPESA_ET   = 'MPESA_ET',
  BANK_EFT   = 'BANK_EFT',
}

/** Initiate a Chapa checkout session for an invoice or bill. */
export class ChapaInitiateRequestDto {
  @ApiProperty({ description: 'Invoice or Bill UUID used as the tx_ref', example: '3fa85f64-5717-4562-b3fc-2c963f66afa6' })
  @IsString()
  @IsUUID()
  transactionId: string;

  @ApiProperty({ description: 'Amount in ETB', example: 1450.75 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  amount: number;

  @ApiProperty({ description: 'Customer phone (+2519…)', example: '+251911234567' })
  @IsString()
  customerPhone: string;

  @ApiProperty({ description: 'Customer first name', example: 'Abebe' })
  @IsString()
  firstName: string;

  @ApiProperty({ description: 'Customer last name', example: 'Kebede' })
  @IsString()
  lastName: string;

  @ApiProperty({ description: 'Customer email', example: 'abebe@example.com' })
  @IsString()
  email: string;

  @ApiPropertyOptional({ description: 'Custom title shown at checkout', example: 'Invoice INV-2026-0042' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Custom description', example: 'Payment for November electricity bill' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'URL Chapa redirects to after payment', example: 'https://app.ovds.et/payments?status=success' })
  @IsOptional()
  @IsString()
  returnUrl?: string;

  @ApiPropertyOptional({ enum: ChapaSubChannel, description: 'Pre-select a payment sub-channel' })
  @IsOptional()
  @IsEnum(ChapaSubChannel)
  subChannel?: ChapaSubChannel;
}

export class ChapaInitiateResponseDto {
  @ApiProperty()
  success: boolean;

  @ApiProperty()
  transactionId: string;

  /** Chapa-generated transaction reference (tx_ref) stored on the payment record. */
  @ApiProperty()
  txRef: string;

  /** Redirect the browser here to complete payment. */
  @ApiProperty()
  checkoutUrl: string;

  @ApiPropertyOptional()
  message?: string;
}

export class ChapaVerifyResponseDto {
  @ApiProperty()
  transactionId: string;

  @ApiProperty({ enum: ChapaPaymentStatus })
  status: ChapaPaymentStatus;

  @ApiProperty()
  amount: number;

  @ApiProperty()
  currency: string;

  @ApiPropertyOptional()
  reference?: string;

  @ApiPropertyOptional()
  paidAt?: string;
}

export class ChapaWebhookDto {
  @ApiProperty()
  @IsString()
  event: string;

  @ApiProperty({ description: 'tx_ref passed at initiation (== transactionId)' })
  @IsString()
  tx_ref: string;

  @ApiProperty()
  @IsString()
  status: string;

  @ApiProperty()
  @IsNumber()
  amount: number;

  @ApiProperty()
  @IsString()
  currency: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reference?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  created_at?: string;
}
