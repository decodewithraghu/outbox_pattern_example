# Running Examples

This guide shows how to run the provided examples demonstrating real-world usage patterns of the outbox pattern module.

## Prerequisites

Ensure you have Node.js 14+ installed and the project is set up:

```bash
npm install
```

---

## Example 1: Saga Pattern

**File:** `examples/saga-pattern-example.js`

The Saga pattern demonstrates distributed transaction coordination across multiple services with compensation logic for rollback.

### What It Shows

1. **UserRegistrationSaga** - Multi-step user registration process
   - Step 1: Create user account
   - Step 2: Initialize user settings
   - Step 3: Send welcome email
   - Step 4: Log registration event
   - Compensation: Rollback each step if any fails

2. **OrderProcessingSaga** - Multi-step order workflow
   - Step 1: Create order
   - Step 2: Reserve inventory
   - Step 3: Process payment
   - Step 4: Update shipping
   - Step 5: Send confirmation
   - Compensation: Refund payment, release inventory, cancel order

### Run the Example

```bash
node examples/saga-pattern-example.js
```

### Expected Output

```
=== Saga Pattern Example ===

Running UserRegistrationSaga...
Step 1: Creating user account...
Step 2: Initializing user settings...
Step 3: Sending welcome email...
Step 4: Logging registration event...
UserRegistrationSaga completed successfully!

Running OrderProcessingSaga...
Step 1: Creating order...
Step 2: Reserving inventory...
Step 3: Processing payment...
Step 4: Updating shipping...
Step 5: Sending confirmation...
OrderProcessingSaga completed successfully!

Sample Compensation Events:
- UserRegistration Reverted
- UserSettings Reverted
- WelcomeEmail Cancelled
- RegistrationLog Reverted
- OrderCreation Cancelled
- InventoryReservation Released
- PaymentProcessing Refunded
- ShippingUpdate Cancelled
- OrderConfirmation Cancelled

[Done]
```

---

## Example 2: Event Sourcing

**File:** `examples/event-sourcing-example.js`

Event Sourcing stores the complete history of state changes as immutable events. The aggregate can be reconstructed by replaying all events.

### What It Shows

1. **BankAccountAggregate** - Event-sourced bank account
   - Events: `AccountCreated`, `DepositMade`, `WithdrawalMade`, `InterestAccrued`, `TransferInitiated`, `AccountLocked`, `AccountClosed`
   - State Reconstruction: Apply each event in sequence to derive current state
   - Snapshots: Optimization to avoid replaying all events

2. **EventStore** - Persistent event storage
   - `saveEvent()` - Store immutable event
   - `getEvents()` - Retrieve all events for aggregate
   - `getSnapshot()` - Load pre-computed state (optimization)
   - Event Replay: Reconstruct aggregate from event stream

### Run the Example

```bash
node examples/event-sourcing-example.js
```

### Expected Output

```
=== Event Sourcing Example ===

Creating bank account...
Account ID: acc-123456
Initial Balance: 0

Depositing $1000...
Balance after deposit: $1000

Withdrawing $250...
Balance after withdrawal: $750

Transferring $200 to another account...
Transfer Status: initiated
Balance after transfer: $550

Accruing $10 interest...
Balance after interest: $560

Locking account due to suspicious activity...
Account Status: locked

Full Event History:
  1. AccountCreated
  2. DepositMade ($1000)
  3. WithdrawalMade ($250)
  4. TransferInitiated ($200)
  5. InterestAccrued ($10)
  6. AccountLocked

Reconstructing aggregate from events...
Reconstructed Balance: $560
Reconstructed Status: locked
Reconstruction successful!

[Done]
```

---

## Example 3: Transaction Pattern

**File:** `examples/transaction-example.js`

The Transaction pattern groups multiple related events and publishes them atomically, ensuring consistency across domain boundaries.

### What It Shows

1. **TransactionContext** - Atomic multi-event commit
   - Group events by aggregate ID
   - Publish all events together
   - Rollback support for failed transactions
   - Transactional guarantee: All-or-nothing

2. **UserService** - User domain operations
   - `registerUser()` - Create user + initialize settings (2 events)
   - `transferDepartment()` - Transfer user + audit trail (2 events)

