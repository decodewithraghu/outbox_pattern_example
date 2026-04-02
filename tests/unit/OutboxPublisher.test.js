const OutboxPublisher = require('../../src/core/OutboxPublisher');
const OutboxManager = require('../../src/core/OutboxManager');
const InMemoryRepository = require('../../src/repositories/InMemoryRepository');
const OutboxError = require('../../src/utils/OutboxError');

class MockBrokerPlugin {
  constructor() {
    this.name = 'mock-broker';
    this.isConnected = true;
    this.publishedMessages = [];
  }

  async connect() {
    this.isConnected = true;
  }

  async disconnect() {
    this.isConnected = false;
  }

  async publish(topic, message, metadata = {}) {
    this.publishedMessages.push({ topic, message, metadata });
    return { success: true };
  }

  async healthCheck() {
    return { status: 'healthy' };
  }
}

describe('OutboxPublisher', () => {
  let publisher;
  let manager;
  let repository;
  let plugin;

  beforeEach(() => {
    repository = new InMemoryRepository();
    plugin = new MockBrokerPlugin();
    manager = new OutboxManager(repository, plugin);
    publisher = new OutboxPublisher(manager);
  });

  describe('Constructor', () => {
    it('should throw error if manager is missing', () => {
      expect(() => {
        new OutboxPublisher(null);
      }).toThrow(OutboxError);
    });

    it('should initialize with valid manager', () => {
      expect(publisher).toBeDefined();
      expect(publisher.manager).toBe(manager);
    });
  });

  describe('publish', () => {
    it('should publish single event', async () => {
      const event = await publisher.publish('user-1', 'UserCreated', {
        name: 'John',
        email: 'john@example.com',
      });

      expect(event).toBeDefined();
      expect(event.aggregateId).toBe('user-1');
      expect(event.eventType).toBe('UserCreated');
      expect(event.status).toBe('pending');
    });

    it('should include metadata with source and timestamp', async () => {
      const event = await publisher.publish('user-1', 'UserCreated', {
        name: 'John',
      });

      expect(event.metadata).toBeDefined();
      expect(event.metadata.source).toBe('outbox-publisher');
      expect(event.metadata.timestamp).toBeDefined();
    });

    it('should allow custom metadata', async () => {
      const customMetadata = { source: 'api', userId: 'admin-123' };
      const event = await publisher.publish('user-1', 'UserCreated', {
        name: 'John',
      }, customMetadata);

      expect(event.metadata.userId).toBe('admin-123');
    });
  });

  describe('publishMultiple', () => {
    it('should publish multiple events atomically', async () => {
      const events = await publisher.publishMultiple('user-1', [
        {
          eventType: 'UserCreated',
          payload: { name: 'John' },
        },
        {
          eventType: 'UserEmailVerified',
          payload: { email: 'john@example.com' },
        },
        {
          eventType: 'UserProfileCompleted',
          payload: { bio: 'Engineer' },
        },
      ]);

      expect(events).toHaveLength(3);
      expect(events[0].eventType).toBe('UserCreated');
      expect(events[1].eventType).toBe('UserEmailVerified');
      expect(events[2].eventType).toBe('UserProfileCompleted');
    });

    it('should maintain order of events', async () => {
      const events = await publisher.publishMultiple('user-1', [
        { eventType: 'Event1', payload: { order: 1 } },
        { eventType: 'Event2', payload: { order: 2 } },
        { eventType: 'Event3', payload: { order: 3 } },
      ]);

      expect(events[0].eventType).toBe('Event1');
      expect(events[1].eventType).toBe('Event2');
      expect(events[2].eventType).toBe('Event3');
    });

    it('should all have same aggregateId', async () => {
      const aggregateId = 'user-123';
      const events = await publisher.publishMultiple(aggregateId, [
        { eventType: 'Event1', payload: {} },
        { eventType: 'Event2', payload: {} },
      ]);

      events.forEach((event) => {
        expect(event.aggregateId).toBe(aggregateId);
      });
    });
  });

  describe('flush', () => {
    it('should publish all pending events', async () => {
      await publisher.publish('user-1', 'Event1', {});
      await publisher.publish('user-2', 'Event2', {});
      await publisher.publish('user-3', 'Event3', {});

      const result = await publisher.flush();

      expect(result.published).toBe(3);
      expect(result.failed).toBe(0);
    });

    it('should return result with published and failed counts', async () => {
      await publisher.publish('user-1', 'Event1', {});

      const result = await publisher.flush();

      expect(result).toHaveProperty('published');
      expect(result).toHaveProperty('failed');
      expect(typeof result.published).toBe('number');
      expect(typeof result.failed).toBe('number');
    });
  });

  describe('getHealth', () => {
    it('should return health status', async () => {
      await publisher.publish('user-1', 'UserCreated', {});

      const health = await publisher.getHealth();

      expect(health.status).toBe('healthy');
      expect(health.pendingCount).toBe(1);
      expect(health.failedCount).toBe(0);
    });

    it('should show no pending events after flush', async () => {
      await publisher.publish('user-1', 'Event1', {});
      await publisher.flush();

      const health = await publisher.getHealth();

      expect(health.pendingCount).toBe(0);
    });
  });

  describe('Integration Workflow', () => {
    it('should handle complete event lifecycle', async () => {
      // Step 1: Publish event
      await publisher.publish('user-1', 'UserCreated', { name: 'John' });

      // Step 2: Verify pending
      let health = await publisher.getHealth();
      expect(health.pendingCount).toBe(1);

      // Step 3: Flush
      const result = await publisher.flush();
      expect(result.published).toBe(1);

      // Step 4: Verify no pending
      health = await publisher.getHealth();
      expect(health.pendingCount).toBe(0);

      // Step 5: Verify published
      expect(plugin.publishedMessages).toHaveLength(1);
    });

    it('should handle multiple aggregates', async () => {
      // Publish events for different aggregates
      await publisher.publish('user-1', 'UserCreated', { name: 'John' });
      await publisher.publish('user-2', 'UserCreated', { name: 'Jane' });
      await publisher.publish('order-1', 'OrderCreated', { total: 100 });

      const result = await publisher.flush();

      expect(result.published).toBe(3);
      expect(plugin.publishedMessages).toHaveLength(3);
    });

    it('should handle burst of events', async () => {
      // Simulate burst of 100 events
      for (let i = 0; i < 100; i++) {
        await publisher.publish(
          `user-${Math.floor(i / 10)}`,
          `Event${i}`,
          { index: i }
        );
      }

      const result = await publisher.flush();
      expect(result.published).toBe(100);
    });
  });
});
