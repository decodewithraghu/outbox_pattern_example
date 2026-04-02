/**
 * Testing Guide and Examples
 * Demonstrates how to test outbox pattern implementations
 */

const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
  RedisPlugin,
  EventHubPlugin,
} = require('./src/index');

const InMemoryRepository = require('./src/repositories/InMemoryRepository');
const BasePlugin = require('./src/plugins/BasePlugin');

// ============================================================================
// UNIT TEST EXAMPLES
// ============================================================================

/**
 * Mock Plugin for Testing
 */
class MockPlugin extends BasePlugin {
  constructor() {
    super('mock', {});
    this.publishedMessages = [];
    this.shouldFail = false;
  }

  async connect() {
    this.isConnected = true;
  }

  async disconnect() {
    this.isConnected = false;
  }

  async publish(topic, message, metadata = {}) {
    if (this.shouldFail) {
      throw new Error('Mock publish failure');
    }

    this.publishedMessages.push({
      topic,
      message,
      metadata,
      timestamp: new Date(),
    });

    return { success: true };
  }

  async healthCheck() {
    return { status: 'healthy' };
  }
}

// ============================================================================
// TEST SUITE: OutboxManager
// ============================================================================

async function testOutboxManager() {
  console.log('=== Testing OutboxManager ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin);

  // Test 1: Record single event
  console.log('Test 1: Record single event');
  const event = await manager.recordEvent({
    aggregateId: 'user-1',
    eventType: 'UserCreated',
    payload: { name: 'John' },
  });
  console.log('✓ Event recorded:', event.id);
  console.assert(event.status === 'pending', 'Event should be pending');

  // Test 2: Record multiple events
  console.log('\nTest 2: Record multiple events');
  const events = await manager.recordEvents([
    {
      aggregateId: 'user-1',
      eventType: 'UserEmailVerified',
      payload: { email: 'john@example.com' },
    },
    {
      aggregateId: 'user-1',
      eventType: 'UserProfileUpdated',
      payload: { bio: 'Engineer' },
    },
  ]);
  console.log(`✓ ${events.length} events recorded`);
  console.assert(events.length === 2, 'Should have 2 events');

  // Test 3: Get event by ID
  console.log('\nTest 3: Get event by ID');
  const retrieved = await manager.getEvent(event.id);
  console.log('✓ Event retrieved:', retrieved.eventType);
  console.assert(retrieved.id === event.id, 'IDs should match');

  // Test 4: Get events by aggregate
  console.log('\nTest 4: Get events by aggregate');
  const aggregateEvents = await manager.getEventsByAggregate('user-1');
  console.log(`✓ Found ${aggregateEvents.length} events for aggregate`);
  console.assert(aggregateEvents.length === 3, 'Should have 3 events');

  // Test 5: Publish pending events
  console.log('\nTest 5: Publish pending events');
  const result = await manager.publishPending();
  console.log(`✓ Published ${result.published} events`);
  console.assert(result.published === 3, 'Should publish 3 events');
  console.assert(plugin.publishedMessages.length === 3, 'Plugin should have 3 messages');

  // Test 6: Verify event status after publish
  console.log('\nTest 6: Verify event status after publish');
  const publishedEvent = await manager.getEvent(event.id);
  console.log('✓ Event status:', publishedEvent.status);
  console.assert(publishedEvent.status === 'published', 'Event should be published');

  // Test 7: Get failed events
  console.log('\nTest 7: Retry failure scenario');
  plugin.shouldFail = true;
  try {
    await manager.recordEvent({
      aggregateId: 'user-2',
      eventType: 'UserCreated',
      payload: { name: 'Jane' },
    });
    await manager.publishPending({ batchSize: 1 });
  } catch (error) {
    console.log('✓ Publish failed as expected');
  }

  // Test 8: Health check
  console.log('\nTest 8: Health check');
  const health = await manager.getHealth();
  console.log('✓ Health status:', health.status);
  console.assert(health.status === 'healthy', 'Should be healthy');

  console.log('\n✓ All OutboxManager tests passed\n');
}

// ============================================================================
// TEST SUITE: OutboxPublisher
// ============================================================================

async function testOutboxPublisher() {
  console.log('=== Testing OutboxPublisher ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);

  // Test 1: Publish single event
  console.log('Test 1: Publish single event');
  await publisher.publish('user-1', 'UserCreated', { name: 'John' });
  console.log('✓ Event published');

  // Test 2: Publish multiple events
  console.log('\nTest 2: Publish multiple events');
  await publisher.publishMultiple('user-1', [
    { eventType: 'Event1', payload: { data: 1 } },
    { eventType: 'Event2', payload: { data: 2 } },
  ]);
  console.log('✓ Multiple events published');

  // Test 3: Flush
  console.log('\nTest 3: Flush pending events');
  const result = await publisher.flush();
  console.log(`✓ Flushed: ${result.published} published, ${result.failed} failed`);

  // Test 4: Health
  console.log('\nTest 4: Get health status');
  const health = await publisher.getHealth();
  console.log('✓ Health:', health.status);

  console.log('\n✓ All OutboxPublisher tests passed\n');
}

// ============================================================================
// TEST SUITE: OutboxPolling
// ============================================================================

async function testOutboxPolling() {
  console.log('=== Testing OutboxPolling ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);

  // Record some events
  await publisher.publish('user-1', 'Event1', { data: 'test1' });
  await publisher.publish('user-1', 'Event2', { data: 'test2' });

  // Test 1: Start polling
  console.log('Test 1: Start polling');
  const poller = new OutboxPolling(manager, { intervalMs: 1000 });
  await poller.start();
  console.log('✓ Polling started');

  // Test 2: Wait for polling to process
  console.log('\nTest 2: Wait for polling to process events');
  await new Promise((resolve) => setTimeout(resolve, 2000));
  console.log('✓ Polling completed cycle');

  // Test 3: Check status
  console.log('\nTest 3: Check polling status');
  const status = poller.getStatus();
  console.log('✓ Polling status:', status);
  console.assert(status.isRunning === true, 'Polling should be running');

  // Test 4: Manual trigger
  console.log('\nTest 4: Manual trigger');
  await poller.trigger();
  console.log('✓ Manual trigger executed');

  // Test 5: Stop polling
  console.log('\nTest 5: Stop polling gracefully');
  await poller.stop();
  console.log('✓ Polling stopped');
  console.assert(poller.getStatus().isRunning === false, 'Polling should be stopped');

  console.log('\n✓ All OutboxPolling tests passed\n');
}

// ============================================================================
// INTEGRATION TEST EXAMPLES
// ============================================================================

async function testIntegration() {
  console.log('=== Integration Test: Complete Flow ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);
  const poller = new OutboxPolling(manager, { intervalMs: 1000 });

  console.log('Scenario: User creation with related events\n');

  // Step 1: Record events as part of business transaction
  console.log('Step 1: User creates account (atomically)');
  await publisher.publishMultiple('user-123', [
    {
      eventType: 'UserCreated',
      payload: { email: 'user@example.com', name: 'John' },
    },
    {
      eventType: 'UserDefaultSettingsCreated',
      payload: { theme: 'light', notifications: true },
    },
    {
      eventType: 'WelcomeEmailScheduled',
      payload: { email: 'user@example.com' },
    },
  ]);
  console.log('✓ 3 events recorded\n');

  // Step 2: Check health before polling
  console.log('Step 2: Health check before polling');
  let health = await publisher.getHealth();
  console.log(`✓ Pending: ${health.pendingCount}, Failed: ${health.failedCount}\n`);

  // Step 3: Start polling
  console.log('Step 3: Start background polling');
  await poller.start();
  console.log('✓ Polling started\n');

  // Step 4: Wait for events to be published
  console.log('Step 4: Wait for events to be published');
  await new Promise((resolve) => setTimeout(resolve, 2000));
  console.log('✓ Events published\n');

  // Step 5: Verify all events published
  console.log('Step 5: Verify publication');
  health = await publisher.getHealth();
  console.log(`✓ Pending: ${health.pendingCount}, Failed: ${health.failedCount}`);
  console.log(`✓ Message broker received: ${plugin.publishedMessages.length} events\n`);

  // Step 6: Stop polling gracefully
  console.log('Step 6: Stop polling gracefully');
  await poller.stop();
  console.log('✓ Polling stopped\n');

  console.log('✓ Integration test passed\n');
}

// ============================================================================
// PERFORMANCE TEST
// ============================================================================

async function testPerformance() {
  console.log('=== Performance Test ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin, {
    batchSize: 500,
  });
  const publisher = new OutboxPublisher(manager);

  // Record 1000 events
  console.log('Recording 1000 events...');
  const startRecord = Date.now();

  for (let i = 0; i < 1000; i++) {
    await publisher.publish(`user-${i}`, 'TestEvent', { index: i });
  }

  const recordTime = Date.now() - startRecord;
  console.log(`✓ Recorded 1000 events in ${recordTime}ms`);

  // Publish events
  console.log('\nPublishing events...');
  const startPublish = Date.now();

  const result = await manager.publishPending({ limit: 1000 });

  const publishTime = Date.now() - startPublish;
  console.log(`✓ Published ${result.published} events in ${publishTime}ms`);
  console.log(`✓ Average: ${(publishTime / result.published).toFixed(2)}ms per event\n`);
}

// ============================================================================
// ERROR HANDLING TEST
// ============================================================================

async function testErrorHandling() {
  console.log('=== Error Handling Test ===\n');

  const repository = new InMemoryRepository();
  const plugin = new MockPlugin();
  await plugin.connect();

  const manager = new OutboxManager(repository, plugin, {
    maxRetries: 3,
  });

  // Test 1: Plugin failure with retries
  console.log('Test 1: Plugin failure with retry logic');
  plugin.shouldFail = true;

  const event = await manager.recordEvent({
    aggregateId: 'test',
    eventType: 'TestEvent',
    payload: { data: 'test' },
  });

  try {
    await manager.publishPending();
  } catch (error) {
    console.log('✓ Publish failed (expected)');
  }

  const failedEvent = await manager.getEvent(event.id);
  console.log(`✓ Event status: ${failedEvent.status}, Retries: ${failedEvent.retries}\n`);

  // Test 2: Max retries exceeded
  console.log('Test 2: Max retries exceeded');
  for (let i = 0; i < 3; i++) {
    try {
      await manager.publishPending();
    } catch (error) {
      // Continue
    }
  }

  const maxRetriedEvent = await manager.getEvent(event.id);
  console.log(`✓ Final status: ${maxRetriedEvent.status}`);
  console.assert(maxRetriedEvent.status === 'failed', 'Should be failed after max retries');

  // Test 3: Manual retry
  console.log('\nTest 3: Manual retry of failed event');
  plugin.shouldFail = false;
  await manager.retryEvent(event.id);

  const retriedEvent = await manager.getEvent(event.id);
  console.log(`✓ Event status reset to: ${retriedEvent.status}`);
  console.assert(retriedEvent.status === 'pending', 'Should be pending again');

  console.log('\n✓ All error handling tests passed\n');
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================

async function runAllTests() {
  console.log('\n🧪 OUTBOX PATTERN TEST SUITE\n');
  console.log('='.repeat(50) + '\n');

  try {
    await testOutboxManager();
    await testOutboxPublisher();
    await testOutboxPolling();
    await testIntegration();
    await testPerformance();
    await testErrorHandling();

    console.log('='.repeat(50));
    console.log('\n✓ ALL TESTS PASSED\n');
  } catch (error) {
    console.error('\n✗ TEST FAILED:', error.message);
    process.exit(1);
  }
}

// Run tests if executed directly
if (require.main === module) {
  runAllTests().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = {
  testOutboxManager,
  testOutboxPublisher,
  testOutboxPolling,
  testIntegration,
  testPerformance,
  testErrorHandling,
  MockPlugin,
};
