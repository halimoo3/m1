////////////////////////////////////////////////////////////////////////
// Transaction Status Tracking Store
// Real-time tracking of transaction states across all blockchains
////////////////////////////////////////////////////////////////////////

import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

export const useTransactionStatusStore = defineStore('transactionStatus', () => {
  
  ////////////////////////////////////////////////////////////////////////
  // State
  ////////////////////////////////////////////////////////////////////////
  
  const transactions = ref(new Map());
  const transactionLogs = ref([]);
  const isConnected = ref(false);
  const lastUpdate = ref(null);
  const maxLogEntries = ref(1000); // Limit log entries to prevent memory issues
  
  ////////////////////////////////////////////////////////////////////////
  // Transaction Status Types
  ////////////////////////////////////////////////////////////////////////
  
  const TRANSACTION_STATUS = {
    PREPARING: 'preparing',
    PENDING: 'pending',
    CONFIRMING: 'confirming',
    SUCCESS: 'success',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
  };
  
  ////////////////////////////////////////////////////////////////////////
  // Computed Properties
  ////////////////////////////////////////////////////////////////////////
  
  const activeTransactions = computed(() => {
    return Array.from(transactions.value.values()).filter(tx => 
      tx.status === TRANSACTION_STATUS.PREPARING ||
      tx.status === TRANSACTION_STATUS.PENDING ||
      tx.status === TRANSACTION_STATUS.CONFIRMING
    );
  });
  
  const completedTransactions = computed(() => {
    return Array.from(transactions.value.values()).filter(tx =>
      tx.status === TRANSACTION_STATUS.SUCCESS ||
      tx.status === TRANSACTION_STATUS.FAILED ||
      tx.status === TRANSACTION_STATUS.CANCELLED
    );
  });
  
  const pendingCount = computed(() => activeTransactions.value.length);
  
  const recentTransactions = computed(() => {
    return Array.from(transactions.value.values())
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 10);
  });

  // Comprehensive transaction logs
  const allTransactionLogs = computed(() => {
    return transactionLogs.value
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  });

  const successfulLogs = computed(() => {
    return transactionLogs.value.filter(log => log.status === TRANSACTION_STATUS.SUCCESS)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  });

  const failedLogs = computed(() => {
    return transactionLogs.value.filter(log => log.status === TRANSACTION_STATUS.FAILED)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  });

  const logsByBlockchain = computed(() => {
    const grouped = {};
    transactionLogs.value.forEach(log => {
      const blockchain = log.blockchain.toLowerCase();
      if (!grouped[blockchain]) {
        grouped[blockchain] = [];
      }
      grouped[blockchain].push(log);
    });

    // Sort each blockchain's logs by timestamp
    Object.keys(grouped).forEach(blockchain => {
      grouped[blockchain].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    });

    return grouped;
  });

  const logStatistics = computed(() => {
    const total = transactionLogs.value.length;
    const successful = successfulLogs.value.length;
    const failed = failedLogs.value.length;
    const pending = transactionLogs.value.filter(log =>
      log.status === TRANSACTION_STATUS.PENDING ||
      log.status === TRANSACTION_STATUS.CONFIRMING ||
      log.status === TRANSACTION_STATUS.PREPARING
    ).length;

    return {
      total,
      successful,
      failed,
      pending,
      successRate: total > 0 ? (successful / total * 100).toFixed(1) : 0
    };
  });
  
  ////////////////////////////////////////////////////////////////////////
  // Actions
  ////////////////////////////////////////////////////////////////////////
  
  /**
   * Add new transaction to tracking
   */
  function addTransaction(transactionData) {
    const txId = transactionData.id || generateTransactionId();
    const timestamp = new Date().toISOString();

    const transaction = {
      id: txId,
      txHash: transactionData.txHash || null,
      blockchain: transactionData.blockchain,
      walletType: transactionData.walletType,
      amount: transactionData.amount,
      recipientAddress: transactionData.recipientAddress,
      senderAddress: transactionData.senderAddress,
      status: TRANSACTION_STATUS.PREPARING,
      timestamp,
      confirmations: 0,
      gasUsed: null,
      blockNumber: null,
      explorerUrl: null,
      errorMessage: null,
      statusHistory: [{
        status: TRANSACTION_STATUS.PREPARING,
        timestamp,
        message: 'Transaction preparation started'
      }]
    };

    transactions.value.set(txId, transaction);

    // Add to comprehensive logs
    addToTransactionLog({
      id: txId,
      blockchain: transactionData.blockchain,
      walletType: transactionData.walletType,
      amount: transactionData.amount,
      recipientAddress: transactionData.recipientAddress,
      senderAddress: transactionData.senderAddress,
      status: TRANSACTION_STATUS.PREPARING,
      timestamp,
      txHash: null,
      errorMessage: null,
      actionType: 'TRANSACTION_STARTED'
    });

    console.log(`[TX_TRACKER] Added transaction: ${txId} (${transaction.blockchain})`);

    return txId;
  }
  
  /**
   * Update transaction status
   */
  function updateTransactionStatus(txId, status, data = {}) {
    const transaction = transactions.value.get(txId);
    if (!transaction) {
      console.warn(`[TX_TRACKER] Transaction not found: ${txId}`);
      return;
    }

    const previousStatus = transaction.status;
    const timestamp = new Date().toISOString();
    transaction.status = status;
    transaction.lastUpdate = timestamp;

    // Update additional data
    if (data.txHash) transaction.txHash = data.txHash;
    if (data.confirmations !== undefined) transaction.confirmations = data.confirmations;
    if (data.gasUsed) transaction.gasUsed = data.gasUsed;
    if (data.blockNumber) transaction.blockNumber = data.blockNumber;
    if (data.errorMessage) transaction.errorMessage = data.errorMessage;
    if (data.explorerUrl) transaction.explorerUrl = data.explorerUrl;

    // Add to status history
    transaction.statusHistory.push({
      status,
      timestamp,
      message: getStatusMessage(status, data),
      data: data
    });

    // Update comprehensive log
    updateTransactionLog(txId, {
      status,
      timestamp,
      txHash: data.txHash || transaction.txHash,
      errorMessage: data.errorMessage || null,
      confirmations: data.confirmations,
      gasUsed: data.gasUsed,
      blockNumber: data.blockNumber,
      actionType: getActionTypeFromStatus(status, previousStatus)
    });

    console.log(`[TX_TRACKER] Updated ${txId}: ${previousStatus} → ${status}`);

    // Trigger notifications for important status changes
    if (status === TRANSACTION_STATUS.SUCCESS) {
      notifyTransactionSuccess(transaction);
    } else if (status === TRANSACTION_STATUS.FAILED) {
      notifyTransactionFailed(transaction);
    }

    lastUpdate.value = timestamp;
  }
  
  /**
   * Mark transaction as pending with hash
   */
  function markTransactionPending(txId, txHash, blockchain) {
    updateTransactionStatus(txId, TRANSACTION_STATUS.PENDING, {
      txHash,
      explorerUrl: generateExplorerUrl(txHash, blockchain)
    });
  }
  
  /**
   * Mark transaction as confirming
   */
  function markTransactionConfirming(txId, confirmations = 1) {
    updateTransactionStatus(txId, TRANSACTION_STATUS.CONFIRMING, {
      confirmations
    });
  }
  
  /**
   * Mark transaction as successful
   */
  function markTransactionSuccess(txId, data = {}) {
    updateTransactionStatus(txId, TRANSACTION_STATUS.SUCCESS, {
      confirmations: data.confirmations || 1,
      gasUsed: data.gasUsed,
      blockNumber: data.blockNumber,
      ...data
    });
  }
  
  /**
   * Mark transaction as failed
   */
  function markTransactionFailed(txId, errorMessage, data = {}) {
    updateTransactionStatus(txId, TRANSACTION_STATUS.FAILED, {
      errorMessage,
      ...data
    });
  }
  
  /**
   * Remove transaction from tracking
   */
  function removeTransaction(txId) {
    if (transactions.value.delete(txId)) {
      console.log(`[TX_TRACKER] Removed transaction: ${txId}`);
    }
  }
  
  /**
   * Clear all completed transactions
   */
  function clearCompletedTransactions() {
    const completed = completedTransactions.value;
    completed.forEach(tx => {
      transactions.value.delete(tx.id);
    });
    console.log(`[TX_TRACKER] Cleared ${completed.length} completed transactions`);
  }

  /**
   * Clear all transactions
   */
  function clearAllTransactions() {
    const count = transactions.value.size;
    transactions.value.clear();
    console.log(`[TX_TRACKER] Cleared all ${count} transactions`);
  }

  /**
   * Clear transaction logs (separate from active transactions)
   */
  function clearTransactionLogs() {
    const count = transactionLogs.value.length;
    transactionLogs.value = [];
    console.log(`[TX_LOG] Cleared ${count} transaction log entries`);
  }

  /**
   * Clear old log entries to prevent memory issues
   */
  function trimTransactionLogs() {
    if (transactionLogs.value.length > maxLogEntries.value) {
      const excess = transactionLogs.value.length - maxLogEntries.value;
      // Remove oldest entries (keep newest)
      const sorted = transactionLogs.value.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      transactionLogs.value = sorted.slice(0, maxLogEntries.value);
      console.log(`[TX_LOG] Trimmed ${excess} old log entries`);
    }
  }
  
  ////////////////////////////////////////////////////////////////////////
  // WebSocket Integration
  ////////////////////////////////////////////////////////////////////////
  
  /**
   * Initialize WebSocket connection for real-time updates
   */
  function initializeWebSocketTracking() {
    if (!window.socket) {
      console.warn('[TX_TRACKER] WebSocket not available');
      return;
    }
    
    // Listen for transaction status updates
    window.socket.on('transaction_status_update', (data) => {
      console.log('[TX_TRACKER] Received status update:', data);
      
      if (data.txId && data.status) {
        updateTransactionStatus(data.txId, data.status, data.data || {});
      }
    });
    
    // Listen for transaction confirmations
    window.socket.on('transaction_confirmation', (data) => {
      console.log('[TX_TRACKER] Received confirmation:', data);
      
      if (data.txId) {
        markTransactionConfirming(data.txId, data.confirmations);
      }
    });
    
    // Listen for transaction completion
    window.socket.on('transaction_completed', (data) => {
      console.log('[TX_TRACKER] Transaction completed:', data);
      
      if (data.txId) {
        if (data.success) {
          markTransactionSuccess(data.txId, data.data || {});
        } else {
          markTransactionFailed(data.txId, data.error || 'Transaction failed', data.data || {});
        }
      }
    });
    
    isConnected.value = true;
    console.log('[TX_TRACKER] WebSocket tracking initialized');
  }
  
  /**
   * Disconnect WebSocket tracking
   */
  function disconnectWebSocketTracking() {
    if (window.socket) {
      window.socket.off('transaction_status_update');
      window.socket.off('transaction_confirmation');
      window.socket.off('transaction_completed');
    }
    isConnected.value = false;
    console.log('[TX_TRACKER] WebSocket tracking disconnected');
  }
  
  ////////////////////////////////////////////////////////////////////////
  // Utility Functions
  ////////////////////////////////////////////////////////////////////////
  
  function generateTransactionId() {
    return `tx_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  function getStatusMessage(status, data = {}) {
    const messages = {
      [TRANSACTION_STATUS.PREPARING]: 'Preparing transaction...',
      [TRANSACTION_STATUS.PENDING]: `Transaction submitted${data.txHash ? ` (${data.txHash.substring(0, 10)}...)` : ''}`,
      [TRANSACTION_STATUS.CONFIRMING]: `Confirming... (${data.confirmations || 1} confirmations)`,
      [TRANSACTION_STATUS.SUCCESS]: 'Transaction confirmed successfully',
      [TRANSACTION_STATUS.FAILED]: `Transaction failed${data.errorMessage ? `: ${data.errorMessage}` : ''}`,
      [TRANSACTION_STATUS.CANCELLED]: 'Transaction cancelled'
    };
    
    return messages[status] || 'Unknown status';
  }
  
  function generateExplorerUrl(txHash, blockchain) {
    const explorers = {
      ethereum: `https://etherscan.io/tx/${txHash}`,
      solana: `https://explorer.solana.com/tx/${txHash}`,
      bitcoin: `https://blockstream.info/tx/${txHash}`,
      aptos: `https://explorer.aptoslabs.com/txn/${txHash}`,
      cardano: `https://cardanoscan.io/transaction/${txHash}`,
      sui: `https://explorer.sui.io/txblock/${txHash}`
    };
    
    return explorers[blockchain.toLowerCase()] || null;
  }
  
  function notifyTransactionSuccess(transaction) {
    // You can integrate with notification system here
    console.log(`✅ Transaction successful: ${transaction.id}`);
  }
  
  function notifyTransactionFailed(transaction) {
    // You can integrate with notification system here
    console.error(`❌ Transaction failed: ${transaction.id} - ${transaction.errorMessage}`);
  }

  function generateLogId() {
    return `log_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
  }

  function getActionTypeFromStatus(newStatus, previousStatus) {
    const actionMap = {
      [TRANSACTION_STATUS.PREPARING]: 'TRANSACTION_PREPARING',
      [TRANSACTION_STATUS.PENDING]: 'TRANSACTION_SUBMITTED',
      [TRANSACTION_STATUS.CONFIRMING]: 'TRANSACTION_CONFIRMING',
      [TRANSACTION_STATUS.SUCCESS]: 'TRANSACTION_COMPLETED',
      [TRANSACTION_STATUS.FAILED]: 'TRANSACTION_FAILED',
      [TRANSACTION_STATUS.CANCELLED]: 'TRANSACTION_CANCELLED'
    };

    return actionMap[newStatus] || 'TRANSACTION_UPDATED';
  }
  
  /**
   * Get transaction by ID
   */
  function getTransaction(txId) {
    return transactions.value.get(txId);
  }
  
  /**
   * Get transactions by blockchain
   */
  function getTransactionsByBlockchain(blockchain) {
    return Array.from(transactions.value.values()).filter(tx => 
      tx.blockchain.toLowerCase() === blockchain.toLowerCase()
    );
  }
  
  /**
   * Get transactions by status
   */
  function getTransactionsByStatus(status) {
    return Array.from(transactions.value.values()).filter(tx => tx.status === status);
  }

  ////////////////////////////////////////////////////////////////////////
  // Transaction Logging Functions
  ////////////////////////////////////////////////////////////////////////

  /**
   * Add entry to comprehensive transaction log
   */
  function addToTransactionLog(logEntry) {
    const log = {
      ...logEntry,
      logId: generateLogId(),
      timestamp: logEntry.timestamp || new Date().toISOString()
    };

    transactionLogs.value.push(log);
    trimTransactionLogs(); // Prevent memory issues

    console.log(`[TX_LOG] Added log entry: ${log.actionType} for ${log.id}`);
  }

  /**
   * Update existing transaction log entry
   */
  function updateTransactionLog(txId, updateData) {
    // Find the most recent log entry for this transaction
    const logIndex = transactionLogs.value.findIndex(log => log.id === txId);

    if (logIndex !== -1) {
      // Update existing log entry
      const existingLog = transactionLogs.value[logIndex];
      transactionLogs.value[logIndex] = {
        ...existingLog,
        ...updateData,
        lastUpdated: new Date().toISOString()
      };
    } else {
      // Create new log entry if not found
      const transaction = transactions.value.get(txId);
      if (transaction) {
        addToTransactionLog({
          id: txId,
          blockchain: transaction.blockchain,
          walletType: transaction.walletType,
          amount: transaction.amount,
          recipientAddress: transaction.recipientAddress,
          senderAddress: transaction.senderAddress,
          ...updateData
        });
      }
    }
  }

  /**
   * Get transaction logs with filtering options
   */
  function getTransactionLogs(filter = {}) {
    let logs = [...transactionLogs.value];

    if (filter.blockchain) {
      logs = logs.filter(log => log.blockchain.toLowerCase() === filter.blockchain.toLowerCase());
    }

    if (filter.status) {
      logs = logs.filter(log => log.status === filter.status);
    }

    if (filter.walletType) {
      logs = logs.filter(log => log.walletType === filter.walletType);
    }

    if (filter.dateFrom) {
      const fromDate = new Date(filter.dateFrom);
      logs = logs.filter(log => new Date(log.timestamp) >= fromDate);
    }

    if (filter.dateTo) {
      const toDate = new Date(filter.dateTo);
      logs = logs.filter(log => new Date(log.timestamp) <= toDate);
    }

    return logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }

  /**
   * Export transaction logs as JSON
   */
  function exportTransactionLogs(format = 'json') {
    const logs = allTransactionLogs.value;

    if (format === 'json') {
      return JSON.stringify(logs, null, 2);
    } else if (format === 'csv') {
      const headers = ['Timestamp', 'Blockchain', 'Wallet Type', 'Amount', 'Status', 'Transaction Hash', 'Error Message'];
      const csvRows = [headers.join(',')];

      logs.forEach(log => {
        const row = [
          log.timestamp,
          log.blockchain,
          log.walletType,
          log.amount,
          log.status,
          log.txHash || '',
          log.errorMessage || ''
        ].map(field => `"${String(field).replace(/"/g, '""')}"`);
        csvRows.push(row.join(','));
      });

      return csvRows.join('\n');
    }

    return logs;
  }
  
  ////////////////////////////////////////////////////////////////////////
  // Export
  ////////////////////////////////////////////////////////////////////////
  
  return {
    // State
    transactions,
    transactionLogs,
    isConnected,
    lastUpdate,
    maxLogEntries,

    // Constants
    TRANSACTION_STATUS,

    // Computed
    activeTransactions,
    completedTransactions,
    pendingCount,
    recentTransactions,
    allTransactionLogs,
    successfulLogs,
    failedLogs,
    logsByBlockchain,
    logStatistics,

    // Actions
    addTransaction,
    updateTransactionStatus,
    markTransactionPending,
    markTransactionConfirming,
    markTransactionSuccess,
    markTransactionFailed,
    removeTransaction,
    clearCompletedTransactions,
    clearAllTransactions,

    // Logging Actions
    addToTransactionLog,
    updateTransactionLog,
    getTransactionLogs,
    clearTransactionLogs,
    trimTransactionLogs,
    exportTransactionLogs,

    // WebSocket
    initializeWebSocketTracking,
    disconnectWebSocketTracking,

    // Getters
    getTransaction,
    getTransactionsByBlockchain,
    getTransactionsByStatus
  };
});