3. **OrderService** - Order domain operations
   - `createOrder()` - Create + reserve inventory + process payment (3 events)
   - Multi-domain consistency: User + Order + Inventory + Payment

### Run the Example

```bash
node examples/transaction-example.js
```

### Expected Output

```
=== Transaction Pattern Example ===

Transaction 1: User Registration
Publishing 2 events atomically...
Events:
  - UserRegistered (user-123)
  - UserSettingsInitialized (user-123)
Transaction 1 completed successfully!

Transaction 2: Department Transfer
Publishing 2 events atomically...
Events:
  - UserTransferred (user-456)
  - AuditLogCreated (audit-789)
Transaction 2 completed successfully!

Transaction 3: Order Processing (Multiple Aggregates)
Publishing 5 events atomically...
Events:
  - OrderCreated (order-001)
  - InventoryReserved (inventory-100)
  - PaymentProcessed (payment-200)
  - OrderConfirmed (order-001)
  - ShippingInitiated (shipping-300)
Transaction 3 completed successfully!

All transactions committed successfully!
[Done]
```

---

## Combining Examples with Tests

Run the examples alongside the test suite to see both unit tests and real-world examples:

```bash
# First, run all tests
npm test

# Then, run each example
node examples/saga-pattern-example.js
node examples/event-sourcing-example.js
node examples/transaction-example.js
```

---

## Understanding the Output

### Saga Pattern Output
- **Sequential Steps:** Each step in the saga executes in order
- **Compensation Events:** Shows what happens during rollback
- **Success Markers:** "completed successfully" indicates saga finished without errors

### Event Sourcing Output
- **Event History:** Lists all events in order they occurred
- **State Reconstruction:** Demonstrates rebuilding state from pure event stream
- **Immutability:** Shows that events are never changed, only new events are added

### Transaction Pattern Output
- **Atomic Groups:** Events are grouped by business transaction
- **Multi-Domain:** Shows events crossing service boundaries
- **Consistency:** All events in transaction commit together or not at all

---

## Integrating with Your Application

### Use Saga Pattern When:
- You need distributed transactions across microservices
- You need compensation/rollback logic
- You have long-running processes
- Example: Order processing across inventory, payment, shipping services

### Use Event Sourcing When:
- You need complete audit trail of state changes
- You need to reconstruct past states
- You need time-travel debugging
- Example: Banking, medical records, compliance tracking

### Use Transaction Pattern When:
- You need atomicity within a bounded context
- You need to group related events
- You want all-or-nothing semantics
- Example: User registration with settings initialization

---

## Customizing Examples

Each example file is well-commented and can be modified to:

1. **Add More Steps**
   - Add new methods to saga classes
   - Add new event types to aggregates
   - Add new transaction types

2. **Change Event Data**
   - Modify payload in event creation
   - Add new properties to events
   - Test with different data sizes

3. **Test Error Scenarios**
   - Throw errors at different steps
   - Test compensation execution
   - Validate rollback behavior

4. **Performance Testing**
   - Increase number of events
   - Measure execution time
   - Monitor memory usage

---

## Troubleshooting

### Example not running?
```bash
# Check Node.js version
node --version  # Should be 14+

# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Import errors?
```bash
# Check file paths are correct
ls examples/
ls src/

# Run from project root
cd /path/to/project
node examples/saga-pattern-example.js
```

### No output?
```bash
# Check file content
cat examples/saga-pattern-example.js

# Run with explicit output
node -e "console.log('Test')"
node examples/saga-pattern-example.js 2>&1
```

---

## Next Steps

After running the examples:

1. **Modify them** to understand how they work
2. **Add more events** to test complex scenarios
3. **Implement error handling** for failure scenarios
4. **Integrate with your code** using the patterns shown
5. **Write tests** for your domain-specific sagas/aggregates

---

## Quick Reference

| Example | Pattern | Use Case | Runtime |
|---------|---------|----------|---------|
| `saga-pattern-example.js` | Saga | Distributed Transactions | <100ms |
| `event-sourcing-example.js` | Event Sourcing | Audit Trail & Reconstruction | <100ms |
| `transaction-example.js` | Transactions | Atomic Multi-Event Publishing | <100ms |

All examples include detailed logging so you can see exactly what's happening at each step.

---

**Ready to use these patterns in your application!** 🚀
