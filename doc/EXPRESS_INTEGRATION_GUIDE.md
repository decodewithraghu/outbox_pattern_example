# Express.js Integration Guide

This guide explains how to run the Express integration example and shows all the API payloads.

---

## 📋 Overview

The Express integration example (`examples/express-integration.js`) demonstrates how to use the outbox pattern in a web application. It provides REST API endpoints for publishing events, managing the outbox, and monitoring health status.

---

## 🚀 Getting Started

### 1. Prerequisites

- Node.js 14+
- npm dependencies installed
- One of the supported brokers (Kafka, Redis, or Azure EventHub)

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Server

```bash
# Default: Uses Kafka on localhost:9092
node examples/express-integration.js

# Or specify a broker type
BROKER_TYPE=redis node examples/express-integration.js
BROKER_TYPE=eventhub node examples/express-integration.js
```

**Expected Output:**
```
✓ Outbox initialized with kafka broker
✓ Server running on port 3000
✓ Outbox pattern ready
```

---

## 🔧 Configuration

### Environment Variables

```bash
# Broker selection (kafka, redis, eventhub)
BROKER_TYPE=kafka                              # Default: kafka

# Server port
PORT=3000                                      # Default: 3000

# Kafka configuration
KAFKA_BROKERS=localhost:9092                   # Default: localhost:9092

# Redis configuration
REDIS_HOST=localhost                           # Default: localhost
REDIS_PORT=6379                                # Default: 6379

# Azure EventHub configuration
EVENTHUB_CONNECTION_STRING=Endpoint=sb://...
EVENTHUB_NAME=my-event-hub
```

### Example: Run with Redis

```bash
BROKER_TYPE=redis REDIS_HOST=localhost REDIS_PORT=6379 node examples/express-integration.js
```

---

## 📡 API Endpoints & Payloads

### 1. Publish Single Event

**Endpoint:** `POST /events`

**Request Headers:**
```
Content-Type: application/json
```

**Request Payload:**
```json
{
  "aggregateId": "user-123",
  "eventType": "UserCreated",
  "payload": {
    "name": "John Doe",
    "email": "john@example.com",
    "age": 30
  },
  "metadata": {
    "source": "web-app",
    "userId": "admin-1"
  }
}
```

**Response (Success - 201):**
```json
{
  "success": true,
  "event": "uuid-of-event"
}
```

**Response (Error - 400):**
```json
{
  "error": "Missing required fields: aggregateId, eventType, payload"
}
```

### 2. Publish Multiple Events (Batch)

**Endpoint:** `POST /events/batch`

**Request Payload:**
```json
{
  "aggregateId": "order-456",
  "events": [
    {
      "eventType": "OrderCreated",
      "payload": {
        "orderId": "order-456",
        "customerId": "cust-123",
        "total": 99.99,
        "items": [
          {
            "productId": "prod-1",
            "quantity": 2,
            "price": 49.99
          }
        ]
      }
    },
    {
      "eventType": "OrderConfirmed",
      "payload": {
        "orderId": "order-456",
        "confirmationNumber": "CONF-789",
        "estimatedDelivery": "2026-04-05"
      }
    },
    {
      "eventType": "PaymentProcessed",
      "payload": {
        "orderId": "order-456",
        "paymentMethod": "credit_card",
        "amount": 99.99,
        "transactionId": "txn-1000"
      }
    }
  ]
}
```

**Response (Success - 201):**
```json
{
  "success": true,
  "count": 3,
  "eventIds": [
    "uuid-event-1",
    "uuid-event-2",
    "uuid-event-3"
  ]
}
```

### 3. Flush Pending Events

**Endpoint:** `POST /events/flush`

**Request:**
```
No body required - POST with empty body or {}
```

**Response (200):**
```json
{
  "success": true,
  "published": 15,
  "failed": 2
}
```

### 4. Get Outbox Health

**Endpoint:** `GET /health/outbox`

**Request:**
```
No parameters
```

**Response (Healthy - 200):**
```json
{
  "status": "healthy",
  "failedCount": 0,
  "pendingCount": 5,
  "brokerPlugin": "kafka"
}
```

**Response (Unhealthy - 503):**
```json
{
  "status": "unhealthy",
  "failedCount": 10,
  "pendingCount": 50,
  "brokerPlugin": "kafka"
}
```

