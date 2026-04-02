# Quick Payload Reference - Express Integration

Copy & paste ready payloads for testing the Express outbox API.

---

## 🚀 How to Run

```bash
# Start the server
node examples/express-integration.js

# In another terminal, run the curl commands below
```

---

## 📤 API Payloads

### 1️⃣ Publish Single Event

**Endpoint:** `POST http://localhost:3000/events`

**Payload 1A - User Creation**
```json
{
  "aggregateId": "user-123",
  "eventType": "UserCreated",
  "payload": {
    "name": "John Doe",
    "email": "john@example.com",
    "age": 30
  }
}
```

**Payload 1B - User with Metadata**
```json
{
  "aggregateId": "user-456",
  "eventType": "UserRegistered",
  "payload": {
    "email": "alice@example.com",
    "firstName": "Alice",
    "lastName": "Johnson",
    "country": "USA"
  },
  "metadata": {
    "source": "web-app",
    "userId": "admin-1",
    "ipAddress": "192.168.1.1"
  }
}
```

**Payload 1C - Product Purchase**
```json
{
  "aggregateId": "order-789",
  "eventType": "OrderCreated",
  "payload": {
    "customerId": "cust-123",
    "products": [
      {
        "id": "prod-1",
        "name": "Laptop",
        "quantity": 1,
        "price": 999.99
      }
    ],
    "total": 999.99,
    "currency": "USD"
  }
}
```

**Payload 1D - Comment Event**
```json
{
  "aggregateId": "post-555",
  "eventType": "CommentAdded",
  "payload": {
    "commentId": "cmnt-001",
    "authorId": "user-100",
    "content": "Great article!",
    "likes": 5
  }
}
```

**Payload 1E - Payment Processed**
```json
{
  "aggregateId": "payment-001",
  "eventType": "PaymentProcessed",
  "payload": {
    "orderId": "order-789",
    "amount": 999.99,
    "currency": "USD",
    "method": "credit_card",
    "status": "success",
    "transactionId": "txn-12345"
  }
}
```

---

### 2️⃣ Publish Multiple Events (Batch)

**Endpoint:** `POST http://localhost:3000/events/batch`

**Payload 2A - Order Processing (3 events)**
```json
{
  "aggregateId": "order-100",
  "events": [
    {
      "eventType": "OrderCreated",
      "payload": {
        "customerId": "cust-50",
        "total": 150.00,
        "items": 3
      }
    },
    {
      "eventType": "PaymentProcessed",
      "payload": {
        "amount": 150.00,
        "method": "credit_card",
        "transactionId": "txn-999"
      }
    },
    {
      "eventType": "OrderConfirmed",
      "payload": {
        "confirmationNumber": "CONF-2026-001",
        "estimatedDelivery": "2026-04-05"
      }
    }
  ]
}
```

**Payload 2B - User Account Setup (4 events)**
```json
{
  "aggregateId": "user-new-001",
  "events": [
    {
      "eventType": "UserRegistered",
      "payload": {
        "email": "newuser@company.com",
        "firstName": "Bob",
        "lastName": "Smith"
      }
    },
    {
      "eventType": "EmailVerified",
      "payload": {
        "email": "newuser@company.com",
        "verifiedAt": "2026-04-02T10:00:00Z"
      }
    },
    {
      "eventType": "ProfileCreated",
      "payload": {
        "profileId": "prof-001",
        "avatar": "default-avatar.png"
      }
    },
    {
      "eventType": "SettingsInitialized",
      "payload": {
        "language": "en",
        "timezone": "UTC",
        "notifications": true
      }
    }
  ]
}
```

**Payload 2C - E-commerce Transaction (5 events)**
```json
{
  "aggregateId": "txn-2026-001",
  "events": [
    {
      "eventType": "CartCheckedOut",
      "payload": {
        "customerId": "cust-200",
        "itemCount": 5,
        "subtotal": 250.00
      }
    },
    {
      "eventType": "ShippingAddressValidated",
      "payload": {
        "address": "123 Main St, City, ST 12345",
        "validated": true
      }
    },
    {
      "eventType": "PaymentAuthorized",
      "payload": {
        "amount": 275.00,
        "authCode": "AUTH-ABC123"
      }
    },
    {
      "eventType": "InventoryReserved",
      "payload": {
        "reservationId": "RES-001",
        "items": 5
      }
    },
    {
      "eventType": "ShipmentScheduled",
      "payload": {
        "shipmentId": "SHIP-001",
        "carrier": "FedEx",
        "estimatedDelivery": "2026-04-07"
      }
    }
  ]
}
```

