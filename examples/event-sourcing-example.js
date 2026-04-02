/**
 * Event Sourcing Example
 * Demonstrates using outbox pattern with event sourcing
 */

const {
  OutboxManager,
  OutboxPublisher,
  OutboxPolling,
  KafkaPlugin,
} = require('../src/index');

const InMemoryRepository = require('../src/repositories/InMemoryRepository');

/**
 * Bank Account Aggregate - Event Sourced Entity
 */
class BankAccountAggregate {
  constructor(accountId) {
    this.accountId = accountId;
    this.balance = 0;
    this.owner = '';
    this.status = 'new';
    this.transactions = [];
    this.uncommittedEvents = [];
  }

  /**
   * Static factory method to create new account
   */
  static create(accountId, owner) {
    const account = new BankAccountAggregate(accountId);
    account.addEvent('AccountCreated', { accountId, owner, initialBalance: 0 });
    return account;
  }

  /**
   * Deposit money
   */
  deposit(amount, reference) {
    if (amount <= 0) {
      throw new Error('Amount must be positive');
    }

    this.addEvent('MoneyDeposited', {
      amount,
      reference,
      previousBalance: this.balance,
      newBalance: this.balance + amount,
    });
  }

  /**
   * Withdraw money
   */
  withdraw(amount, reference) {
    if (amount <= 0) {
      throw new Error('Amount must be positive');
    }

    if (amount > this.balance) {
      throw new Error('Insufficient funds');
    }

    this.addEvent('MoneyWithdrawn', {
      amount,
      reference,
      previousBalance: this.balance,
      newBalance: this.balance - amount,
    });
  }

  /**
   * Transfer money to another account
   */
  transferOut(amount, toAccountId) {
    if (amount <= 0) {
      throw new Error('Amount must be positive');
    }

    if (amount > this.balance) {
      throw new Error('Insufficient funds for transfer');
    }

    this.addEvent('TransferInitiated', {
      amount,
      toAccountId,
      fromAccountId: this.accountId,
    });
  }

  /**
   * Lock account
   */
  lock() {
    this.addEvent('AccountLocked', { reason: 'Security lock' });
  }

  /**
   * Close account
   */
  close() {
    this.addEvent('AccountClosed', { finalBalance: this.balance });
  }

  /**
   * Add event to uncommitted list
   */
  addEvent(eventType, payload) {
    this.uncommittedEvents.push({
      aggregateId: this.accountId,
      eventType,
      payload,
    });

    // Apply event immediately
    this._applyEvent(eventType, payload);
  }

  /**
   * Apply event to aggregate state
   */
  _applyEvent(eventType, payload) {
    switch (eventType) {
      case 'AccountCreated':
        this.owner = payload.owner;
        this.balance = payload.initialBalance || 0;
        this.status = 'active';
        break;

      case 'MoneyDeposited':
        this.balance = payload.newBalance;
        this.transactions.push({
          type: 'deposit',
          amount: payload.amount,
          timestamp: new Date(),
        });
        break;

      case 'MoneyWithdrawn':
        this.balance = payload.newBalance;
        this.transactions.push({
          type: 'withdrawal',
          amount: payload.amount,
          timestamp: new Date(),
        });
        break;

      case 'TransferInitiated':
        this.balance -= payload.amount;
        this.transactions.push({
          type: 'transfer_out',
          amount: payload.amount,
          to: payload.toAccountId,
          timestamp: new Date(),
        });
        break;

      case 'AccountLocked':
        this.status = 'locked';
        break;

      case 'AccountClosed':
        this.status = 'closed';
        break;
    }
  }

  /**
   * Get uncommitted events
   */
  getUncommittedEvents() {
    return [...this.uncommittedEvents];
  }

  /**
   * Clear uncommitted events after commit
   */
  clearUncommittedEvents() {
    this.uncommittedEvents = [];
  }

  /**
   * Get current state
   */
  getState() {
    return {
      accountId: this.accountId,
      owner: this.owner,
      balance: this.balance,
      status: this.status,
      transactionCount: this.transactions.length,
      lastTransaction: this.transactions[this.transactions.length - 1] || null,
    };
  }
}

/**
 * Event Store - Saves aggregates as event streams
 */
class EventStore {
  constructor(outboxPublisher) {
    this.publisher = outboxPublisher;
    this.snapshots = new Map(); // For demo purposes
  }

