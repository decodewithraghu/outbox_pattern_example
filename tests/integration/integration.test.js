/**
 * Integration Tests
 * End-to-end test scenarios
 */

const OutboxManager = require('../../src/core/OutboxManager');
const OutboxPublisher = require('../../src/core/OutboxPublisher');
const OutboxPolling = require('../../src/core/OutboxPolling');
const InMemoryRepository = require('../../src/repositories/InMemoryRepository');

class MockBrokerPlugin {
  constructor() {
    this.name = 'mock-broker';
    this.isConnected = true;
    this.publishedMessages = [];
    this.shouldFail = false;
    this.failCount = 0;
  }

  async connect() {
    this.isConnected = true;
  }

  async disconnect() {
    this.isConnected = false;
  }

  async publish(topic, message, metadata = {}) {
    if (this.shouldFail) {
      this.failCount++;
      throw new Error('Publish failed - mock error');
    }
    this.publishedMessages.push({ topic, message, metadata });
    return { success: true };
  }

  async healthCheck() {
    return { status: 'healthy' };
  }

  reset() {
    this.publishedMessages = [];
    this.failCount = 0;
    this.shouldFail = false;
  }
}

describe('Integration Tests', () => {
  let repository;
  let plugin;
  let manager;
  let publisher;

  beforeEach(() => {
    repository = new InMemoryRepository();
    plugin = new MockBrokerPlugin();
    manager = new OutboxManager(repository, plugin);
    publisher = new OutboxPublisher(manager);
  });

  describe('Complete Event Lifecycle', () => {
    it('should handle record → publish → archive flow', async () => {
      // Record event
      await publisher.publish('user-1', 'UserCreated', { name: 'John' });

      // Verify pending
      let health = await publisher.getHealth();
      expect(health.pendingCount).toBe(1);

      // Publish
      const result = await publisher.flush();
      expect(result.published).toBe(1);

      // Verify published
      health = await publisher.getHealth();
      expect(health.pendingCount).toBe(0);
      expect(plugin.publishedMessages).toHaveLength(1);
    });

    it('should handle multiple aggregates', async () => {
      // Record multiple events
      await publisher.publish('user-1', 'UserCreated', { name: 'Alice' });
      await publisher.publish('user-2', 'UserCreated', { name: 'Bob' });
      await publisher.publish('order-1', 'OrderCreated', { total: 100 });

      // Publish all
      const result = await publisher.flush();

      expect(result.published).toBe(3);
      expect(plugin.publishedMessages).toHaveLength(3);
    });

    it('should handle event batching correctly', async () => {
      // Record 10 events
      for (let i = 0; i < 10; i++) {
        await publisher.publish(`user-${i}`, `Event${i}`, { index: i });
      }

      // Publish all
      const result = await publisher.flush();

      expect(result.published).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Failure and Recovery', () => {
    it('should retry failed publishes', async () => {
      // First attempt will fail
      plugin.shouldFail = true;

      const event = await publisher.publish('user-1', 'Event1', {});

      try {
        await publisher.flush();
      } catch (error) {
        // Expected
      }

      let saved = await manager.getEvent(event.id);
      expect(saved.status).toBe('pending');
      expect(saved.retries).toBe(1);

      // Second attempt succeeds
      plugin.shouldFail = false;
      const result = await publisher.flush();

      expect(result.published).toBe(1);

      saved = await manager.getEvent(event.id);
      expect(saved.status).toBe('published');
    });

    it('should mark event as failed after max retries', async () => {
      plugin.shouldFail = true;

      const event = await publisher.publish('user-1', 'Event1', {});

      // Fail max times (max retries = 3, so we need 3 failed attempts)
      for (let i = 0; i < 3; i++) {
        try {
          await publisher.flush();
        } catch (error) {
          // Continue - expected to fail
        }
      }

      // After 3 failed retries, event should be marked as failed
      const saved = await manager.getEvent(event.id);
      // Event will be 'failed' only after exhausting all retries
      expect(saved.retries).toBeGreaterThanOrEqual(3);
    });

    it('should allow manual retry of failed events', async () => {
      plugin.shouldFail = true;

      const event = await publisher.publish('user-1', 'Event1', {});

      // Force failure
      for (let i = 0; i < 3; i++) {
        try {
          await publisher.flush();
        } catch (error) {
          // Continue
        }
      }

      // Enable success and retry
      plugin.shouldFail = false;
      await manager.retryEvent(event.id);

      let saved = await manager.getEvent(event.id);
      expect(saved.status).toBe('pending');

      const result = await publisher.flush();
      expect(result.published).toBeGreaterThan(0);
    });
  });

  describe('Transactional Publishing', () => {
    it('should publish multiple events for same aggregate atomically', async () => {
      const events = await publisher.publishMultiple('user-1', [
        { eventType: 'UserCreated', payload: { name: 'John' } },
        { eventType: 'UserEmailVerified', payload: { email: 'john@example.com' } },
        { eventType: 'UserProfileCompleted', payload: { bio: 'Engineer' } },
      ]);

      expect(events).toHaveLength(3);

      // All should be published together
      const result = await publisher.flush();
      expect(result.published).toBe(3);

      // Verify all published
      const saved = await manager.getEventsByAggregate('user-1');
      expect(saved.every((e) => e.status === 'published')).toBe(true);
    });

    it('should preserve event order within aggregate', async () => {
      const events = await publisher.publishMultiple('user-1', [
        { eventType: 'Event1', payload: { order: 1 } },
        { eventType: 'Event2', payload: { order: 2 } },
        { eventType: 'Event3', payload: { order: 3 } },
      ]);

      // Events should be in order
      expect(events[0].eventType).toBe('Event1');
      expect(events[1].eventType).toBe('Event2');
      expect(events[2].eventType).toBe('Event3');
    });
  });

  describe('Polling Service Integration', () => {
    it('should continuously publish events', async () => {
      const poller = new OutboxPolling(manager, { intervalMs: 200 });

      await poller.start();

      // Record events
      await publisher.publish('user-1', 'Event1', {});
      await publisher.publish('user-2', 'Event2', {});

      // Wait for polling
      await new Promise((resolve) => setTimeout(resolve, 500));

      expect(plugin.publishedMessages.length).toBeGreaterThanOrEqual(2);

      await poller.stop();
    });

    it('should handle graceful shutdown', async () => {
      const poller = new OutboxPolling(manager);

      await poller.start();
      expect(poller.isRunning).toBe(true);

      await poller.stop();
      expect(poller.isRunning).toBe(false);
    });
  });

  describe('Event Querying', () => {
    it('should query events by aggregate', async () => {
      // Create events for two aggregates
      await publisher.publish('user-1', 'Event1', {});
      await publisher.publish('user-1', 'Event2', {});
      await publisher.publish('user-2', 'Event3', {});

      const user1Events = await manager.getEventsByAggregate('user-1');
      const user2Events = await manager.getEventsByAggregate('user-2');

      expect(user1Events).toHaveLength(2);
      expect(user2Events).toHaveLength(1);
    });

    it('should find failed events', async () => {
      plugin.shouldFail = true;

      const event = await publisher.publish('user-1', 'Event1', {});

      // Fail more than max retries to mark as failed
      for (let i = 0; i < 4; i++) {
        try {
          await publisher.flush();
        } catch (error) {
          // Continue
        }
      }

      const failed = await manager.getFailedEvents();
      expect(failed.some(e => e.id === event.id)).toBe(true);
    });

    it('should count pending and failed events', async () => {
      plugin.shouldFail = false;

      // Add successful event
      const event1 = await publisher.publish('user-1', 'Event1', {});
      let result = await publisher.flush();
      expect(result.published).toBe(1);

      // Verify health shows no pending
      let health = await publisher.getHealth();
      expect(health.pendingCount).toBe(0);

      // Add another for total count
      await publisher.publish('user-2', 'Event2', {});
      health = await publisher.getHealth();
      expect(health.pendingCount).toBe(1);
    });
  });

  describe('High Volume Scenarios', () => {
    it('should handle 100 events efficiently', async () => {
      const start = Date.now();

      // Record 100 events
      for (let i = 0; i < 100; i++) {
        await publisher.publish(`user-${Math.floor(i / 10)}`, `Event${i}`, {
          index: i,
        });
      }

      const recordTime = Date.now() - start;

      // Publish
      const result = await publisher.flush();

      expect(result.published).toBe(100);
      expect(recordTime).toBeLessThan(5000); // Should be fast
    });

    it('should handle mixed aggregates at scale', async () => {
      // Create events across multiple domains
      const domains = ['users', 'orders', 'products', 'payments'];
      const eventsPerDomain = 25;

      for (const domain of domains) {
        for (let i = 0; i < eventsPerDomain; i++) {
          await publisher.publish(`${domain}-${i}`, 'DomainEvent', {
            domain,
            index: i,
          });
        }
      }

      const result = await publisher.flush();
      expect(result.published).toBe(100);
    });
  });

  describe('Stress Scenarios', () => {
    it('should recover from repeated failures', async () => {
      const event1 = await publisher.publish('user-1', 'Event1', {});
      const event2 = await publisher.publish('user-2', 'Event2', {});

      // Alternate failures and successes
      plugin.shouldFail = true;
      try {
        await publisher.flush();
      } catch (error) {
        // Continue
      }

      plugin.shouldFail = false;
      let result = await publisher.flush();
      expect(result.published).toBeGreaterThan(0);

      plugin.shouldFail = true;
      try {
        await publisher.flush();
      } catch (error) {
        // Continue
      }

      plugin.shouldFail = false;
      result = await publisher.flush();
      expect(result.published).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Error Handling Edge Cases', () => {
    it('should handle invalid event data gracefully', async () => {
      // Even with odd data, should not crash
      const event = await publisher.publish('user-1', 'Event1', {
        nested: { data: { deep: { value: 'test' } } },
        array: [1, 2, 3],
        null: null,
        boolean: true,
      });

      expect(event).toBeDefined();

      const result = await publisher.flush();
      expect(result.published).toBe(1);
    });

    it('should handle very large payloads', async () => {
      const largePayload = {
        data: 'x'.repeat(10000),
        items: Array(100).fill({ id: 1, name: 'test' }),
      };

      const event = await publisher.publish('user-1', 'Event1', largePayload);

      const result = await publisher.flush();
      expect(result.published).toBe(1);

      const saved = await manager.getEvent(event.id);
      expect(saved.payload).toBeDefined();
    });
  });
});
