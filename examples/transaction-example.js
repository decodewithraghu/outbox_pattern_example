/**
 * Transaction-based Example
 * Demonstrates atomic event recording within transactions
 */

const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
} = require('../src/index');

const InMemoryRepository = require('../src/repositories/InMemoryRepository');

/**
 * Transaction Context for atomic operations
 */
class TransactionContext {
  constructor(outboxPublisher) {
    this.publisher = outboxPublisher;
    this.events = [];
    this.isCommitted = false;
  }

  /**
   * Add event to transaction
   */
  addEvent(aggregateId, eventType, payload, metadata = {}) {
    this.events.push({
      aggregateId,
      eventType,
      payload,
      metadata: {
        ...metadata,
        transactionId: this._getTransactionId(),
      },
    });
  }

  /**
   * Commit all events atomically
   */
  async commit() {
    if (this.isCommitted) {
      throw new Error('Transaction already committed');
    }

    if (this.events.length === 0) {
      console.log('  ℹ️  No events in transaction');
      return;
    }

    console.log(`  💾 Committing ${this.events.length} events...`);

    // Group by aggregate for atomic publish
    const eventsByAggregate = this._groupByAggregate(this.events);

    for (const [aggregateId, events] of Object.entries(eventsByAggregate)) {
      await this.publisher.publishMultiple(aggregateId, events);
    }

    this.isCommitted = true;
    console.log('  ✓ Transaction committed');
  }

  /**
   * Rollback transaction
   */
  rollback() {
    this.events = [];
    this.isCommitted = true;
    console.log('  ⚠️  Transaction rolled back');
  }

