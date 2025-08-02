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
  const isConnected = ref(false);
  const lastUpdate = ref(null);
  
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
  
  ////////////////////////////////////////////////////////////////////////
  // Actions
  ////////////////////////////////////////////////////////////////////////
  
  /**
   * Add new transaction to tracking
   */
  function addTransaction(transactionData) {
    const txId = transactionData.id || generateTransactionId();
    
    const transaction = {
      id: txId,
      txHash: transactionData.txHash || null,
      blockchain: transactionData.blockchain,
      walletType: transactionData.walletType,
      amount: transactionData.amount,
      recipientAddress: transactionData.recipientAddress,
      senderAddress: transactionData.senderAddress,
      status: TRANSACTION_STATUS.PREPARING,
      timestamp: new Date().toISOString(),
      confirmations: 0,
      gasUsed: null,
      blockNumber: null,
      explorerUrl: null,
      errorMessage: null,
      statusHistory: [{
        status: TRANSACTION_STATUS.PREPARING,
        timestamp: new Date().toISOString(),
        message: 'Transaction preparation started'
      }]
    };
    
    transactions.value.set(txId, transaction);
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
    transaction.status = status;
    transaction.lastUpdate = new Date().toISOString();
    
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
      timestamp: new Date().toISOString(),
      message: getStatusMessage(status, data),
      data: data
    });
    
    console.log(`[TX_TRACKER] Updated ${txId}: ${previousStatus} → ${status}`);
    
    // Trigger notifications for important status changes
    if (status === TRANSACTION_STATUS.SUCCESS) {
      notifyTransactionSuccess(transaction);
    } else if (status === TRANSACTION_STATUS.FAILED) {
      notifyTransactionFailed(transaction);
    }
    
    lastUpdate.value = new Date().toISOString();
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
  // Export
  ////////////////////////////////////////////////////////////////////////
  
  return {
    // State
    transactions,
    isConnected,
    lastUpdate,
    
    // Constants
    TRANSACTION_STATUS,
    
    // Computed
    activeTransactions,
    completedTransactions,
    pendingCount,
    recentTransactions,
    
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
    
    // WebSocket
    initializeWebSocketTracking,
    disconnectWebSocketTracking,
    
    // Getters
    getTransaction,
    getTransactionsByBlockchain,
    getTransactionsByStatus
  };
});
