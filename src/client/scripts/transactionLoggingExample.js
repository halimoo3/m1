////////////////////////////////////////////////////////////////////////
// Transaction Logging System Integration Example
// Demonstrates how to use the comprehensive transaction logging system
////////////////////////////////////////////////////////////////////////

import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import { executeUnifiedTransaction, executeWithSignedTransaction, executeWithTransactionHash } from './unifiedTransactionClient.js';

////////////////////////////////////////////////////////////////////////
// Example: Basic Transaction Execution with Logging
////////////////////////////////////////////////////////////////////////

/**
 * Example 1: Execute a simple transaction with automatic logging
 * This demonstrates the most basic usage where all logging happens automatically
 */
export async function basicTransactionExample() {
  try {
    console.log('[EXAMPLE] Starting basic transaction with automatic logging...');
    
    // Execute transaction - logging happens automatically
    const result = await executeUnifiedTransaction({
      amount: 0.001, // 0.001 of native currency
      transactionData: {
        // Your signed transaction data here
        signedTransaction: '0x...' // Example for Ethereum
      }
    });
    
    console.log('[EXAMPLE] Transaction completed successfully:', result);
    console.log('[EXAMPLE] Tracking ID:', result.trackingId);
    
    return result;
    
  } catch (error) {
    console.error('[EXAMPLE] Transaction failed:', error.message);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Example: Advanced Transaction with Custom Logging
////////////////////////////////////////////////////////////////////////

/**
 * Example 2: Execute transaction with additional custom logging data
 * This shows how to add custom metadata to transaction logs
 */
export async function advancedTransactionExample() {
  const statusStore = useTransactionStatusStore();
  
  try {
    console.log('[EXAMPLE] Starting advanced transaction with custom logging...');
    
    // Execute transaction with additional metadata
    const result = await executeWithSignedTransaction(
      0.005, // Amount
      '0x...', // Signed transaction
      null, // Recipient (will use default)
      {
        // Additional custom data that will be logged
        transactionType: 'CUSTOM_TRANSFER',
        description: 'Payment for services',
        customMetadata: {
          orderId: 'ORD-12345',
          customerEmail: 'user@example.com',
          paymentMethod: 'crypto'
        },
        gasLimit: 21000,
        gasPrice: '20000000000' // 20 gwei
      }
    );
    
    console.log('[EXAMPLE] Advanced transaction completed:', result);
    
    // Optional: Add custom log entry for business logic
    statusStore.addToTransactionLog({
      id: `custom_${Date.now()}`,
      blockchain: 'ethereum',
      walletType: 'metamask',
      amount: 0.005,
      status: 'success',
      actionType: 'PAYMENT_PROCESSED',
      customData: {
        businessEvent: 'ORDER_PAYMENT',
        orderId: 'ORD-12345'
      }
    });
    
    return result;
    
  } catch (error) {
    console.error('[EXAMPLE] Advanced transaction failed:', error.message);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Example: Multi-Blockchain Transaction Logging
////////////////////////////////////////////////////////////////////////

/**
 * Example 3: Execute transactions across multiple blockchains with logging
 * This demonstrates how logging works consistently across all supported chains
 */
export async function multiBlockchainExample() {
  const statusStore = useTransactionStatusStore();
  
  console.log('[EXAMPLE] Starting multi-blockchain transaction example...');
  
  const transactions = [
    {
      blockchain: 'ethereum',
      amount: 0.001,
      hash: '0x...',
      description: 'Ethereum transfer'
    },
    {
      blockchain: 'solana',
      amount: 0.1,
      hash: '3...',
      description: 'Solana transfer'
    },
    {
      blockchain: 'bitcoin',
      amount: 0.0001,
      hash: 'bc1...',
      description: 'Bitcoin transfer'
    }
  ];
  
  const results = [];
  
  for (const tx of transactions) {
    try {
      console.log(`[EXAMPLE] Processing ${tx.blockchain.toUpperCase()} transaction...`);
      
      // Note: In real usage, you'd need to switch global configuration
      // This is just an example of how each blockchain logs consistently
      const result = await executeWithTransactionHash(
        tx.amount,
        tx.hash,
        null, // Default recipient
        {
          description: tx.description,
          batchId: 'BATCH-001',
          transactionType: 'MULTI_CHAIN_TRANSFER'
        }
      );
      
      results.push({
        blockchain: tx.blockchain,
        result,
        status: 'success'
      });
      
    } catch (error) {
      console.error(`[EXAMPLE] ${tx.blockchain} transaction failed:`, error.message);
      
      results.push({
        blockchain: tx.blockchain,
        error: error.message,
        status: 'failed'
      });
    }
  }
  
  console.log('[EXAMPLE] Multi-blockchain transactions completed:', results);
  
  // Log summary
  const successCount = results.filter(r => r.status === 'success').length;
  const failCount = results.filter(r => r.status === 'failed').length;
  
  statusStore.addToTransactionLog({
    id: `batch_summary_${Date.now()}`,
    blockchain: 'multi',
    walletType: 'various',
    amount: transactions.reduce((sum, tx) => sum + tx.amount, 0),
    status: failCount === 0 ? 'success' : (successCount === 0 ? 'failed' : 'partial'),
    actionType: 'BATCH_TRANSFER_COMPLETED',
    customData: {
      batchId: 'BATCH-001',
      totalTransactions: transactions.length,
      successCount,
      failCount,
      blockchains: transactions.map(tx => tx.blockchain)
    }
  });
  
  return results;
}

////////////////////////////////////////////////////////////////////////
// Example: Transaction Log Analysis
////////////////////////////////////////////////////////////////////////

/**
 * Example 4: Analyze transaction logs for insights
 * This shows how to query and analyze the comprehensive transaction logs
 */
export function analyzeTransactionLogs() {
  const statusStore = useTransactionStatusStore();
  
  console.log('[EXAMPLE] Analyzing transaction logs...');
  
  // Get all logs
  const allLogs = statusStore.allTransactionLogs;
  console.log(`[EXAMPLE] Total logged transactions: ${allLogs.length}`);
  
  // Get logs by blockchain
  const logsByBlockchain = statusStore.logsByBlockchain;
  console.log('[EXAMPLE] Transactions by blockchain:');
  Object.entries(logsByBlockchain).forEach(([blockchain, logs]) => {
    console.log(`  ${blockchain.toUpperCase()}: ${logs.length} transactions`);
  });
  
  // Get statistics
  const stats = statusStore.logStatistics;
  console.log('[EXAMPLE] Transaction statistics:', {
    total: stats.total,
    successful: stats.successful,
    failed: stats.failed,
    pending: stats.pending,
    successRate: `${stats.successRate}%`
  });
  
  // Get filtered logs - last 24 hours
  const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const recentLogs = statusStore.getTransactionLogs({
    dateFrom: last24Hours
  });
  console.log(`[EXAMPLE] Transactions in last 24 hours: ${recentLogs.length}`);
  
  // Get failed transactions for analysis
  const failedLogs = statusStore.failedLogs;
  console.log(`[EXAMPLE] Failed transactions: ${failedLogs.length}`);
  
  if (failedLogs.length > 0) {
    console.log('[EXAMPLE] Recent failures:');
    failedLogs.slice(0, 5).forEach(log => {
      console.log(`  - ${log.blockchain}: ${log.errorMessage}`);
    });
  }
  
  // Export logs as JSON
  const exportData = statusStore.exportTransactionLogs('json');
  console.log('[EXAMPLE] Export data ready (JSON format)');
  
  return {
    allLogs,
    logsByBlockchain,
    stats,
    recentLogs,
    failedLogs,
    exportData
  };
}

////////////////////////////////////////////////////////////////////////
// Example: Real-time Log Monitoring
////////////////////////////////////////////////////////////////////////

/**
 * Example 5: Set up real-time monitoring of transaction logs
 * This demonstrates how to react to transaction log changes in real-time
 */
export function setupLogMonitoring() {
  const statusStore = useTransactionStatusStore();
  
  console.log('[EXAMPLE] Setting up real-time log monitoring...');
  
  // Monitor for failed transactions
  let lastFailedCount = statusStore.failedLogs.length;
  
  const monitorFailures = setInterval(() => {
    const currentFailedCount = statusStore.failedLogs.length;
    
    if (currentFailedCount > lastFailedCount) {
      const newFailures = currentFailedCount - lastFailedCount;
      console.warn(`[MONITOR] ${newFailures} new failed transaction(s) detected!`);
      
      // Get the latest failed transactions
      const latestFailures = statusStore.failedLogs.slice(0, newFailures);
      latestFailures.forEach(failure => {
        console.error(`[MONITOR] Failed: ${failure.blockchain} - ${failure.errorMessage}`);
        
        // Here you could trigger alerts, send notifications, etc.
        notifyFailure(failure);
      });
      
      lastFailedCount = currentFailedCount;
    }
  }, 5000); // Check every 5 seconds
  
  // Monitor success rate
  let lastSuccessRate = statusStore.logStatistics.successRate;
  
  const monitorSuccessRate = setInterval(() => {
    const currentSuccessRate = statusStore.logStatistics.successRate;
    
    if (Math.abs(currentSuccessRate - lastSuccessRate) > 5) { // 5% change
      console.log(`[MONITOR] Success rate changed: ${lastSuccessRate}% → ${currentSuccessRate}%`);
      lastSuccessRate = currentSuccessRate;
    }
  }, 10000); // Check every 10 seconds
  
  // Return cleanup function
  return () => {
    clearInterval(monitorFailures);
    clearInterval(monitorSuccessRate);
    console.log('[EXAMPLE] Log monitoring stopped');
  };
}

function notifyFailure(failure) {
  // Example notification handler
  console.log(`[NOTIFICATION] Transaction failed: ${failure.id}`);
  
  // You could integrate with:
  // - Toast notifications
  // - Email alerts
  // - Slack/Discord webhooks
  // - Push notifications
  // - Error tracking services (Sentry, etc.)
}

////////////////////////////////////////////////////////////////////////
// Example: Custom Log Filtering and Search
////////////////////////////////////////////////////////////////////////

/**
 * Example 6: Advanced log filtering and search functionality
 * This shows how to implement custom search and filtering on transaction logs
 */
export function advancedLogFiltering() {
  const statusStore = useTransactionStatusStore();
  
  console.log('[EXAMPLE] Demonstrating advanced log filtering...');
  
  // Filter by blockchain and status
  const ethereumSuccessLogs = statusStore.getTransactionLogs({
    blockchain: 'ethereum',
    status: 'success'
  });
  console.log(`[EXAMPLE] Ethereum successful transactions: ${ethereumSuccessLogs.length}`);
  
  // Filter by date range
  const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const thisWeekLogs = statusStore.getTransactionLogs({
    dateFrom: lastWeek
  });
  console.log(`[EXAMPLE] Transactions this week: ${thisWeekLogs.length}`);
  
  // Custom search function
  function searchLogs(searchTerm) {
    const allLogs = statusStore.allTransactionLogs;
    
    return allLogs.filter(log => {
      const searchableText = [
        log.blockchain,
        log.walletType,
        log.status,
        log.txHash,
        log.errorMessage,
        log.senderAddress,
        log.recipientAddress
      ].join(' ').toLowerCase();
      
      return searchableText.includes(searchTerm.toLowerCase());
    });
  }
  
  // Example searches
  const metamaskLogs = searchLogs('metamask');
  const errorLogs = searchLogs('error');
  const hashLogs = searchLogs('0x');
  
  console.log(`[EXAMPLE] Search results:`);
  console.log(`  MetaMask transactions: ${metamaskLogs.length}`);
  console.log(`  Transactions with errors: ${errorLogs.length}`);
  console.log(`  Transactions with hashes: ${hashLogs.length}`);
  
  return {
    ethereumSuccessLogs,
    thisWeekLogs,
    metamaskLogs,
    errorLogs,
    hashLogs,
    searchLogs // Return search function for external use
  };
}

////////////////////////////////////////////////////////////////////////
// Example: Log Data Export and Backup
////////////////////////////////////////////////////////////////////////

/**
 * Example 7: Export and backup transaction logs
 * This demonstrates how to export logs in different formats
 */
export function exportAndBackupLogs() {
  const statusStore = useTransactionStatusStore();
  
  console.log('[EXAMPLE] Exporting and backing up transaction logs...');
  
  // Export as JSON
  const jsonData = statusStore.exportTransactionLogs('json');
  console.log('[EXAMPLE] JSON export ready');
  
  // Export as CSV
  const csvData = statusStore.exportTransactionLogs('csv');
  console.log('[EXAMPLE] CSV export ready');
  
  // Create downloadable files
  function downloadFile(data, filename, type) {
    const blob = new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  
  // Example usage
  function triggerExports() {
    const timestamp = new Date().toISOString().split('T')[0];
    downloadFile(jsonData, `transaction-logs-${timestamp}.json`, 'application/json');
    downloadFile(csvData, `transaction-logs-${timestamp}.csv`, 'text/csv');
  }
  
  // Create backup summary
  const summary = {
    exportDate: new Date().toISOString(),
    totalLogs: statusStore.allTransactionLogs.length,
    statistics: statusStore.logStatistics,
    blockchains: Object.keys(statusStore.logsByBlockchain),
    dateRange: {
      earliest: statusStore.allTransactionLogs[statusStore.allTransactionLogs.length - 1]?.timestamp,
      latest: statusStore.allTransactionLogs[0]?.timestamp
    }
  };
  
  console.log('[EXAMPLE] Backup summary:', summary);
  
  return {
    jsonData,
    csvData,
    summary,
    triggerExports,
    downloadFile
  };
}

////////////////////////////////////////////////////////////////////////
// Example: Integration with Vue Components
////////////////////////////////////////////////////////////////////////

/**
 * Example 8: Vue component integration patterns
 * This shows how to use the logging system within Vue components
 */
export const vueIntegrationExamples = {
  
  // Example composable for transaction logging
  useTransactionLogging() {
    const statusStore = useTransactionStatusStore();
    
    return {
      // Reactive data
      allLogs: computed(() => statusStore.allTransactionLogs),
      failedLogs: computed(() => statusStore.failedLogs),
      successfulLogs: computed(() => statusStore.successfulLogs),
      logStatistics: computed(() => statusStore.logStatistics),
      
      // Methods
      executeTransaction: executeUnifiedTransaction,
      getFilteredLogs: statusStore.getTransactionLogs,
      exportLogs: statusStore.exportTransactionLogs,
      clearLogs: statusStore.clearTransactionLogs,
      
      // Utilities
      searchLogs: (term) => {
        return statusStore.allTransactionLogs.filter(log =>
          Object.values(log).some(value =>
            String(value).toLowerCase().includes(term.toLowerCase())
          )
        );
      }
    };
  },
  
  // Example component setup function
  setupTransactionPage() {
    const { 
      allLogs, 
      logStatistics, 
      executeTransaction, 
      getFilteredLogs 
    } = this.useTransactionLogging();
    
    const isLoading = ref(false);
    const selectedFilters = ref({
      blockchain: '',
      status: '',
      dateFrom: '',
      dateTo: ''
    });
    
    const filteredLogs = computed(() => {
      return getFilteredLogs(selectedFilters.value);
    });
    
    const handleTransaction = async (transactionData) => {
      isLoading.value = true;
      try {
        const result = await executeTransaction(transactionData);
        console.log('Transaction completed:', result);
        return result;
      } catch (error) {
        console.error('Transaction failed:', error);
        throw error;
      } finally {
        isLoading.value = false;
      }
    };
    
    return {
      allLogs,
      filteredLogs,
      logStatistics,
      selectedFilters,
      isLoading,
      handleTransaction
    };
  }
};

////////////////////////////////////////////////////////////////////////
// Export all examples
////////////////////////////////////////////////////////////////////////

export default {
  basicTransactionExample,
  advancedTransactionExample,
  multiBlockchainExample,
  analyzeTransactionLogs,
  setupLogMonitoring,
  advancedLogFiltering,
  exportAndBackupLogs,
  vueIntegrationExamples
};

// Example usage in your application:
/*

// 1. Basic transaction with automatic logging
import { basicTransactionExample } from './transactionLoggingExample.js';
await basicTransactionExample();

// 2. Advanced transaction with custom data
import { advancedTransactionExample } from './transactionLoggingExample.js';
await advancedTransactionExample();

// 3. Analyze existing logs
import { analyzeTransactionLogs } from './transactionLoggingExample.js';
const analysis = analyzeTransactionLogs();

// 4. Set up monitoring
import { setupLogMonitoring } from './transactionLoggingExample.js';
const stopMonitoring = setupLogMonitoring();
// Later: stopMonitoring();

// 5. In a Vue component
import { vueIntegrationExamples } from './transactionLoggingExample.js';
export default {
  setup() {
    return vueIntegrationExamples.setupTransactionPage();
  }
};

*/