  _getTransactionId() {
    if (!this._transactionId) {
      this._transactionId = `txn-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    return this._transactionId;
  }

  _groupByAggregate(events) {
    return events.reduce((grouped, event) => {
      if (!grouped[event.aggregateId]) {
        grouped[event.aggregateId] = [];
      }
      grouped[event.aggregateId].push({
        eventType: event.eventType,
        payload: event.payload,
        metadata: event.metadata,
      });
      return grouped;
    }, {});
  }
}

/**
 * User Service with Transactions
 */
class UserService {
  constructor(outboxPublisher) {
    this.publisher = outboxPublisher;
  }

  /**
   * Register new user (multiple related operations in single transaction)
   */
  async registerUser(email, name, profileData) {
    console.log(`\n📝 Registering user: ${email}`);

    const transaction = new TransactionContext(this.publisher);
    const userId = `user-${Date.now()}`;

    try {
      // Business logic step 1: Create user
      console.log('  Step 1: Creating user account...');
      transaction.addEvent(userId, 'UserCreated', {
        email,
        name,
        registeredAt: new Date().toISOString(),
      });

      // Business logic step 2: Create profile
      console.log('  Step 2: Creating user profile...');
      transaction.addEvent(userId, 'UserProfileCreated', {
        profileData,
      });

      // Business logic step 3: Send verification email
      console.log('  Step 3: Scheduling verification email...');
      transaction.addEvent(userId, 'VerificationEmailScheduled', {
        email,
        token: this._generateToken(),
      });

      // Business logic step 4: Initialize settings
      console.log('  Step 4: Initializing user settings...');
      transaction.addEvent(userId, 'UserSettingsInitialized', {
        theme: 'light',
        notifications: true,
      });

      // Commit all events atomically
      await transaction.commit();
      console.log(`✅ User registration complete: ${userId}`);

      return userId;
    } catch (error) {
      console.error(`❌ Registration failed: ${error.message}`);
      transaction.rollback();
      throw error;
    }
  }

  /**
   * Transfer user between departments
   */
  async transferUserDepartment(userId, oldDept, newDept) {
    console.log(`\n🔄 Transferring user ${userId}: ${oldDept} → ${newDept}`);

    const transaction = new TransactionContext(this.publisher);

    try {
      // Step 1: Record departure from old department
      console.log(`  Step 1: Recording departure from ${oldDept}...`);
      transaction.addEvent(userId, 'UserDepartmentChanged', {
        previousDepartment: oldDept,
        newDepartment: newDept,
      });

      // Step 2: Remove from old department
      console.log(`  Step 2: Removing from ${oldDept}...`);
      transaction.addEvent(userId, 'UserRemovedFromDepartment', {
        department: oldDept,
      });

      // Step 3: Add to new department
      console.log(`  Step 3: Adding to ${newDept}...`);
      transaction.addEvent(userId, 'UserAddedToDepartment', {
        department: newDept,
      });

      // Step 4: Notify stakeholders
      console.log(`  Step 4: Notifying stakeholders...`);
      transaction.addEvent(userId, 'DepartmentTransferNotificationScheduled', {
        oldDept,
        newDept,
      });

      await transaction.commit();
      console.log(`✅ Transfer complete`);

      return { userId, from: oldDept, to: newDept };
    } catch (error) {
      console.error(`❌ Transfer failed: ${error.message}`);
      transaction.rollback();
      throw error;
    }
  }

  _generateToken() {
    return Math.random().toString(36).substring(2, 15);
  }
}

/**
 * Order Service with Transactions
 */
class OrderService {
  constructor(outboxPublisher) {
    this.publisher = outboxPublisher;
  }

  /**
   * Process order (multiple events in transaction)
   */
  async processOrder(customerId, items, shippingAddress) {
    console.log(`\n📦 Processing order for customer: ${customerId}`);

    const transaction = new TransactionContext(this.publisher);
    const orderId = `order-${Date.now()}`;

    try {
      // Calculate order total
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      // Step 1: Create order
      console.log('  Step 1: Creating order...');
      transaction.addEvent(orderId, 'OrderCreated', {
        customerId,
        items: items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
        total,
      });

      // Step 2: Reserve inventory for each item
      console.log('  Step 2: Reserving inventory...');
      for (const item of items) {
        transaction.addEvent(`inv-${item.sku}`, 'InventoryReserved', {
          sku: item.sku,
          quantity: item.quantity,
          orderId,
        });
      }

      // Step 3: Process payment
      console.log('  Step 3: Processing payment...');
      transaction.addEvent(orderId, 'PaymentProcessed', {
        customerId,
        amount: total,
        method: 'credit_card',
      });

      // Step 4: Create shipment
      console.log('  Step 4: Creating shipment...');
      transaction.addEvent(orderId, 'ShipmentCreated', {
        customerId,
        shippingAddress,
        items: items.map((i) => i.sku),
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      });

      // Step 5: Send confirmation
      console.log('  Step 5: Sending confirmation...');
      transaction.addEvent(customerId, 'OrderConfirmationEmailScheduled', {
        orderId,
        total,
      });

      await transaction.commit();
      console.log(`✅ Order processing complete: ${orderId}`);

      return orderId;
    } catch (error) {
      console.error(`❌ Order processing failed: ${error.message}`);
      transaction.rollback();
      throw error;
    }
  }
}

/**
 * Run Transaction Examples
 */
async function runTransactionExamples() {
  console.log('=== Transaction-based Event Publishing ===\n');

  const repository = new InMemoryRepository();
  const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);

  const userService = new UserService(publisher);
  const orderService = new OrderService(publisher);

  // Example 1: User Registration
  console.log('\n' + '='.repeat(50));
  console.log('Example 1: User Registration Transaction');
  console.log('='.repeat(50));

  try {
    const userId = await userService.registerUser(
      'alice@example.com',
      'Alice Johnson',
      { bio: 'Software Engineer', avatar: 'https://...' }
    );
  } catch (error) {
    console.error('User registration failed:', error.message);
  }

  // Example 2: Department Transfer
  console.log('\n' + '='.repeat(50));
  console.log('Example 2: User Department Transfer');
  console.log('='.repeat(50));

  try {
    await userService.transferUserDepartment('user-123', 'Engineering', 'Product');
  } catch (error) {
    console.error('Transfer failed:', error.message);
  }

  // Example 3: Order Processing
  console.log('\n' + '='.repeat(50));
  console.log('Example 3: Order Processing Transaction');
  console.log('='.repeat(50));

  try {
    const orderId = await orderService.processOrder(
      'customer-456',
      [
        { sku: 'LAPTOP-001', quantity: 1, price: 999.99 },
        { sku: 'MOUSE-001', quantity: 2, price: 29.99 },
      ],
      {
        street: '123 Main St',
        city: 'San Francisco',
        state: 'CA',
        zip: '94105',
      }
    );
  } catch (error) {
    console.error('Order processing failed:', error.message);
  }

  // Example 4: Health and Flush
  console.log('\n' + '='.repeat(50));
  console.log('Health Check and Flush');
  console.log('='.repeat(50));

  const health = await publisher.getHealth();
  console.log(`\nOutbox Status:`);
  console.log(`  Pending: ${health.pendingCount}`);
  console.log(`  Failed: ${health.failedCount}`);
  console.log(`  Status: ${health.status}`);

  console.log(`\nFlushing events to message broker...`);
  const result = await publisher.flush();
  console.log(`  Published: ${result.published}`);
  console.log(`  Failed: ${result.failed}`);

  console.log('\n=== Transaction Examples Complete ===\n');
}

if (require.main === module) {
  runTransactionExamples().catch(console.error);
}

module.exports = {
  TransactionContext,
  UserService,
  OrderService,
};
