# How to Run & Test the Outbox Pattern Module

## Quick Start (30 seconds)

```bash
# 1. Install dependencies
npm install

# 2. Run basic example (no external dependencies needed)
npm run dev
```

## Complete Testing Guide

### Method 1: Basic In-Memory Example (Recommended for Quick Test)

**What it tests:** Event recording, publishing, health checks, batch operations

```bash
npm run dev
```

**Expected Output:**
```
=== Outbox Pattern Example ===

1. Recording events...
✓ Events recorded

2. Viewing pending events...
Health: { status: 'healthy', pendingCount: 3, failedCount: 0 }

3. Flushing pending events...
Flushed: 0 published, 3 failed

4. Starting background polling service...
(Polling skipped for demo)

5. Final health check...
Final Health: { status: 'healthy', pendingCount: 3, failedCount: 0 }

=== Example Complete ===
```

The failures are expected since Kafka isn't running - the in-memory mock plugin handles this correctly.

---

### Method 2: Run Test Suite

**What it tests:** All components, error handling, performance, integration

```bash
npm test
```

Or run specific test file:

```bash
node TESTING.md
```

**Key Test Categories:**

1. **OutboxManager Tests** - Core event management
   - Recording events
   - Publishing events
   - Retrieving events
   - Status updates
   - Health checks

2. **OutboxPublisher Tests** - Publisher interface
   - Single event publishing
   - Multiple event publishing
   - Flushing
   - Health checks

3. **OutboxPolling Tests** - Background polling
   - Start/stop polling
   - Event processing
   - Status monitoring
   - Manual triggers

4. **Integration Tests** - Complete workflow
   - End-to-end event flow
   - Multiple event handling
   - Polling service integration

5. **Performance Tests** - Throughput
   - 1000 event recording
   - Batch publishing speed
   - Per-event latency

6. **Error Handling Tests** - Failure scenarios
   - Plugin failures
   - Retry logic
   - Max retry exceeded
   - Manual retry

---

### Method 3: Manual Testing with Node REPL

Interactive testing in Node.js REPL:

```bash
node
```

Then paste:

```javascript
const { OutboxManager, OutboxPublisher, OutboxPolling, KafkaPlugin } = require('./src/index');
const InMemoryRepository = require('./src/repositories/InMemoryRepository');

// Initialize
const repo = new InMemoryRepository();
const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
const manager = new OutboxManager(repo, plugin);
const publisher = new OutboxPublisher(manager);

// Record an event
await publisher.publish('user-1', 'UserCreated', { name: 'John' });

// Check health
const health = await publisher.getHealth();
console.log(health);
// Output: { status: 'healthy', pendingCount: 1, failedCount: 0, brokerPlugin: 'kafka' }

// Flush (will fail since Kafka not running, but that's OK for testing)
const result = await publisher.flush();
console.log(result);
// Output: { published: 0, failed: 1, events: [...] }

// Get event
const event = await manager.getEvent(/* event id from above */);
console.log(event);
```

---

### Method 4: Express.js Integration Test

Run the Express.js server (no external broker needed):

```bash
PORT=3000 node examples/express-integration.js
```

Then test endpoints in another terminal:

#### 4.1 Publish Single Event
```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-123",
    "eventType": "UserCreated",
    "payload": { "name": "John", "email": "john@example.com" },
    "metadata": { "source": "curl-test" }
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "event": "550e8400-e29b-41d4-a716-446655440000"
}
```

#### 4.2 Publish Batch Events
```bash
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-123",
    "events": [
      {
        "eventType": "UserEmailVerified",
        "payload": { "email": "john@example.com" }
      },
      {
        "eventType": "UserProfileCompleted",
        "payload": { "bio": "Software Engineer" }
      }
    ]
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "count": 2,
  "eventIds": ["event-id-1", "event-id-2"]
}
```

#### 4.3 Flush Pending Events
```bash
curl -X POST http://localhost:3000/events/flush
```

**Expected Response:**
```json
{
  "success": true,
  "published": 0,
  "failed": 3
}
```

#### 4.4 Health Check
```bash
curl http://localhost:3000/health/outbox
```

**Expected Response:**
```json
{
  "status": "healthy",
  "failedCount": 0,
  "pendingCount": 3,
  "brokerPlugin": "kafka"
}
```

#### 4.5 Polling Status
```bash
curl http://localhost:3000/status/polling
```

**Expected Response:**
```json
{
  "isRunning": true,
  "intervalMs": 5000,
  "batchSize": 50
}
```

---

### Method 5: Testing with Real Message Brokers

#### 5.1 Testing with Kafka

