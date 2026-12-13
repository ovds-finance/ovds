import { Throttle as NativeThrottle } from '@nestjs/throttler';

export interface ThrottleOptions {
  ttl: number;
  limit: number;
}

export function Throttle(ttl: number, limit: number) {
  return NativeThrottle({ default: { ttl, limit } });
}
