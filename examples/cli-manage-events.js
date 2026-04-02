#!/usr/bin/env node
/**
 * CLI Tool to Manage Failed Events
 * 
 * Usage:
 *   node examples/cli-manage-events.js list              - List all failed events
 *   node examples/cli-manage-events.js resubmit <id>     - Resubmit a specific event
 *   node examples/cli-manage-events.js resubmit-all      - Resubmit all failed events
 *   node examples/cli-manage-events.js delete <id>       - Delete a failed event
 *   node examples/cli-manage-events.js audit <id>        - View audit trail
 *   node examples/cli-manage-events.js stats             - View statistics
 */

const DatabaseService = require('../src/database/DatabaseService');
const Table = require('cli-table3');

let db;

// === Colors for console output ===
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// === Initialize Database ===
async function init() {
  db = new DatabaseService('./data/outbox.db');
  await db.initialize();
}

// === Commands ===

async function listFailedEvents() {
  log('\n📋 Failed Events:', 'cyan');
  const events = await db.getFailedEvents(1000);

  if (events.length === 0) {
    log('✅ No failed events', 'green');
    return;
  }

  const table = new Table({
    head: ['ID', 'Aggregate ID', 'Event Type', 'Retry Count', 'Failed At'],
    colWidths: [10, 20, 20, 15, 30],
  });

  events.forEach((event) => {
    table.push([
      event.id.substring(0, 8),
      event.aggregateId,
      event.eventType,
      `${event.retryCount}/${event.maxRetries}`,
      new Date(event.failedAt).toLocaleString(),
    ]);
  });

  console.log(table.toString());
  log(`\nTotal: ${events.length} failed events\n`, 'yellow');
}

async function resubmitEvent(eventId) {
  try {
    const event = await db.resubmitEvent(eventId);
    log(`\n✅ Event ${eventId.substring(0, 8)} resubmitted successfully`, 'green');
    log(`   Status: ${event.status}`);
    log(`   Retry Count: ${event.retryCount}\n`, 'green');
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, 'red');
  }
}

async function resubmitAllFailed() {
  try {
    const events = await db.getFailedEvents(10000);

    if (events.length === 0) {
      log('\n✅ No failed events to resubmit', 'green');
      return;
    }

    log(`\n⏳ Resubmitting ${events.length} failed events...`, 'yellow');

    for (const event of events) {
      await db.resubmitEvent(event.id);
    }

    log(`\n✅ Successfully resubmitted ${events.length} events`, 'green');
    log('   All events set to pending status\n', 'green');
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, 'red');
  }
}

async function deleteEvent(eventId) {
  try {
    const deleted = await db.deleteEvent(eventId);
    if (deleted) {
      log(`\n✅ Event ${eventId.substring(0, 8)} deleted successfully\n`, 'green');
    } else {
      log(`\n❌ Event not found\n`, 'red');
    }
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, 'red');
  }
}

async function viewAuditTrail(eventId) {
  try {
    const audit = await db.getAuditTrail(eventId);

    if (audit.length === 0) {
      log(`\n⚠️  No audit trail found for event ${eventId.substring(0, 8)}\n`, 'yellow');
      return;
    }

    log(`\n📊 Audit Trail for Event ${eventId.substring(0, 8)}:`, 'cyan');

    const table = new Table({
      head: ['Timestamp', 'Action', 'Details'],
      colWidths: [30, 15, 50],
    });

    audit.forEach((log) => {
      table.push([
        new Date(log.timestamp).toLocaleString(),
        log.action,
        JSON.stringify(log.details || {}),
      ]);
    });

    console.log(table.toString());
    console.log('');
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, 'red');
  }
}

async function viewStats() {
  try {
    const stats = await db.getEventStats();

    log('\n📈 Event Statistics:', 'cyan');
    const table = new Table({
      colWidths: [20, 15],
    });

    table.push(['Total Events', stats.total.toString()]);
    table.push(['Pending', stats.pending.toString()]);
    table.push(['Published', stats.published.toString()]);
    table.push(['Failed', stats.failed.toString()]);

    console.log(table.toString());
    console.log('');
  } catch (error) {
    log(`\n❌ Error: ${error.message}\n`, 'red');
  }
}

function showHelp() {
  log(`
🔧 Outbox Pattern - Event Management CLI
==========================================

Usage:
  node examples/cli-manage-events.js <command> [options]

Commands:
  list              List all failed events
  resubmit <id>     Resubmit a specific event by ID
  resubmit-all      Resubmit all failed events
  delete <id>       Delete a failed event by ID
  audit <id>        View audit trail for an event
  stats             View event statistics
  help              Show this help message

Examples:
  node examples/cli-manage-events.js list
  node examples/cli-manage-events.js resubmit abc12345
  node examples/cli-manage-events.js resubmit-all
  node examples/cli-manage-events.js audit abc12345
  node examples/cli-manage-events.js stats

`, 'cyan');
}

// === Main ===
async function main() {
  const [, , command, arg] = process.argv;

  if (!command || command === 'help') {
    showHelp();
    process.exit(0);
  }

  try {
    await init();

    switch (command) {
      case 'list':
        await listFailedEvents();
        break;
      case 'resubmit':
        if (!arg) {
          log('❌ Event ID required', 'red');
          showHelp();
          process.exit(1);
        }
        await resubmitEvent(arg);
        break;
      case 'resubmit-all':
        await resubmitAllFailed();
        break;
      case 'delete':
        if (!arg) {
          log('❌ Event ID required', 'red');
          showHelp();
          process.exit(1);
        }
        await deleteEvent(arg);
        break;
      case 'audit':
        if (!arg) {
          log('❌ Event ID required', 'red');
          showHelp();
          process.exit(1);
        }
        await viewAuditTrail(arg);
        break;
      case 'stats':
        await viewStats();
        break;
      default:
        log(`❌ Unknown command: ${command}`, 'red');
        showHelp();
        process.exit(1);
    }

    await db.close();
    process.exit(0);
  } catch (error) {
    log(`\n❌ Fatal Error: ${error.message}\n`, 'red');
    process.exit(1);
  }
}

main();
