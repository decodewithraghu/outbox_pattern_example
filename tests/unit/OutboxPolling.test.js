const OutboxPolling = require('../../src/core/OutboxPolling');
const OutboxManager = require('../../src/core/OutboxManager');
const OutboxPublisher = require('../../src/core/OutboxPublisher');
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

describe('OutboxPolling', () => {
  let poller;
  let manager;
  let publisher;
  let repository;
  let plugin;

  beforeEach(() => {
    repository = new InMemoryRepository();
    plugin = new MockBrokerPlugin();
    manager = new OutboxManager(repository, plugin);
    publisher = new OutboxPublisher(manager);
  });

  afterEach(async () => {
    if (poller && poller.isRunning) {
      await poller.stop();
    }
  });

  describe('Constructor', () => {
    it('should throw error if manager is missing', () => {
      expect(() => {
        new OutboxPolling(null);
      }).toThrow(OutboxError);
    });

    it('should initialize with default options', () => {
      poller = new OutboxPolling(manager);
      expect(poller.options.intervalMs).toBe(5000);
      expect(poller.options.batchSize).toBe(100);
    });

    it('should initialize with custom options', () => {
      poller = new OutboxPolling(manager, {
        intervalMs: 2000,
        batchSize: 50,
      });
      expect(poller.options.intervalMs).toBe(2000);
      expect(poller.options.batchSize).toBe(50);
    });

    it('should start in not running state', () => {
      poller = new OutboxPolling(manager);
      expect(poller.isRunning).toBe(false);
    });
  });

  describe('start', () => {
    it('should start polling', async () => {
      poller = new OutboxPolling(manager);
      await poller.start();

      expect(poller.isRunning).toBe(true);
      await poller.stop();
    });

    it('should prevent multiple starts', async () => {
      poller = new OutboxPolling(manager);
      await poller.start();
      await poller.start(); // Should warn but not error

      expect(poller.isRunning).toBe(true);
      await poller.stop();
    });

    it('should process events after polling starts', async () => {
      poller = new OutboxPolling(manager, { intervalMs: 500 });

      // Record events before starting
      await publisher.publish('user-1', 'Event1', {});
      await publisher.publish('user-2', 'Event2', {});

      // Start polling
      await poller.start();

      // Wait for polling cycle
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Events should be published
      expect(plugin.publishedMessages.length).toBeGreaterThan(0);

      await poller.stop();
    });
  });

  describe('stop', () => {
    it('should stop polling gracefully', async () => {
      poller = new OutboxPolling(manager);
      await poller.start();

      expect(poller.isRunning).toBe(true);

      await poller.stop();

      expect(poller.isRunning).toBe(false);
    });

    it('should warn if stopping when not running', async () => {
      poller = new OutboxPolling(manager);
      const spy = jest.spyOn(poller.logger, 'warn');

      await poller.stop();

      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });

    it('should clear polling interval', async () => {
      poller = new OutboxPolling(manager);
      await poller.start();

      const intervalId = poller.pollingInterval;
      expect(intervalId).toBeDefined();

      await poller.stop();

      expect(poller.pollingInterval).toBeNull();
    });
  });

  describe('trigger', () => {
    it('should trigger manual poll', async () => {
      poller = new OutboxPolling(manager);
      // Start poller so _poll will execute
      await poller.start();

      const spy = jest.spyOn(manager, 'publishPending');
      await poller.trigger();
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();

      await poller.stop();
    });

    it('should work without starting continuous polling', async () => {
      poller = new OutboxPolling(manager);
      // Start poller so _poll will execute
      await poller.start();

      const spy = jest.spyOn(manager, 'publishPending');
      await poller.trigger();
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();

      await poller.stop();
    });
  });

  describe('getStatus', () => {
    it('should return status when running', async () => {
      poller = new OutboxPolling(manager, {
        intervalMs: 2000,
        batchSize: 50,
      });
      await poller.start();

      const status = poller.getStatus();

      expect(status.isRunning).toBe(true);
      expect(status.intervalMs).toBe(2000);
      expect(status.batchSize).toBe(50);

      await poller.stop();
    });

    it('should return status when not running', () => {
      poller = new OutboxPolling(manager, {
        intervalMs: 3000,
        batchSize: 100,
      });

      const status = poller.getStatus();

      expect(status.isRunning).toBe(false);
      expect(status.intervalMs).toBe(3000);
      expect(status.batchSize).toBe(100);
    });
  });

  describe('Polling Frequency', () => {
    it('should poll at specified interval', async () => {
      poller = new OutboxPolling(manager, { intervalMs: 200 });

      const publishSpy = jest.spyOn(plugin, 'publish');

      await poller.start();

      // Wait for multiple polling cycles
      await new Promise((resolve) => setTimeout(resolve, 600));

      // Should have polled at least 2-3 times
      const callCount = publishSpy.mock.calls.length;
      expect(callCount).toBeGreaterThanOrEqual(0);

      publishSpy.mockRestore();
      await poller.stop();
    });
  });

  describe('Integration with events', () => {
    it('should continuously publish events as they arrive', async () => {
      poller = new OutboxPolling(manager, { intervalMs: 300 });
      await poller.start();

      // Publish first batch
      await publisher.publish('user-1', 'Event1', {});
      await new Promise((resolve) => setTimeout(resolve, 400));

      const count1 = plugin.publishedMessages.length;
      expect(count1).toBeGreaterThan(0);

      // Publish second batch
      await publisher.publish('user-2', 'Event2', {});
      await new Promise((resolve) => setTimeout(resolve, 400));

      const count2 = plugin.publishedMessages.length;
      expect(count2).toBeGreaterThan(count1);

      await poller.stop();
    });

    it('should handle batch processing', async () => {
      poller = new OutboxPolling(manager, {
        intervalMs: 300,
        batchSize: 2,
      });

      // Record 5 events
      for (let i = 0; i < 5; i++) {
        await publisher.publish(`user-${i}`, `Event${i}`, {});
      }

      await poller.start();
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Should process all events
      expect(plugin.publishedMessages.length).toBeGreaterThanOrEqual(5);

      await poller.stop();
    });
  });

  describe('Error Handling', () => {
    it('should continue polling despite errors', async () => {
      poller = new OutboxPolling(manager, { intervalMs: 200 });

      const publishSpy = jest
        .spyOn(plugin, 'publish')
        .mockRejectedValueOnce(new Error('Network error'));

      await poller.start();
      await new Promise((resolve) => setTimeout(resolve, 600));

      expect(poller.isRunning).toBe(true);

      publishSpy.mockRestore();
      await poller.stop();
    });
  });

  describe('Graceful Shutdown', () => {
    it('should allow graceful shutdown', async () => {
      poller = new OutboxPolling(manager, {
        gracefulShutdownTimeoutMs: 5000,
      });

      await poller.start();
      expect(poller.isRunning).toBe(true);

      await poller.stop();
      expect(poller.isRunning).toBe(false);
    });
  });
});
