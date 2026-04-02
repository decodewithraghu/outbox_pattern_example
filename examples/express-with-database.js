/**
 * Express.js Integration with Database
 * Demonstrates outbox pattern with SQLite persistence
 * 
 * Run: node examples/express-with-database.js
 * Test: http://localhost:3000/stats
 */

const express = require('express');
const DatabaseService = require('../src/database/DatabaseService');
const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  RedisPlugin,
} = require('../src/index');
const InMemoryRepository = require('../src/repositories/InMemoryRepository');

// === Setup ===
const app = express();
app.use(express.json());

let outboxPublisher;
let outboxPoller;
let db;

async function initializeOutbox() {
  // Initialize database
  db = new DatabaseService('./data/outbox.db');
  await db.initialize();

  const repository = new InMemoryRepository();

  const plugin = new RedisPlugin({
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
  });

  try {
    await plugin.connect();
  } catch (error) {
    console.warn('⚠️ Redis not available, using mock plugin');
  }

  const manager = new OutboxManager(repository, plugin, {
    maxRetries: 3,
    retryDelayMs: 5000,
    batchSize: 100,
    onBeforePublish: async (event) => {
      try {
        await db.recordEvent(
          event.aggregateId,
          event.eventType,
          event.payload,
          event.metadata,
          3
        );
      } catch (err) {
        console.error('Database error:', err.message);
      }
    },
    onPublishSuccess: async (event) => {
      try {
        await db.updateEventStatus(event.id, 'published', {
          broker: 'redis',
        });
      } catch (err) {
        console.error('Database error:', err.message);
      }
    },
    onPublishFailure: async (event, error) => {
      try {
        await db.incrementRetryCount(event.id);
        const updatedEvent = await db.getEvent(event.id);
        if (updatedEvent && updatedEvent.retryCount >= 3) {
          await db.updateEventStatus(event.id, 'failed', {
            error: error.message,
          });
        }
      } catch (err) {
        console.error('Database error:', err.message);
      }
    },
  });

  outboxPublisher = new OutboxPublisher(manager);

  outboxPoller = new OutboxPolling(manager, {
    intervalMs: 5000,
    batchSize: 50,
  });

  await outboxPoller.start();

  console.log('✓ Outbox initialized with database persistence');
  console.log('✓ Database: ./data/outbox.db');
}

// === API Endpoints ===

/**
 * POST /events - Record a single event
 */
app.post('/events', async (req, res) => {
  try {
    const startTime = Date.now();
    const { aggregateId, eventType, payload, metadata } = req.body;

    if (!aggregateId || !eventType || !payload) {
      return res.status(400).json({
        error: 'aggregateId, eventType, and payload are required',
      });
    }

    const event = await outboxPublisher.publish(
      aggregateId,
      eventType,
      payload,
      metadata
    );

    const responseTime = Date.now() - startTime;

    res.status(201).json({
      success: true,
      eventId: event.id,
      responseTime,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /events/batch - Record multiple events
 */
app.post('/events/batch', async (req, res) => {
  try {
    const startTime = Date.now();
    const { aggregateId, events } = req.body;

    if (!aggregateId || !events || !Array.isArray(events)) {
      return res.status(400).json({
        error: 'aggregateId and events array are required',
      });
    }

    const recorded = await outboxPublisher.publishMultiple(aggregateId, events);

    const responseTime = Date.now() - startTime;

    res.status(201).json({
      success: true,
      count: recorded.length,
      eventIds: recorded.map((e) => e.id),
      responseTime,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /events/flush - Force publish pending events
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
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /events/failed - Get all failed events
 */
app.get('/events/failed', async (req, res) => {
  try {
    const failedEvents = await db.getFailedEvents(100);
    res.json({
      count: failedEvents.length,
      events: failedEvents.map((e) => ({
        id: e.id,
        aggregateId: e.aggregateId,
        eventType: e.eventType,
        status: e.status,
        retryCount: e.retryCount,
        maxRetries: e.maxRetries,
        lastError: e.lastError,
        failedAt: e.failedAt,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /events/:id/resubmit - Resubmit a failed event
 */
app.post('/events/:id/resubmit', async (req, res) => {
  try {
    const { id } = req.params;
    const event = await db.resubmitEvent(id);
    res.json({
      success: true,
      message: 'Event resubmitted',
      eventId: event.id,
      status: event.status,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /events/:id/audit - Get audit trail
 */
app.get('/events/:id/audit', async (req, res) => {
  try {
    const { id } = req.params;
    const audit = await db.getAuditTrail(id);
    res.json({ audit });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /stats - Get event statistics
 */
app.get('/stats', async (req, res) => {
  try {
    const stats = await db.getEventStats();
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /health/outbox - Health check
 */
app.get('/health/outbox', async (req, res) => {
  try {
    const health = await outboxPublisher.getHealth();
    res.json(health);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /status/polling - Polling status
 */
app.get('/status/polling', (req, res) => {
  res.json(outboxPoller.getStatus());
});

// === Graceful Shutdown ===
process.on('SIGTERM', async () => {
  console.log('\nSIGTERM received. Shutting down gracefully...');
  if (outboxPoller) await outboxPoller.stop();
  if (db) await db.close();
  process.exit(0);
});

// === Start Server ===
const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await initializeOutbox();
    app.listen(PORT, () => {
      console.log(`✓ Server running on http://localhost:${PORT}`);
      console.log(`\n📊 Available endpoints:`);
      console.log(`   POST   /events                - Record single event`);
      console.log(`   POST   /events/batch          - Record multiple events`);
      console.log(`   POST   /events/flush          - Force publish`);
      console.log(`   GET    /events/failed         - List failed events`);
      console.log(`   POST   /events/:id/resubmit   - Resubmit event`);
      console.log(`   GET    /events/:id/audit      - View audit trail`);
      console.log(`   GET    /stats                 - View statistics`);
      console.log(`   GET    /health/outbox         - Health check`);
      console.log(`   GET    /status/polling        - Polling status\n`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
})();

module.exports = app;
