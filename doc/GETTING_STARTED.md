# Getting Started Guide

## Installation & Setup

### 1. Install the Module

```bash
npm install outbox-pattern
```

### 2. Install Broker Dependencies

Choose based on your message broker:

```bash
# For Kafka
npm install kafkajs

# For Azure Event Hubs
npm install @azure/event-hubs

# For Redis
npm install redis
```

### 3. Install Database Adapter

```bash
# For MongoDB
npm install mongodb

# For PostgreSQL
npm install pg
```

## Quick Start (5 minutes)

### Step 1: Create Repository

Choose your database:

**Option A: In-Memory (Development)**
```javascript
const InMemoryRepository = require('outbox-pattern/src/repositories/InMemoryRepository');
const repository = new InMemoryRepository();
```

**Option B: MongoDB (Production)**
```javascript
const { MongoClient } = require('mongodb');
const MongoDBRepository = require('outbox-pattern/src/repositories/MongoDBRepository');

const mongoClient = new MongoClient('mongodb://localhost:27017');
await mongoClient.connect();

const repository = new MongoDBRepository(mongoClient);
await repository.initialize();
```

**Option C: PostgreSQL (Production)**
```javascript
const { Pool } = require('pg');
const PostgreSQLRepository = require('outbox-pattern/src/repositories/PostgreSQLRepository');

const pool = new Pool({
  connectionString: 'postgres://user:password@localhost:5432/outbox_db',
});

const repository = new PostgreSQLRepository(pool);
await repository.initialize();
```

### Step 2: Initialize Message Broker

**Kafka:**
```javascript
const { KafkaPlugin } = require('outbox-pattern');

const kafkaPlugin = new KafkaPlugin({
  brokers: ['localhost:9092'],
  clientId: 'my-app',
});

await kafkaPlugin.connect();
```

**Azure Event Hubs:**
```javascript
const { EventHubPlugin } = require('outbox-pattern');

const eventHubPlugin = new EventHubPlugin({
  connectionString: process.env.EVENTHUB_CONNECTION_STRING,
  eventHubName: 'my-events',
});

await eventHubPlugin.connect();
```

**Redis:**
```javascript
const { RedisPlugin } = require('outbox-pattern');

const redisPlugin = new RedisPlugin({
  host: 'localhost',
  port: 6379,
});

await redisPlugin.connect();
```

### Step 3: Create Outbox Manager

```javascript
const { OutboxManager } = require('outbox-pattern');

const outboxManager = new OutboxManager(repository, kafkaPlugin, {
  maxRetries: 3,
  retryDelayMs: 5000,
  batchSize: 100,
});
```

### Step 4: Create Publisher

```javascript
const { OutboxPublisher } = require('outbox-pattern');

const publisher = new OutboxPublisher(outboxManager);
```

### Step 5: Publish Events

```javascript
// Single event
await publisher.publish('user-123', 'UserCreated', {
  name: 'John Doe',
  email: 'john@example.com',
});

// Multiple events atomically
await publisher.publishMultiple('user-123', [
  {
    eventType: 'UserCreated',
    payload: { name: 'John' },
  },
  {
    eventType: 'VerificationEmailSent',
    payload: { email: 'john@example.com' },
  },
]);
```

### Step 6: Start Background Polling

```javascript
const { OutboxPolling } = require('outbox-pattern');

const poller = new OutboxPolling(outboxManager, {
  intervalMs: 5000,  // Poll every 5 seconds
  batchSize: 50,
});

await poller.start();

// On shutdown
process.on('SIGTERM', async () => {
  await poller.stop();
  process.exit(0);
});
```

## Common Patterns

### Pattern 1: Express.js Integration

```javascript
const express = require('express');
const { OutboxPublisher, OutboxPolling, KafkaPlugin } = require('outbox-pattern');

const app = express();
const repository = new InMemoryRepository();
const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });

let publisher, poller;

app.post('/api/users', async (req, res) => {
  try {
    const user = { id: Date.now(), ...req.body };
    
    // Your business logic
    // ... save user to database ...
    
    // Publish event to outbox
    await publisher.publish(`user-${user.id}`, 'UserCreated', user);
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/health', async (req, res) => {
  const health = await publisher.getHealth();
  res.status(health.status === 'healthy' ? 200 : 503).json(health);
});

(async () => {
  await plugin.connect();
  const manager = new OutboxManager(repository, plugin);
  publisher = new OutboxPublisher(manager);
  poller = new OutboxPolling(manager);
  await poller.start();
  
  app.listen(3000);
})();
```

### Pattern 2: Domain-Driven Design

```javascript
class UserAggregate {
  static async create(userId, name, email) {
    // Create aggregate
    const user = new UserAggregate(userId, name, email);
    
    // Record events that occurred
    user.addEvent('UserCreated', { name, email });
    
    // Return with uncommitted events
    return user;
  }
  
  constructor(userId, name, email) {
    this.userId = userId;
    this.name = name;
    this.email = email;
    this.uncommittedEvents = [];
  }
  
  addEvent(eventType, payload) {
    this.uncommittedEvents.push({
      aggregateId: this.userId,
      eventType,
      payload,
    });
  }
  
  async commit(publisher) {
    // Publish all uncommitted events
    for (const event of this.uncommittedEvents) {
      await publisher.publish(
        event.aggregateId,
        event.eventType,
        event.payload
      );
    }
    this.uncommittedEvents = [];
  }
}

// Usage
const user = await UserAggregate.create('user-1', 'John', 'john@example.com');
await user.commit(publisher);
```

### Pattern 3: Sagas & Choreography