**Payload 2D - Blog Post Publishing (3 events)**
```json
{
  "aggregateId": "post-2026-001",
  "events": [
    {
      "eventType": "PostCreated",
      "payload": {
        "title": "Getting Started with Outbox Pattern",
        "content": "The outbox pattern is...",
        "authorId": "user-1"
      }
    },
    {
      "eventType": "PostPublished",
      "payload": {
        "publishedAt": "2026-04-02T12:00:00Z",
        "visibility": "public"
      }
    },
    {
      "eventType": "NotificationSent",
      "payload": {
        "recipientCount": 50,
        "channel": "email"
      }
    }
  ]
}
```

---

### 3️⃣ Flush Pending Events

**Endpoint:** `POST http://localhost:3000/events/flush`

**Payload:**
```
(No body needed - send empty POST)
```

**Using curl:**
```bash
curl -X POST http://localhost:3000/events/flush
```

---

### 4️⃣ Check Health

**Endpoint:** `GET http://localhost:3000/health/outbox`

**Using curl:**
```bash
curl http://localhost:3000/health/outbox
```

---

### 5️⃣ Check Polling Status

**Endpoint:** `GET http://localhost:3000/status/polling`

**Using curl:**
```bash
curl http://localhost:3000/status/polling
```

---

## 🎯 Test with cURL

### Single Event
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

### Batch Events
```bash
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "order-100",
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

### Flush
```bash
curl -X POST http://localhost:3000/events/flush
```

### Health
```bash
curl http://localhost:3000/health/outbox
```

### Status
```bash
curl http://localhost:3000/status/polling
```

---

## 🧪 Test with Node.js Script

Create `test.js`:
```javascript
const http = require('http');

function sendEvent(data) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/events',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (d) => body += d);
      res.on('end', () => {
        console.log(`Status: ${res.statusCode}`);
        console.log(JSON.parse(body));
        resolve();
      });
    });

    req.on('error', reject);
    req.write(JSON.stringify(data));
    req.end();
  });
}

// Test
(async () => {
  await sendEvent({
    aggregateId: 'user-123',
    eventType: 'UserCreated',
    payload: { name: 'John', email: 'john@example.com' }
  });
})();
```

Run:
```bash
node test.js
```

---

## 📝 Test Sequence

### Full Test Flow
```bash
# 1. Start server in one terminal
node examples/express-integration.js

# 2. In another terminal, publish an event
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "user-001",
    "eventType": "UserCreated",
    "payload": {"name":"Alice","email":"alice@example.com"}
  }'

# 3. Check health
curl http://localhost:3000/health/outbox

# 4. Flush pending events
curl -X POST http://localhost:3000/events/flush

# 5. Check polling status
curl http://localhost:3000/status/polling
```

---

## ✅ Common Response Codes

| Code | Meaning | Example |
|------|---------|---------|
| 201 | Event created successfully | `{"success": true, "event": "uuid"}` |
| 200 | Success (GET requests) | Health/status data |
| 400 | Bad request (missing fields) | `{"error": "Missing required fields"}` |
| 500 | Server error | `{"error": "Internal server error"}` |
| 503 | Service unavailable (unhealthy) | Health check when broker down |

---

## 🔧 Useful Environment Variables

```bash
# Set broker type
export BROKER_TYPE=kafka              # kafka, redis, eventhub
export PORT=3000

# Kafka settings
export KAFKA_BROKERS=localhost:9092

# Redis settings
export REDIS_HOST=localhost
export REDIS_PORT=6379

# Run
node examples/express-integration.js
```

---

## 📊 Real-World Example

### Complete Workflow: Place an Order

```bash
# 1. Create order with all events at once
curl -X POST http://localhost:3000/events/batch \
  -H "Content-Type: application/json" \
  -d '{
    "aggregateId": "order-2026-001",
    "events": [
      {
        "eventType": "OrderCreated",
        "payload": {
          "customerId": "cust-123",
          "items": [{"id":"prod-1","qty":2,"price":50}],
          "total": 100
        }
      },
      {
        "eventType": "PaymentProcessed",
        "payload": {
          "amount": 100,
          "method": "credit_card",
          "status": "success"
        }
      },
      {
        "eventType": "ShipmentCreated",
        "payload": {
          "carrier": "UPS",
          "trackingNumber": "1Z999AA10123456784"
        }
      }
    ]
  }'

# 2. Verify health
curl http://localhost:3000/health/outbox

# 3. Flush to send to broker
curl -X POST http://localhost:3000/events/flush

# 4. Check status
curl http://localhost:3000/status/polling
```

---

**Start testing:** `node examples/express-integration.js`

For detailed guide, see: [EXPRESS_INTEGRATION_GUIDE.md](EXPRESS_INTEGRATION_GUIDE.md)
