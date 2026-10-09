import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Converts Prisma/Decimal.js values into JSON-safe primitives for every HTTP response.
 *
 * Monetary fields are emitted as STRINGS, never as JS floats. Under the AABE/IFRS
 * ledger a `number` would silently drop the sub-cent precision carried by
 * `Decimal(18,4)` and introduce binary-float drift into VAT figures. Consumers
 * coerce with `Number(x)` at the presentation boundary.
 *
 * The previous implementation walked every `typeof value === 'object'` through
 * `Object.keys(...)`, which silently destroyed two value types:
 *   - `Date`   — all own properties are non-enumerable, so every timestamp
 *                (`createdAt`, `filedAt`, `dueDate`, `periodLockedAt`, ...) was
 *                serialised to `{}`.
 *   - `Buffer` — was rebuilt as a plain index-keyed object instead of a byte array.
 * Both are now preserved natively.
 */
@Injectable()
export class TaxSerializationInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    return next.handle().pipe(map((payload) => this.transformStructure(payload)));
  }

  transformStructure(node: any): any {
    if (node === null || node === undefined) return node;

    const kind = typeof node;

    // ── bigint — must be checked before the object early-return ──
    if (kind === 'bigint') {
      return node.toString();
    }

    if (kind !== 'object' && kind !== 'function') return node;

    // ── Prisma.Decimal / Decimal.js — preserve precision as a string ──
    if (node.constructor?.name === 'Decimal') {
      return node.toString();
    }

    // ── Date — must be checked before the plain-object walk (Object.keys(Date) === []) ──
    if (node instanceof Date) {
      return Number.isNaN(node.getTime()) ? null : node.toISOString();
    }

    // ── Buffer / TypedArray — preserve raw bytes instead of an index-keyed object ──
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(node)) {
      return node;
    }
    if (ArrayBuffer.isView(node)) {
      return node;
    }

    if (Array.isArray(node)) {
      return node.map((element) => this.transformStructure(element));
    }

    if (kind === 'object') {
      const updatedNode: Record<string, any> = {};
      for (const attribute of Object.keys(node)) {
        updatedNode[attribute] = this.transformStructure(node[attribute]);
      }
      return updatedNode;
    }

    return node;
  }
}