**Prerequisites:**
```bash
# Install Kafka locally or use Docker
docker run -d --name kafka \
  -p 9092:9092 \
  -e KAFKA_ADVERTISED_HOST_NAME=localhost \
  -e KAFKA_ZOOKEEPER_CONNECT=zk:2181 \
  confluentinc/cp-kafka:latest

# Create a test topic
docker exec kafka kafka-topics --create \
  --topic test-events \
  --bootstrap-server localhost:9092 \
  --partitions 1 \
  --replication-factor 1
```

**Run test:**
```bash
BROKER_TYPE=kafka PORT=3000 node examples/express-integration.js
```

**Verify in separate terminal:**
```bash
# Consume messages from Kafka topic
docker exec kafka kafka-console-consumer \
  --topic test-events \
  --bootstrap-server localhost:9092 \
  --from-beginning
```

#### 5.2 Testing with Redis

**Prerequisites:**
```bash
# Install Redis locally or use Docker
docker run -d --name redis -p 6379:6379 redis:latest
```

**Run test:**
```bash
BROKER_TYPE=redis PORT=3000 node examples/express-integration.js
```

**Verify in separate terminal:**
```bash
# Connect to Redis and check streams
docker exec redis redis-cli XREAD COUNT 10 STREAMS events:UserCreated 0
```

#### 5.3 Testing with Azure Event Hubs

**Prerequisites:**
```bash
# Set environment variables
export EVENTHUB_CONNECTION_STRING="Endpoint=sb://..."
export EVENTHUB_NAME="my-hub"
npm install @azure/event-hubs
```

**Run test:**
```bash
BROKER_TYPE=eventhub PORT=3000 node examples/express-integration.js
```

---

## Testing Checklist

### Core Functionality
- [ ] Record single event
- [ ] Record multiple events
- [ ] Publish pending events
- [ ] Retrieve event by ID
- [ ] Get events by aggregate ID
- [ ] Get health status
- [ ] Start/stop polling

### Error Handling
- [ ] Handle publish failures
- [ ] Retry with correct count
- [ ] Mark as failed after max retries
- [ ] Manual retry of failed events
- [ ] Proper error messages

### Broker Integration
- [ ] Connect to broker
- [ ] Publish to broker
- [ ] Broker health check
- [ ] Disconnect gracefully

### Performance
- [ ] Batch publishing
- [ ] High-volume event handling
- [ ] Memory usage under load
- [ ] Polling efficiency

### API Endpoints (Express.js)
- [ ] POST /events - single event
- [ ] POST /events/batch - multiple events
- [ ] POST /events/flush - immediate publish
- [ ] GET /health/outbox - health check
- [ ] GET /status/polling - polling status

---

## Debugging Tips

### Enable Debug Logging
```javascript
const logger = new OutboxLogger({ level: 'debug' });
const manager = new OutboxManager(repo, plugin, { logger });
```

### Monitor Event Status
```javascript
// Check all pending events
const pending = await manager.repository.findPending(100);
console.log('Pending:', pending.length);

// Check failed events
const failed = await manager.getFailedEvents();
console.log('Failed:', failed.length);

// Check specific event
const event = await manager.getEvent(eventId);
console.log('Event:', event);
```

### Test Retry Logic
```javascript
// Simulate failure
const plugin = new MockPlugin();
plugin.shouldFail = true;

// Record event
const event = await manager.recordEvent({...});

// Attempt publish (will fail)
try {
  await manager.publishPending();
} catch (error) {
  console.log('Failed (expected):', error.message);
}

// Check retry count
const updated = await manager.getEvent(event.id);
console.log('Retries:', updated.retries);
```

### Profile Performance
```javascript
// Record time
const start = Date.now();

// Do operation
await publisher.publish(...);

// Measure
console.log(`Time: ${Date.now() - start}ms`);
```

---

## Environment Variables for Testing

```bash
# Broker configuration
BROKER_TYPE=kafka|eventhub|redis
KAFKA_BROKERS=localhost:9092
EVENTHUB_CONNECTION_STRING=...
EVENTHUB_NAME=...
REDIS_HOST=localhost
REDIS_PORT=6379

# Server configuration
PORT=3000

# Logging
LOG_LEVEL=debug

# Polling
POLLING_INTERVAL=5000
POLLING_BATCH_SIZE=50
```

---

## Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| "Cannot find module" | Wrong relative path | Check file paths match directory structure |
| Events not publishing | Broker not running | Start the broker service |
| High memory usage | Too many pending events | Reduce batch size, increase polling frequency |
| Polling not starting | Port already in use | Change PORT environment variable |
| Health check fails | Broker connection issue | Verify broker connection string |

---

## Summary

- **Quick Test:** `npm run dev`
- **Full Test Suite:** `npm test`
- **Interactive Test:** Node REPL
- **Real Broker Test:** Docker + environment variables
- **API Test:** Express.js server + curl commands
