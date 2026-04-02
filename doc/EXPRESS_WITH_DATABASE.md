# 🌐 Express with Database Integration

## Quick Start

```bash
npm install sequelize sqlite3 cli-table3
node examples/express-with-database.js
```

Server runs on `http://localhost:3000`

## API Endpoints

### 1. Record Single Event
**POST** `/events`

**PowerShell Request:**
```powershell
$body = @{
    aggregateId = "user-123"
    eventType = "UserCreated"
    payload = @{
        name = "John"
        email = "john@example.com"
    }
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3000/events" `
  -Method POST `
  -Headers @{"Content-Type"="application/json"} `
  -Body $body
```

**Response:**
```json
{
  "success": true,
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "responseTime": 15
}
```

### 2. Record Batch Events
**POST** `/events/batch`

**PowerShell Request:**
```powershell
$body = @{
    aggregateId = "order-100"
    events = @(
        @{eventType="OrderCreated"; payload=@{total=99.99}},
        @{eventType="PaymentProcessed"; payload=@{amount=99.99}},
        @{eventType="OrderConfirmed"; payload=@{confirmationNumber="CONF-001"}}
    )
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3000/events/batch" `
  -Method POST `
  -Headers @{"Content-Type"="application/json"} `
  -Body $body
```

### 3. Get Failed Events
**GET** `/events/failed`

```powershell
Invoke-WebRequest -Uri "http://localhost:3000/events/failed" -Method GET
```

### 4. Resubmit Event
**POST** `/events/:id/resubmit`

```powershell
$id = "550e8400-e29b-41d4-a716-446655440000"
Invoke-WebRequest -Uri "http://localhost:3000/events/$id/resubmit" -Method POST
```

### 5. View Audit Trail
**GET** `/events/:id/audit`

```powershell
$id = "550e8400-e29b-41d4-a716-446655440000"
Invoke-WebRequest -Uri "http://localhost:3000/events/$id/audit" -Method GET
```

### 6. Get Statistics
**GET** `/stats`

```powershell
Invoke-WebRequest -Uri "http://localhost:3000/stats" -Method GET
```

### 7. Health Check
**GET** `/health/outbox`

### 8. Polling Status
**GET** `/status/polling`

## Configuration

Environment variables:
```bash
PORT=3000                 # Server port
REDIS_HOST=localhost      # Redis host
REDIS_PORT=6379          # Redis port
```

## Database

Location: `./data/outbox.db`

## Testing Workflow

**Step 1: Start the server**
```powershell
node examples/express-with-database.js
```

**Step 2: Record an event**
```powershell
$body = @{
    aggregateId = "test-123"
    eventType = "TestEvent"
    payload = @{ message = "Hello World" }
} | ConvertTo-Json

Invoke-WebRequest -Uri "http://localhost:3000/events" `
  -Method POST `
  -Headers @{"Content-Type"="application/json"} `
  -Body $body
```

**Step 3: Check statistics**
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/stats" -Method GET
```

**Step 4: View failed events**
```powershell
Invoke-WebRequest -Uri "http://localhost:3000/events/failed" -Method GET
```
