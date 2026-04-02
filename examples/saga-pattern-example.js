/**
 * Saga Pattern Example
 * Demonstrates using outbox pattern with distributed sagas
 */

const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
} = require('../src/index');

const InMemoryRepository = require('../src/repositories/InMemoryRepository');

/**
 * User Registration Saga
 * Steps:
 * 1. Create user account
 * 2. Send verification email
 * 3. Initialize user settings
 * 4. Send welcome notification
 */
class UserRegistrationSaga {
  constructor(outboxPublisher, eventBus) {
    this.publisher = outboxPublisher;
    this.eventBus = eventBus;
  }

  async execute(userData) {
    const userId = `user-${Date.now()}`;

    console.log(`\n📝 Starting User Registration Saga for: ${userId}`);
    console.log(`   Data: ${JSON.stringify(userData)}`);

    try {
      // Step 1: Create user
      console.log('\n  Step 1: Creating user account...');
      await this.publisher.publishMultiple(userId, [
        {
          eventType: 'UserCreated',
          payload: {
            name: userData.name,
            email: userData.email,
          },
          metadata: { step: 1 },
        },
      ]);
      console.log('  ✓ User creation event recorded');

      // Step 2: Send email and initialize
      console.log('\n  Step 2: Sending verification email...');
      await this.publisher.publishMultiple(userId, [
        {
          eventType: 'VerificationEmailScheduled',
          payload: {
            email: userData.email,
            token: this._generateToken(),
          },
          metadata: { step: 2 },
        },
        {
          eventType: 'UserSettingsInitialized',
          payload: {
            theme: 'light',
            notifications: true,
            language: 'en',
          },
          metadata: { step: 2 },
        },
      ]);
      console.log('  ✓ Email and settings events recorded');

      // Step 3: Send welcome notification
      console.log('\n  Step 3: Sending welcome notification...');
      await this.publisher.publish(userId, 'WelcomeNotificationScheduled', {
        type: 'email',
        template: 'welcome',
        recipientEmail: userData.email,
      });
      console.log('  ✓ Welcome notification recorded');

      console.log(`\n✅ Saga completed for user: ${userId}`);
      return userId;
    } catch (error) {
      console.error(`\n❌ Saga failed: ${error.message}`);

      // Publish compensation event
      await this.publisher.publish(userId, 'UserRegistrationFailed', {
        reason: error.message,
      });

      throw error;
    }
  }

  async compensate(userId, reason) {
    console.log(`\n🔄 Running compensation for: ${userId}`);
    console.log(`   Reason: ${reason}`);

    await this.publisher.publishMultiple(userId, [
      {
        eventType: 'UserAccountRollback',
        payload: { reason },
      },
      {
        eventType: 'VerificationEmailCancelled',
        payload: {},
      },
    ]);

    console.log('✓ Compensation events recorded');
  }

  _generateToken() {
    return Math.random().toString(36).substring(2, 15);
  }
}

/**
 * Order Processing Saga
 */
class OrderProcessingSaga {
  constructor(outboxPublisher) {
    this.publisher = outboxPublisher;
  }

  async processOrder(orderId, items, customerId) {
    console.log(`\n📦 Processing Order Saga: ${orderId}`);

    try {
      // Step 1: Create order
      await this.publisher.publish(orderId, 'OrderCreated', {
        customerId,
        items,
        totalAmount: this._calculateTotal(items),
        status: 'pending',
      });
      console.log('  ✓ Order created');

      // Step 2: Reserve inventory
      await this.publisher.publish(orderId, 'InventoryReserved', {
        items: items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
      });
      console.log('  ✓ Inventory reserved');

      // Step 3: Process payment
      await this.publisher.publish(orderId, 'PaymentProcessed', {
        customerId,
        amount: this._calculateTotal(items),
        paymentMethod: 'credit_card',
      });
      console.log('  ✓ Payment processed');

      // Step 4: Ship order
      await this.publisher.publish(orderId, 'OrderShipped', {
        trackingNumber: this._generateTrackingNumber(),
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      });
      console.log('  ✓ Order shipped');

      // Step 5: Send confirmation
      await this.publisher.publish(orderId, 'OrderConfirmationSent', {
        customerId,
      });
      console.log('  ✓ Confirmation sent');

      console.log(`\n✅ Order processing completed: ${orderId}`);
    } catch (error) {
      console.error(`\n❌ Order processing failed: ${error.message}`);
      await this._rollbackOrder(orderId);
      throw error;
    }
  }

  async _rollbackOrder(orderId) {
    await this.publisher.publishMultiple(orderId, [
      {
        eventType: 'OrderCancelled',
        payload: { reason: 'Processing failed' },
      },
      {
        eventType: 'InventoryReleased',
        payload: {},
      },
      {
        eventType: 'PaymentRefunded',
        payload: {},
      },
    ]);
  }

  _calculateTotal(items) {
    return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }

  _generateTrackingNumber() {
    return 'TRACK-' + Math.random().toString(36).substring(2, 11).toUpperCase();
  }
}

/**
 * Run Saga Examples
 */
async function runSagaExamples() {
  console.log('=== Saga Pattern Examples ===\n');

  const repository = new InMemoryRepository();
  const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);

  // Example 1: User Registration Saga
  console.log('\n' + '='.repeat(50));
  console.log('Example 1: User Registration Saga');
  console.log('='.repeat(50));

  const userSaga = new UserRegistrationSaga(publisher, null);

  try {
    const userId = await userSaga.execute({
      name: 'Alice Johnson',
      email: 'alice@example.com',
    });

    console.log(`\nFlush pending events...`);
    const result = await publisher.flush();
    console.log(`Result: ${result.published} published, ${result.failed} failed`);
  } catch (error) {
    console.error('Saga execution failed:', error.message);
  }

  // Example 2: Order Processing Saga
  console.log('\n' + '='.repeat(50));
  console.log('Example 2: Order Processing Saga');
  console.log('='.repeat(50));

  const orderSaga = new OrderProcessingSaga(publisher);

  try {
    const orderId = `order-${Date.now()}`;
    await orderSaga.processOrder(orderId, [
      { sku: 'PROD-001', quantity: 2, price: 29.99 },
      { sku: 'PROD-002', quantity: 1, price: 49.99 },
    ], 'customer-123');

    console.log(`\nFlush pending events...`);
    const result = await publisher.flush();
    console.log(`Result: ${result.published} published, ${result.failed} failed`);
  } catch (error) {
    console.error('Order saga failed:', error.message);
  }

  // Example 3: Health check
  console.log('\n' + '='.repeat(50));
  console.log('Health Check');
  console.log('='.repeat(50));

  const health = await publisher.getHealth();
  console.log(`\nHealth Status: ${health.status}`);
  console.log(`Pending Events: ${health.pendingCount}`);
  console.log(`Failed Events: ${health.failedCount}`);
  console.log(`Broker: ${health.brokerPlugin}`);

  console.log('\n=== Saga Examples Complete ===\n');
}

if (require.main === module) {
  runSagaExamples().catch(console.error);
}

module.exports = {
  UserRegistrationSaga,
  OrderProcessingSaga,
};
