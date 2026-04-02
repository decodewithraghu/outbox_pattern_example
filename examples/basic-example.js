/**
 * Basic Example - Using Outbox Pattern with Kafka
 * This demonstrates how to integrate the outbox pattern module into your application
 */

const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
} = require('../src/index');

const InMemoryRepository = require('../src/repositories/InMemoryRepository');

async function main() {
  console.log('=== Outbox Pattern Example ===\n');

  try {
    // Step 1: Initialize repository (in-memory for this example)
    const repository = new InMemoryRepository();

    // Step 2: Initialize broker plugin (Kafka in this example)
    const kafkaPlugin = new KafkaPlugin({
      brokers: ['localhost:9092'],
      clientId: 'outbox-example',
    });

    // For demo purposes, we'll skip actual Kafka connection
    // In production, uncomment the line below
    // await kafkaPlugin.connect();

    // Step 3: Create OutboxManager
    const outboxManager = new OutboxManager(repository, kafkaPlugin, {
      maxRetries: 3,
      retryDelayMs: 5000,
      batchSize: 100,
    });

    // Step 4: Create publisher for application use
    const publisher = new OutboxPublisher(outboxManager);

    // Step 5: Create polling service for background publishing
    const poller = new OutboxPolling(outboxManager, {
      intervalMs: 5000,
      batchSize: 50,
    });

    // === Usage Example ===
    console.log('1. Recording events...');
    await publisher.publish('user-123', 'UserCreated', {
      name: 'John Doe',
      email: 'john@example.com',
    });

    await publisher.publishMultiple('user-123', [
      {
        eventType: 'UserEmailVerified',
        payload: { email: 'john@example.com' },
      },
      {
        eventType: 'UserProfileCompleted',
        payload: { bio: 'Software Engineer' },
      },
    ]);

    console.log('✓ Events recorded\n');

    // Step 6: View pending events
    console.log('2. Viewing pending events...');
    const health = await publisher.getHealth();
    console.log('Health:', health);
    console.log(`Pending events: ${health.pendingCount}\n`);

    // Step 7: Manual flush (or let the poller handle it)
    console.log('3. Flushing pending events...');
    const result = await publisher.flush();
    console.log(
      `Flushed: ${result.published} published, ${result.failed} failed\n`
    );

    // Step 8: Start background polling (in production)
    console.log('4. Starting background polling service...');
    // await poller.start();
    // console.log('Polling started. Running for 30 seconds...\n');
    // await new Promise(resolve => setTimeout(resolve, 30000));
    // await poller.stop();
    console.log('(Polling skipped for demo)\n');

    // Step 9: Check health
    console.log('5. Final health check...');
    const finalHealth = await publisher.getHealth();
    console.log('Final Health:', finalHealth);

    console.log('\n=== Example Complete ===');
  } catch (error) {
    console.error('Example error:', error.message);
    process.exit(1);
  }
}

main();
