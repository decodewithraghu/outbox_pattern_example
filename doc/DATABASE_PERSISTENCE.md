# 🗄️ Database Persistence Guide

## Overview

The outbox pattern now includes SQLite persistence for:
- ✅ Event recording and tracking
- ✅ Audit trail for all operations
- ✅ Failed event management
- ✅ Event statistics and analytics

## Features

### 1. Event Persistence
- Records all events with status (pending/published/failed)
- Tracks retry attempts
- Stores error messages
- Maintains timestamps

### 2. Audit Trail
- Complete history of each event
- Action tracking (RECORDED, PUBLISHED, FAILED, RESUBMITTED)
- Detailed change metadata

### 3. Statistics
- Total event count
- Pending events count
- Published events count
- Failed events count

## Database Location

Default: `./data/outbox.db` (SQLite)

## Tables

### OutboxEvent
```sql
- id (UUID, Primary Key)
- aggregateId (String)
- eventType (String)
- payload (JSON)
- metadata (JSON)
- status (ENUM: pending, published, failed)
- retryCount (Integer)
- maxRetries (Integer)
- lastError (Text)
- publishedAt (Timestamp)
- failedAt (Timestamp)
- createdAt (Timestamp)
- updatedAt (Timestamp)
```

### AuditLog
```sql
- id (UUID, Primary Key)
- eventId (UUID)
- action (String)
- details (JSON)
- timestamp (Timestamp)
```

## Indexes for Performance

- OutboxEvent: status, aggregateId, eventType, createdAt
- AuditLog: eventId, action, timestamp

## Usage

See `EXPRESS_WITH_DATABASE.md` and `CLI_MANAGEMENT_GUIDE.md` for detailed usage.
