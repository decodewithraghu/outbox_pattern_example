# Outbox Pattern Module

A production-ready, generic outbox pattern implementation for Node.js with plugin architecture supporting Kafka, Azure Event Hubs, and Redis.

## Overview

The **Outbox Pattern** ensures reliable event publishing in distributed systems by:
1. Recording events in a local database transaction
2. Publishing events asynchronously through a background service
3. Handling retries and failures gracefully
4. Supporting multiple message brokers through a plugin architecture

## Features

✅ **Plugin Architecture** - Extensible design for any message broker  
✅ **Multiple Broker Support** - Kafka, Event Hubs, Redis out-of-the-box  
✅ **Retry Logic** - Configurable exponential backoff and max retries  
✅ **Background Polling** - Long-running service for event publishing  
✅ **Health Checks** - Monitor outbox and broker health  
✅ **Generic Module** - Drop-in integration for any Node.js project  
✅ **TypeScript-Ready** - Clear interfaces and patterns  

## Installation

```bash
npm install outbox-pattern
```

### Optional Dependencies

```bash
# For Kafka support
npm install kafkajs

# For Azure Event Hubs support
npm install @azure/event-hubs

# For Redis support
npm install redis
```

## Quick Start

### Basic Usage

```javascript
const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
} = require('outbox-pattern');

const InMemoryRepository = require('outbox-pattern/src/repositories/InMemoryRepository');

// 1. Initialize
const repository = new InMemoryRepository();
const kafkaPlugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
await kafkaPlugin.connect();

// 2. Create manager
const outboxManager = new OutboxManager(repository, kafkaPlugin);

// 3. Create publisher
const publisher = new OutboxPublisher(outboxManager);

// 4. Publish events
await publisher.publish('user-123', 'UserCreated', {
  name: 'John Doe',
  email: 'john@example.com',
});

// 5. Start background polling
const poller = new OutboxPolling(outboxManager, { intervalMs: 5000 });
await poller.start();
```

## Architecture

### Core Components

#### OutboxManager
Manages the complete lifecycle of outbox events:
- Recording events
- Publishing pending events
- Error handling and retries
- Event archival

#### OutboxPublisher
Simple interface for applications to publish events:
- Single event publishing
- Batch event publishing
- Health monitoring
- Manual flush

#### OutboxPolling
Background service for continuous event publishing:
- Configurable polling interval
- Graceful shutdown
- In-flight request handling

### Plugin System

#### Built-in Plugins
- **KafkaPlugin** - Apache Kafka
- **EventHubPlugin** - Azure Event Hubs
- **RedisPlugin** - Redis Streams

#### Creating Custom Plugins

```javascript
const BasePlugin = require('outbox-pattern/src/plugins/BasePlugin');

class MyCustomPlugin extends BasePlugin {
  constructor(options = {}) {
    super('my-broker', options);
  }

  async connect() {
    // Initialize connection
  }

  async disconnect() {
    // Clean up
  }

  async publish(topic, message, metadata = {}) {
    // Publish message
  }

  async healthCheck() {
    // Check health
  }
}
```

### Repository Pattern

Repositories handle event persistence. Implementations provided:
- **InMemoryRepository** - In-memory storage (for testing)
- **MongoDBRepository** - MongoDB persistence
- **PostgreSQLRepository** - PostgreSQL persistence

Create your own by implementing:
```javascript
class MyRepository {
  async save(event) { }
  async findPending(limit) { }
  async update(id, updates) { }
  // ... other methods
}
```

## API Reference

### OutboxPublisher

```javascript
// Publish single event
await publisher.publish(aggregateId, eventType, payload, metadata);

// Publish multiple events
await publisher.publishMultiple(aggregateId, [
  { eventType: 'Event1', payload: {...} },
  { eventType: 'Event2', payload: {...} },
]);

// Flush pending events
const result = await publisher.flush();
// { published: 5, failed: 0 }

// Health check
const health = await publisher.getHealth();
// { status: 'healthy', pendingCount: 0, failedCount: 0 }
```

### OutboxManager