```javascript
class UserRegistrationSaga {
  constructor(publisher, eventBus) {
    this.publisher = publisher;
    this.eventBus = eventBus;
  }
  
  async startUserRegistration(userData) {
    const userId = generateId();
    
    // Step 1: Create user
    await this.publisher.publishMultiple(userId, [
      {
        eventType: 'UserCreated',
        payload: userData,
      },
      {
        eventType: 'VerificationEmailScheduled',
        payload: { email: userData.email },
      },
    ]);
    
    // Listen for compensation events
    this.eventBus.on('RegistrationFailed', async (reason) => {
      await this.publisher.publish(userId, 'UserCreationRolledBack', {
        reason,
      });
    });
  }
}
```

### Pattern 4: Event Sourcing

```javascript
class EventStore {
  constructor(repository, publisher) {
    this.repository = repository;
    this.publisher = publisher;
  }
  
  async saveAggregate(aggregateId, version, events) {
    // Save all events to outbox
    await this.publisher.publishMultiple(
      aggregateId,
      events.map(e => ({
        eventType: e.type,
        payload: e.payload,
        metadata: { version },
      }))
    );
  }
  
  async getAggregate(aggregateId) {
    const events = await this.repository.findByAggregateId(aggregateId);
    return events.map(e => ({
      type: e.eventType,
      payload: JSON.parse(e.payload),
    }));
  }
}
```

## Configuration Options

### OutboxManager

```javascript
new OutboxManager(repository, plugin, {
  // Maximum number of retry attempts
  maxRetries: 3,
  
  // Delay between retries in milliseconds
  retryDelayMs: 5000,
  
  // Number of events to process per batch
  batchSize: 100,
  
  // Custom serializer for event payloads
  serializer: customSerializer,
  
  // Custom logger instance
  logger: customLogger,
});
```

### OutboxPolling

```javascript
new OutboxPolling(outboxManager, {
  // Polling interval in milliseconds
  intervalMs: 5000,
  
  // Events per polling cycle
  batchSize: 50,
  
  // Timeout for graceful shutdown
  gracefulShutdownTimeoutMs: 30000,
});
```

### KafkaPlugin

```javascript
new KafkaPlugin({
  // Kafka broker addresses
  brokers: ['localhost:9092', 'kafka2:9092'],
  
  // Client ID for connection
  clientId: 'my-app-client',
  
  // KafkaJS configuration
  kafkaConfig: {
    connectionTimeout: 10000,
    requestTimeout: 30000,
  },
  
  // Producer configuration
  producerConfig: {
    compressionCodec: 1, // Gzip
    maxInFlightRequests: 5,
  },
});
```

## Troubleshooting

### Problem: Events not being published

**Causes:**
1. Polling not started
2. Broker disconnected
3. Database not saving events

**Solution:**
```javascript
// Check health
const health = await publisher.getHealth();
console.log(health); // Shows pending/failed counts

// Check broker
const brokerHealth = await plugin.healthCheck();
console.log(brokerHealth);

// Manually trigger poll
await poller.trigger();
```

### Problem: High memory usage

**Causes:**
1. Too many pending events
2. Polling batch size too large
3. Events not being archived

**Solution:**
```javascript
// Reduce batch size
const poller = new OutboxPolling(manager, { batchSize: 20 });

// Archive old events
await manager.archivePublished(30); // older than 30 days

// Check for stuck events
const failed = await manager.getFailedEvents();
console.log(`Failed events: ${failed.length}`);
```

### Problem: Broker connection failing

**Causes:**
1. Broker not running
2. Network connectivity issues
3. Authentication failed

**Solution:**
```javascript
// Check broker health
try {
  const health = await plugin.healthCheck();
  console.log(health);
} catch (error) {
  console.error('Broker error:', error.message);
}

// Manually reconnect
await plugin.disconnect();
await plugin.connect();
```

## Deployment Checklist

- [ ] Database initialized with outbox table
- [ ] Message broker running and accessible
- [ ] Polling service configured and tested
- [ ] Retry logic configured for your SLAs
- [ ] Monitoring and alerting in place
- [ ] Graceful shutdown hooks added
- [ ] Archive job scheduled (if not embedded)
- [ ] Error logging configured
- [ ] Health check endpoints added
- [ ] Documentation updated with broker/DB choices

## Performance Tuning

### For High Throughput

```javascript
const manager = new OutboxManager(repository, plugin, {
  batchSize: 500,      // Larger batches
  maxRetries: 1,       // Fewer retries for speed
});

const poller = new OutboxPolling(manager, {
  intervalMs: 1000,    // More frequent polling
  batchSize: 500,
});
```

### For High Reliability

```javascript
const manager = new OutboxManager(repository, plugin, {
  batchSize: 10,       // Smaller, safer batches
  maxRetries: 5,       // More retries
  retryDelayMs: 10000, // Longer delays
});

const poller = new OutboxPolling(manager, {
  intervalMs: 5000,
  batchSize: 10,
});
```

### Database Indexing

**MongoDB:**
```javascript
db.outbox_events.createIndex({ status: 1, createdAt: 1 });
db.outbox_events.createIndex({ aggregateId: 1 });
```

**PostgreSQL:**
```sql
CREATE INDEX idx_status_created ON outbox_events(status, created_at);
CREATE INDEX idx_aggregate_id ON outbox_events(aggregate_id);
```

## Next Steps

1. **Read** [Architecture Guide](./ARCHITECTURE.md)
2. **Review** [Testing Examples](./TESTING.md)
3. **Check** [Full API Documentation](./README.md)
4. **Create** Custom plugins for additional brokers
5. **Implement** Custom repositories for your database