### 5. Get Polling Status

**Endpoint:** `GET /status/polling`

**Request:**
```
No parameters
```

**Response (200):**
```json
{
  "isRunning": true,
  "intervalMs": 5000,
  "batchSize": 50,
  "lastPollTime": "2026-04-02T10:30:45.123Z",
  "totalPolls": 1245,
  "successfulPolls": 1240,
  "failedPolls": 5
}
```

---

## 💡 Usage Examples

### Using cURL

#### Publish a single event
```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-123",
    "eventType": "UserCreated",
    "payload": {
      "name": "John Doe",
      "email": "john@example.com"
    }
  }'
```

#### Publish batch events
```bash
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "order-456",
    "events": [
      {
        "eventType": "OrderCreated",
        "payload": { "total": 99.99 }
      },
      {
        "eventType": "PaymentProcessed",
        "payload": { "amount": 99.99 }
      }
    ]
  }'
```

#### Flush pending events
```bash
curl -X POST http://localhost:3000/events/flush
```

#### Check health
```bash
curl http://localhost:3000/health/outbox
```

#### Check polling status
```bash
curl http://localhost:3000/status/polling
```

### Using JavaScript/Node.js (fetch API)

```javascript
// Publish single event
fetch('http://localhost:3000/events', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    aggregateId: 'user-123',
    eventType: 'UserCreated',
    payload: {
      name: 'John Doe',
      email: 'john@example.com'
    },
    metadata: {
      source: 'web-app',
      userId: 'admin-1'
    }
  })
})
  .then(res => res.json())
  .then(data => console.log('Event published:', data));
```

### Using Postman

1. **Create New Request**
   - Method: `POST`
   - URL: `http://localhost:3000/events`

2. **Headers Tab**
   - Key: `Content-Type`
   - Value: `application/json`

3. **Body Tab (raw, JSON)**
   ```json
   {
     "aggregateId": "user-123",
     "eventType": "UserCreated",
     "payload": {
       "name": "John Doe",
       "email": "john@example.com"
     }
   }
   ```

4. **Send** and see the response

---

## 🎯 Complete Example Workflow

### Step 1: Start the Server
```bash
BROKER_TYPE=kafka node examples/express-integration.js
```

### Step 2: Publish a User Creation Event
```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-001",
    "eventType": "UserCreated",
    "payload": {
      "name": "Alice Johnson",
      "email": "alice@example.com",
      "country": "USA"
    },
    "metadata": {
      "source": "registration-form",
      "ipAddress": "192.168.1.1"
    }
  }'
```

### Step 3: Publish Order Events (Batch)
```bash
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "order-001",
    "events": [
      {
        "eventType": "OrderCreated",
        "payload": {
          "customerId": "user-001",
          "total": 150.00,
          "currency": "USD",
          "items": 3
        }
      },
      {
        "eventType": "OrderConfirmed",
        "payload": {
          "confirmationNumber": "ORD-2026-001",
          "estimatedDelivery": "2026-04-05"
        }
      },
      {
        "eventType": "ShippingInitiated",
        "payload": {
          "carrier": "FedEx",
          "trackingNumber": "794629384756"
        }
      }
    ]
  }'
```

### Step 4: Check Outbox Health
```bash
curl http://localhost:3000/health/outbox
```

Expected response:
```json
{
  "status": "healthy",
  "failedCount": 0,
  "pendingCount": 4,
  "brokerPlugin": "kafka"
}
```

### Step 5: Flush Pending Events
```bash
curl -X POST http://localhost:3000/events/flush
```

### Step 6: Check Polling Status
```bash
curl http://localhost:3000/status/polling
```

---

## 📊 Payload Field Reference

### Event Payload Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `aggregateId` | string | Yes | Unique identifier for the aggregate (domain entity) |
| `eventType` | string | Yes | Type of event (e.g., "UserCreated", "OrderConfirmed") |
| `payload` | object | Yes | Event data (any JSON object) |
| `metadata` | object | No | Additional metadata (source, user, timestamp, etc.) |

### Metadata Fields (Optional)