```javascript
// Record event
await manager.recordEvent({
  aggregateId: 'user-123',
  eventType: 'UserCreated',
  payload: { name: 'John' },
  metadata: { source: 'api' },
});

// Publish pending
const result = await manager.publishPending({ batchSize: 100 });

// Get event
const event = await manager.getEvent(eventId);

// Get failed events
const failed = await manager.getFailedEvents(limit);

// Retry failed event
await manager.retryEvent(eventId);

// Archive old events
await manager.archivePublished(olderThanDays);
```

### OutboxPolling

```javascript
// Start polling
await poller.start();

// Stop polling gracefully
await poller.stop();

// Get status
const status = poller.getStatus();

// Manual trigger
await poller.trigger();
```

## Integration Examples

### Express.js

See [examples/express-integration.js](examples/express-integration.js)

```bash
PORT=3000 BROKER_TYPE=kafka node examples/express-integration.js
```

Endpoints:
- `POST /events` - Publish single event
- `POST /events/batch` - Publish multiple events
- `POST /events/flush` - Flush pending events
- `GET /health/outbox` - Check outbox health
- `GET /status/polling` - Check polling status

### Custom Plugin

See [examples/custom-plugin-example.js](examples/custom-plugin-example.js)

## Configuration

### OutboxManager Options

```javascript
new OutboxManager(repository, plugin, {
  maxRetries: 3,           // Max retry attempts
  retryDelayMs: 5000,      // Delay between retries
  batchSize: 100,          // Events per batch
  serializer: custom,      // Custom serializer
  logger: custom,          // Custom logger
});
```

### OutboxPolling Options

```javascript
new OutboxPolling(manager, {
  intervalMs: 5000,                    // Poll interval
  batchSize: 100,                      // Events per poll
  gracefulShutdownTimeoutMs: 30000,   // Shutdown timeout
});
```

### Broker Plugin Options

**KafkaPlugin:**
```javascript
new KafkaPlugin({
  brokers: ['localhost:9092'],
  clientId: 'outbox-client',
  kafkaConfig: { /* ... */ },
  producerConfig: { /* ... */ },
});
```

**EventHubPlugin:**
```javascript
new EventHubPlugin({
  connectionString: 'Endpoint=...',
  eventHubName: 'my-hub',
});
```

**RedisPlugin:**
```javascript
new RedisPlugin({
  host: 'localhost',
  port: 6379,
  db: 0,
  password: 'secret',
});
```

## Error Handling

```javascript
const { OutboxError } = require('outbox-pattern');

try {
  await publisher.publish(...);
} catch (error) {
  if (error instanceof OutboxError) {
    console.error(error.code);      // Error code
    console.error(error.message);   // Error message
    console.error(error.originalError); // Original error
  }
}
```

## Monitoring

### Health Checks

```javascript
const health = await publisher.getHealth();
// {
//   status: 'healthy',
//   failedCount: 0,
//   pendingCount: 5,
//   brokerPlugin: 'kafka'
// }
```

### Event Status

Events have statuses:
- `pending` - Waiting to be published
- `published` - Successfully published
- `failed` - Failed after max retries
- `archived` - Old published events

## Best Practices

1. **Run Polling Independently** - Use separate process/pod for OutboxPolling
2. **Monitor Failed Events** - Set up alerts for failed status
3. **Archive Regularly** - Clean up old events to manage database size
4. **Configure Retries** - Adjust maxRetries and retryDelayMs for your use case
5. **Use Transactions** - Record events and business logic in same transaction
6. **Custom Plugins** - Extend BasePlugin for custom brokers
7. **Graceful Shutdown** - Always call `poller.stop()` on shutdown

## Database Migrations

### PostgreSQL

```sql
CREATE TABLE outbox_events (
  id VARCHAR(36) PRIMARY KEY,
  aggregate_id VARCHAR(255) NOT NULL,
  event_type VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  metadata JSONB,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  retries INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  published_at TIMESTAMP,
  error TEXT,
  INDEX idx_status_created (status, created_at),
  INDEX idx_aggregate_id (aggregate_id)
);
```

### MongoDB

```javascript
db.outbox_events.createIndex({ status: 1, createdAt: 1 });
db.outbox_events.createIndex({ aggregateId: 1 });
db.outbox_events.createIndex({ id: 1 }, { unique: true });
```

## License

MIT

## Contributing

Contributions welcome! Please ensure:
- Code follows existing patterns
- Tests pass
- Documentation is updated
- Plugin implementations extend BasePlugin