  /**
   * Save aggregate (publishes all uncommitted events)
   */
  async save(aggregate) {
    const uncommitted = aggregate.getUncommittedEvents();

    if (uncommitted.length === 0) {
      console.log(`  ℹ️  No changes to save for ${aggregate.accountId}`);
      return;
    }

    console.log(`  📝 Saving ${uncommitted.length} events for ${aggregate.accountId}`);

    // Publish all events atomically
    await this.publisher.publishMultiple(aggregate.accountId, uncommitted);

    // Clear uncommitted events
    aggregate.clearUncommittedEvents();

    console.log('  ✓ Events saved to outbox');
  }

  /**
   * Load aggregate from events
   */
  async load(accountId, events) {
    // Create new instance
    const aggregate = new BankAccountAggregate(accountId);

    // Replay all events
    console.log(`  🔄 Replaying ${events.length} events for ${accountId}`);

    for (const event of events) {
      const payload = typeof event.payload === 'string' 
        ? JSON.parse(event.payload) 
        : event.payload;
      
      aggregate._applyEvent(event.eventType, payload);
    }

    return aggregate;
  }
}

/**
 * Run Event Sourcing Example
 */
async function runEventSourcingExample() {
  console.log('=== Event Sourcing with Outbox Pattern ===\n');

  const repository = new InMemoryRepository();
  const plugin = new KafkaPlugin({ brokers: ['localhost:9092'] });
  const manager = new OutboxManager(repository, plugin);
  const publisher = new OutboxPublisher(manager);
  const eventStore = new EventStore(publisher);

  // Example 1: Account Creation
  console.log('\n' + '='.repeat(50));
  console.log('Step 1: Create Account');
  console.log('='.repeat(50));

  const account1 = BankAccountAggregate.create('ACC-001', 'Alice Johnson');
  console.log('Account created (in-memory)');
  console.log(`State: ${JSON.stringify(account1.getState())}`);

  await eventStore.save(account1);
  console.log(`State after save: ${JSON.stringify(account1.getState())}`);

  // Example 2: Account Transactions
  console.log('\n' + '='.repeat(50));
  console.log('Step 2: Multiple Transactions');
  console.log('='.repeat(50));

  const account2 = BankAccountAggregate.create('ACC-002', 'Bob Smith');
  console.log('\nDepositing $1000...');
  account2.deposit(1000, 'Initial deposit');

  console.log('Depositing $500...');
  account2.deposit(500, 'Salary');

  console.log('Withdrawing $200...');
  account2.withdraw(200, 'ATM withdrawal');

  console.log(`State after transactions: ${JSON.stringify(account2.getState())}`);

  await eventStore.save(account2);

  // Example 3: Complex Transaction
  console.log('\n' + '='.repeat(50));
  console.log('Step 3: Transfer and Lock');
  console.log('='.repeat(50));

  const account3 = BankAccountAggregate.create('ACC-003', 'Charlie Brown');
  console.log('\nDepositing $2000...');
  account3.deposit(2000, 'Initial');

  console.log('Transferring $500 to ACC-002...');
  account3.transferOut(500, 'ACC-002');

  console.log('Locking account...');
  account3.lock();

  console.log(`State after lock: ${JSON.stringify(account3.getState())}`);

  await eventStore.save(account3);

  // Example 4: Health and Flush
  console.log('\n' + '='.repeat(50));
  console.log('Step 4: Health Check and Flush');
  console.log('='.repeat(50));

  const health = await publisher.getHealth();
  console.log(`\nPending events: ${health.pendingCount}`);
  console.log(`Failed events: ${health.failedCount}`);
  console.log(`Status: ${health.status}`);

  console.log(`\nFlushing to message broker...`);
  const result = await publisher.flush();
  console.log(`Published: ${result.published}`);
  console.log(`Failed: ${result.failed}`);

  // Example 5: Verify snapshot behavior
  console.log('\n' + '='.repeat(50));
  console.log('Step 5: Event Replay (Snapshot simulation)');
  console.log('='.repeat(50));

  const savedEvents = await repository.findByAggregateId('ACC-002');
  console.log(`\nFound ${savedEvents.length} events for ACC-002`);

  const replayedAccount = await eventStore.load('ACC-002', savedEvents);
  console.log(`\nReplayed account state: ${JSON.stringify(replayedAccount.getState())}`);

  console.log('\n=== Event Sourcing Example Complete ===\n');
}

if (require.main === module) {
  runEventSourcingExample().catch(console.error);
}

module.exports = {
  BankAccountAggregate,
  EventStore,
};
