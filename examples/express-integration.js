/**
 * Express.js Integration Example
 * Demonstrates how to integrate the outbox pattern into an Express application
 */

const express = require('express');
const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
  RedisPlugin,
  EventHubPlugin,
} = require('../src/index');
const InMemoryRepository = require('../src/repositories/InMemoryRepository');

// === Setup ===
const app = express();
app.use(express.json());

// Initialize outbox infrastructure
let outboxPublisher;
let outboxPoller;

async function initializeOutbox(brokerType = 'redis') {
  const repository = new InMemoryRepository();

  let plugin;
  switch (brokerType) {
    case 'redis':
      plugin = new RedisPlugin({
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
      });
      break;
    case 'eventhub':
      plugin = new EventHubPlugin({
        connectionString: process.env.EVENTHUB_CONNECTION_STRING,
        eventHubName: process.env.EVENTHUB_NAME,
      });
      break;
    case 'kafka':
    default:
      plugin = new KafkaPlugin({
        brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
      });
  }

  // Connect plugin
  await plugin.connect();

  // Create manager and publisher
  const manager = new OutboxManager(repository, plugin, {
    maxRetries: 3,
    retryDelayMs: 5000,
    batchSize: 100,
  });

  outboxPublisher = new OutboxPublisher(manager);

  // Start polling service
  outboxPoller = new OutboxPolling(manager, {
    intervalMs: 5000,
    batchSize: 50,
  });

  await outboxPoller.start();

  console.log(`✓ Outbox initialized with ${brokerType} broker`);
}

// === API Endpoints ===

/**
 * Publish a single event
 * POST /events
 */
app.post('/events', async (req, res) => {
  try {
    const { aggregateId, eventType, payload, metadata } = req.body;

    if (!aggregateId || !eventType || !payload) {
      return res.status(400).json({
        error: 'Missing required fields: aggregateId, eventType, payload',
      });
    }

    const event = await outboxPublisher.publish(
      aggregateId,
      eventType,
      payload,
      metadata
    );

    res.status(201).json({
      success: true,
      event: event.id,
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

/**
 * Publish multiple events atomically
 * POST /events/batch
 */
app.post('/events/batch', async (req, res) => {
  try {
    const { aggregateId, events } = req.body;

    if (!aggregateId || !events || !Array.isArray(events)) {
      return res.status(400).json({
        error: 'Missing required fields: aggregateId, events (array)',
      });
    }

    const recorded = await outboxPublisher.publishMultiple(
      aggregateId,
      events
    );

    res.status(201).json({
      success: true,
      count: recorded.length,
      eventIds: recorded.map((e) => e.id),
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

/**
 * Flush pending events immediately
 * POST /events/flush
 */
app.post('/events/flush', async (req, res) => {
  try {
    const result = await outboxPublisher.flush();
    res.json({
      success: true,
      published: result.published,
      failed: result.failed,
    });
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

/**
 * Get outbox health
 * GET /health/outbox
 */
app.get('/health/outbox', async (req, res) => {
  try {
    const health = await outboxPublisher.getHealth();
    const status = health.status === 'healthy' ? 200 : 503;
    res.status(status).json(health);
  } catch (error) {
    res.status(500).json({
      error: error.message,
    });
  }
});

/**
 * Get polling status
 * GET /status/polling
 */
app.get('/status/polling', (req, res) => {
  res.json(outboxPoller.getStatus());
});

// === Graceful Shutdown ===
process.on('SIGTERM', async () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  if (outboxPoller) {
    await outboxPoller.stop();
  }
  process.exit(0);
});

// === Start Server ===
const PORT = process.env.PORT || 3000;

(async () => {
  try {
    const brokerType = process.env.BROKER_TYPE || 'redis';
    await initializeOutbox(brokerType);

    app.listen(PORT, () => {
      console.log(`✓ Server running on port ${PORT}`);
      console.log(`✓ Outbox pattern ready`);
    });
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
})();

module.exports = app;
