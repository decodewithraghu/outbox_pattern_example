# 🖥️ CLI Event Management Tool

## Overview

Manage failed and pending events from the command line.

## Commands

### 1. List Failed Events
```bash
node examples/cli-manage-events.js list
```

### 2. Resubmit Single Event
```bash
node examples/cli-manage-events.js resubmit <event-id>
```

### 3. Resubmit All Failed Events
```bash
node examples/cli-manage-events.js resubmit-all
```

### 4. View Audit Trail
```bash
node examples/cli-manage-events.js audit <event-id>
```

### 5. View Statistics
```bash
node examples/cli-manage-events.js stats
```

### 6. Delete Event
```bash
node examples/cli-manage-events.js delete <event-id>
```

### 7. Show Help
```bash
node examples/cli-manage-events.js help
```

## Workflow Example

**Step 1: Check statistics**
```bash
node examples/cli-manage-events.js stats
```

**Step 2: List failed events**
```bash
node examples/cli-manage-events.js list
```

**Step 3: Investigate a failed event**
```bash
node examples/cli-manage-events.js audit <event-id>
```

**Step 4: Resubmit the event**
```bash
node examples/cli-manage-events.js resubmit <event-id>
```

**Step 5: Verify status**
```bash
node examples/cli-manage-events.js stats
```

## Color Codes

- 🟢 Green - Success messages
- 🔴 Red - Errors
- 🟡 Yellow - Warnings/Info
- 🔵 Cyan - Headers

## Exit Codes

- `0` - Success
- `1` - Error
