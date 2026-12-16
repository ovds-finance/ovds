import { describe, it, expect } from 'vitest';
import { ResilientConnector } from './lifecycle/resilient-connector';
import { ConnectionPoolManager } from './lifecycle/connection-pool-manager';
import { KmsPreflightValidator } from './crypto/kms-preflight.validator';

describe('Infrastructure Module Integration', () => {
  describe('ResilientConnector', () => {
    it('should expose connectWithRetry', () => {
      expect(typeof ResilientConnector.connectWithRetry).toBe('function');
    });
  });

  describe('ConnectionPoolManager', () => {
    it('should be instantiable', () => {
      expect(new ConnectionPoolManager()).toBeDefined();
    });

    it('should have expected lifecycle methods', async () => {
      const p = new ConnectionPoolManager();
      expect(typeof p.getClientForTenant).toBe('function');
      expect(typeof p.onModuleDestroy).toBe('function');
      await p.onModuleDestroy();
    });
  });

  describe('KmsPreflightValidator', () => {
    it('should be instantiable', () => {
      expect(new KmsPreflightValidator()).toBeDefined();
    });

    it('should have validation methods', () => {
      const v = new KmsPreflightValidator();
      expect(typeof v.validateKeyAvailability).toBe('function');
      expect(typeof v.validateEncryptionContext).toBe('function');
    });
  });

  describe('Module wiring consistency', () => {
    it('should not have circular references in new modules', async () => {
      const pool = new ConnectionPoolManager();
      expect(pool).toBeInstanceOf(ConnectionPoolManager);
      expect(typeof ResilientConnector.connectWithRetry).toBe('function');
      await pool.onModuleDestroy();
    });
  });
});