```json
{
  "metadata": {
    "source": "web-app",           // Where event originated
    "userId": "admin-1",           // User who triggered event
    "correlationId": "corr-123",   // Track related events
    "causationId": "cause-456",    // Parent event ID
    "timestamp": "2026-04-02T...", // Custom timestamp
    "version": 1                   // Event schema version
  }
}
```

---

## 🔍 Testing Scenarios

### Scenario 1: Simple User Registration

```bash
# User creates account
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-new-001",
    "eventType": "UserRegistered",
    "payload": {
      "email": "newuser@example.com",
      "password": "hashed_password",
      "firstName": "Bob",
      "lastName": "Smith",
      "registrationDate": "2026-04-02"
    }
  }'
```

### Scenario 2: Product Purchase (Multi-Event)

```bash
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "purchase-txn-001",
    "events": [
      {
        "eventType": "PurchaseInitiated",
        "payload": {
          "productId": "LAPTOP-2026-001",
          "quantity": 1,
          "unitPrice": 1299.99,
          "totalPrice": 1299.99
        }
      },
      {
        "eventType": "PaymentAuthorized",
        "payload": {
          "cardLast4": "4242",
          "authorizedAmount": 1299.99,
          "authCode": "AUTH-123456"
        }
      },
      {
        "eventType": "InventoryReserved",
        "payload": {
          "warehouseId": "WH-001",
          "reservationId": "RES-789",
          "quantity": 1
        }
      },
      {
        "eventType": "ShipmentCreated",
        "payload": {
          "shipmentId": "SHIP-001",
          "carrier": "UPS",
          "estimatedDelivery": "2026-04-07"
        }
      }
    ]
  }'
```

### Scenario 3: Comment on Post (Simple Event)

```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "post-555",
    "eventType": "CommentAdded",
    "payload": {
      "commentId": "cmnt-001",
      "authorId": "user-100",
      "content": "Great post! Very informative.",
      "timestamp": "2026-04-02T10:30:00Z",
      "likes": 0
    },
    "metadata": {
      "source": "mobile-app",
      "userId": "user-100"
    }
  }'
```

---

## ⚙️ Troubleshooting

### Issue: Cannot connect to broker
**Solution:** Ensure your broker is running and accessible
```bash
# Check Kafka
nc -zv localhost 9092

# Check Redis
redis-cli ping

# Check EventHub
# Verify connection string is correct
```

### Issue: Events not being published
**Check health:**
```bash
curl http://localhost:3000/health/outbox
```

If `failedCount > 0`, check broker logs for errors.

### Issue: Slow responses
**Check polling status:**
```bash
curl http://localhost:3000/status/polling
```

If `failedPolls` is high, the broker might be having issues.

---

## 📚 Integration with Your Application

### Add to Existing Express App

```javascript
const express = require('express');
const { OutboxPublisher, OutboxManager } = require('./src/index');

const app = express();
app.use(express.json());

let outboxPublisher;

// Initialize outbox
async function initOutbox() {
  // Your setup code here
  outboxPublisher = new OutboxPublisher(manager);
}

// Use in your routes
app.post('/api/users', async (req, res) => {
  const user = req.body;
  
  // Create user in database
  const savedUser = await db.users.create(user);
  
  // Publish event through outbox
  await outboxPublisher.publish('user', 'UserCreated', {
    userId: savedUser.id,
    email: savedUser.email,
    name: savedUser.name
  });
  
  res.json(savedUser);
});

app.listen(3000, () => console.log('Ready!'));
```

---

## ✅ Quick Reference Card

```
╔═══════════════════════════════════════════════════════════════╗
║                    EXPRESS OUTBOX ENDPOINTS                   ║
╠═════════════════════════╦═══════════════════════════════════════╣
║ Endpoint                ║ Purpose                               ║
╠═════════════════════════╬═══════════════════════════════════════╣
║ POST /events            ║ Publish single event                  ║
║ POST /events/batch      ║ Publish multiple events atomically    ║
║ POST /events/flush      ║ Flush pending events immediately      ║
║ GET  /health/outbox     ║ Check outbox health status            ║
║ GET  /status/polling    ║ Get background polling status         ║
╚═════════════════════════╩═══════════════════════════════════════╝
```

---

**Ready to use!** Start with: `node examples/express-integration.js`

For more examples, see: [RUNNING_EXAMPLES.md](RUNNING_EXAMPLES.md)
