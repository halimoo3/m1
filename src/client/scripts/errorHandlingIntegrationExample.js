////////////////////////////////////////////////////////////////////////
// Chain-Specific Error Handling and Callback System Integration Example
// Demonstrates complete usage of the error handling and callback system
////////////////////////////////////////////////////////////////////////

import { ref, onMounted, onUnmounted } from 'vue';
import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import { useGlobalStore } from '../stores/global.js';
import { executeUnifiedTransaction } from './unifiedTransactionClient.js';
import { getCallbackSystem, registerTransactionCallback, CALLBACK_EVENTS } from './transactionCallbackSystem.js';
import ChainErrorHandler, { ERROR_CATEGORIES, ERROR_SEVERITY } from './chainErrorHandler.js';

////////////////////////////////////////////////////////////////////////
// Integration Examples
////////////////////////////////////////////////////////////////////////

/**
 * Example 1: Basic Error Handling Integration
 * Shows how to integrate error handling in a Vue component
 */
export function useBasicErrorHandling() {
  const statusStore = useTransactionStatusStore();
  const globalStore = useGlobalStore();
  const callbackSystem = getCallbackSystem();
  
  const isLoading = ref(false);
  const lastError = ref(null);
  const retryCount = ref(0);
  
  // Register custom error callback
  const callbackId = registerTransactionCallback('global', (event, data) => {
    if (event === CALLBACK_EVENTS.TRANSACTION_FAILED) {
      lastError.value = {
        message: data.error,
        blockchain: data.blockchain,
        timestamp: data.timestamp,
        retryable: data.retryable
      };
      
      console.log('[EXAMPLE] Transaction failed:', data);
      
      // Could trigger UI notifications here
      showUserFriendlyError(data);
    }
  }, {
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    description: 'Basic error handling example'
  });
  
  function showUserFriendlyError(data) {
    const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error);
    
    // This would integrate with your notification system
    console.log('User-friendly error:', errorInfo.userMessage);
    console.log('Actionable advice:', errorInfo.actionableAdvice);
  }
  
  async function executeTransaction(transactionData) {
    isLoading.value = true;
    lastError.value = null;
    
    try {
      const result = await executeUnifiedTransaction(transactionData);
      console.log('[EXAMPLE] Transaction successful:', result);
      return result;
    } catch (error) {
      // Error is automatically handled by the callback system
      console.error('[EXAMPLE] Transaction execution failed:', error);
      throw error;
    } finally {
      isLoading.value = false;
    }
  }
  
  // Cleanup
  onUnmounted(() => {
    callbackSystem.unregisterCallback(callbackId);
  });
  
  return {
    isLoading,
    lastError,
    retryCount,
    executeTransaction
  };
}

/**
 * Example 2: Advanced Error Handling with Retry Logic
 * Shows sophisticated error handling with automatic retries
 */
export function useAdvancedErrorHandling() {
  const statusStore = useTransactionStatusStore();
  const globalStore = useGlobalStore();
  
  const errorHistory = ref([]);
  const retryAttempts = ref(new Map());
  const maxRetries = ref(3);
  const retryDelay = ref(2000);
  
  // Register advanced error callback
  const callbackId = registerTransactionCallback('global', async (event, data) => {
    if (event === CALLBACK_EVENTS.TRANSACTION_FAILED) {
      await handleTransactionFailure(data);
    } else if (event === CALLBACK_EVENTS.TRANSACTION_SUCCESS) {
      handleTransactionSuccess(data);
    }
  }, {
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED, CALLBACK_EVENTS.TRANSACTION_SUCCESS],
    description: 'Advanced error handling with retry logic'
  });
  
  async function handleTransactionFailure(data) {
    console.log('[ADVANCED_EXAMPLE] Handling transaction failure:', data);
    
    // Analyze the error
    const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error, {
      txHash: data.txHash,
      amount: data.amount,
      walletType: data.walletType
    });
    
    // Add to error history
    errorHistory.value.unshift({
      ...errorInfo,
      originalData: data,
      timestamp: new Date().toISOString()
    });
    
    // Check if we should retry
    if (errorInfo.retryable && shouldRetry(data.trackingId)) {
      await attemptRetry(data, errorInfo);
    } else {
      // Show final error to user
      showFinalError(errorInfo, data);
    }
  }
  
  function handleTransactionSuccess(data) {
    console.log('[ADVANCED_EXAMPLE] Transaction successful:', data);
    
    // Clear retry attempts for this transaction
    if (data.trackingId) {
      retryAttempts.value.delete(data.trackingId);
    }
    
    // Could trigger success notifications here
  }
  
  function shouldRetry(trackingId) {
    const attempts = retryAttempts.value.get(trackingId) || 0;
    return attempts < maxRetries.value;
  }
  
  async function attemptRetry(originalData, errorInfo) {
    const trackingId = originalData.trackingId || 'unknown';
    const attempts = retryAttempts.value.get(trackingId) || 0;
    
    retryAttempts.value.set(trackingId, attempts + 1);
    
    console.log(`[ADVANCED_EXAMPLE] Retrying transaction ${trackingId} (attempt ${attempts + 1})`);
    
    // Wait before retrying
    await new Promise(resolve => setTimeout(resolve, retryDelay.value));
    
    try {
      // Retry the transaction
      const result = await executeUnifiedTransaction({
        amount: originalData.amount,
        transactionData: originalData.transactionData || {},
        recipientAddress: originalData.recipientAddress
      });
      
      console.log(`[ADVANCED_EXAMPLE] Retry successful for ${trackingId}:`, result);
      
    } catch (retryError) {
      console.error(`[ADVANCED_EXAMPLE] Retry failed for ${trackingId}:`, retryError);
      // The callback system will handle this failure and potentially trigger another retry
    }
  }
  
  function showFinalError(errorInfo, originalData) {
    console.error('[ADVANCED_EXAMPLE] Final error after all retries:', errorInfo);
    
    // This would integrate with your error UI components
    // For example, showing a modal with detailed error information
  }
  
  // Cleanup
  onUnmounted(() => {
    callbackSystem.unregisterCallback(callbackId);
  });
  
  return {
    errorHistory,
    retryAttempts,
    maxRetries,
    retryDelay
  };
}

/**
 * Example 3: Blockchain-Specific Error Handling
 * Shows how to handle errors differently for each blockchain
 */
export function useBlockchainSpecificErrorHandling() {
  const errorsByBlockchain = ref({});
  const callbackIds = [];
  
  // Register blockchain-specific callbacks
  const blockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  
  blockchains.forEach(blockchain => {
    const callbackId = registerTransactionCallback(blockchain, (event, data) => {
      if (event === CALLBACK_EVENTS.TRANSACTION_FAILED) {
        handleBlockchainSpecificError(blockchain, data);
      }
    }, {
      events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
      description: `${blockchain} specific error handling`
    });
    
    callbackIds.push(callbackId);
  });
  
  function handleBlockchainSpecificError(blockchain, data) {
    console.log(`[BLOCKCHAIN_EXAMPLE] ${blockchain.toUpperCase()} error:`, data);
    
    // Initialize blockchain error array if needed
    if (!errorsByBlockchain.value[blockchain]) {
      errorsByBlockchain.value[blockchain] = [];
    }
    
    const errorInfo = ChainErrorHandler.analyzeError(blockchain, data.error);
    
    // Handle blockchain-specific error patterns
    switch (blockchain) {
      case 'ethereum':
        handleEthereumError(errorInfo, data);
        break;
      case 'solana':
        handleSolanaError(errorInfo, data);
        break;
      case 'bitcoin':
        handleBitcoinError(errorInfo, data);
        break;
      case 'aptos':
        handleAptosError(errorInfo, data);
        break;
      case 'cardano':
        handleCardanoError(errorInfo, data);
        break;
      case 'sui':
        handleSuiError(errorInfo, data);
        break;
    }
    
    // Add to blockchain-specific error list
    errorsByBlockchain.value[blockchain].unshift({
      ...errorInfo,
      originalData: data,
      timestamp: new Date().toISOString()
    });
  }
  
  function handleEthereumError(errorInfo, data) {
    console.log('[ETH_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.category === ERROR_CATEGORIES.GAS_ERROR) {
      // Ethereum-specific gas error handling
      console.log('[ETH_ERROR] Gas error detected - suggesting gas price increase');
    } else if (errorInfo.category === ERROR_CATEGORIES.NETWORK_ERROR) {
      // Check Ethereum network status
      console.log('[ETH_ERROR] Network error - checking Ethereum network status');
    }
  }
  
  function handleSolanaError(errorInfo, data) {
    console.log('[SOL_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.errorCode === 'SOL_INSUFFICIENT_RENT') {
      // Solana-specific rent error handling
      console.log('[SOL_ERROR] Rent error - need 0.00203928 SOL for account creation');
    } else if (errorInfo.errorCode === 'SOL_BLOCKHASH_EXPIRED') {
      // Solana blockhash expiration
      console.log('[SOL_ERROR] Blockhash expired - transaction took too long');
    }
  }
  
  function handleBitcoinError(errorInfo, data) {
    console.log('[BTC_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.category === ERROR_CATEGORIES.GAS_ERROR) {
      // Bitcoin fee issues
      console.log('[BTC_ERROR] Fee too low - suggesting higher fee for faster confirmation');
    }
  }
  
  function handleAptosError(errorInfo, data) {
    console.log('[APT_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.errorCode === 'APT_SEQUENCE_ERROR') {
      // Aptos sequence number issues
      console.log('[APT_ERROR] Sequence number issue - waiting for pending transactions');
    }
  }
  
  function handleCardanoError(errorInfo, data) {
    console.log('[ADA_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.errorCode === 'ADA_INSUFFICIENT_FUNDS') {
      // Cardano UTXO issues
      console.log('[ADA_ERROR] UTXO not found - insufficient ADA balance');
    }
  }
  
  function handleSuiError(errorInfo, data) {
    console.log('[SUI_ERROR]', errorInfo.userMessage);
    
    if (errorInfo.category === ERROR_CATEGORIES.GAS_ERROR) {
      // Sui gas budget issues
      console.log('[SUI_ERROR] Gas budget exceeded - increasing gas budget');
    }
  }
  
  // Cleanup
  onUnmounted(() => {
    callbackIds.forEach(id => {
      callbackSystem.unregisterCallback(id);
    });
  });
  
  return {
    errorsByBlockchain
  };
}

/**
 * Example 4: Real-time Error Monitoring Dashboard
 * Shows how to create a real-time error monitoring system
 */
export function useErrorMonitoringDashboard() {
  const errorMetrics = ref({
    totalErrors: 0,
    errorsByCategory: {},
    errorsBySeverity: {},
    errorsByBlockchain: {},
    recentErrors: [],
    errorTrends: []
  });
  
  const updateInterval = ref(null);
  
  // Register monitoring callback
  const callbackId = registerTransactionCallback('global', (event, data) => {
    if (event === CALLBACK_EVENTS.TRANSACTION_FAILED) {
      updateErrorMetrics(data);
    }
  }, {
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    description: 'Error monitoring dashboard'
  });
  
  function updateErrorMetrics(data) {
    const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error);
    
    // Update total errors
    errorMetrics.value.totalErrors++;
    
    // Update category metrics
    const category = errorInfo.category;
    errorMetrics.value.errorsByCategory[category] = 
      (errorMetrics.value.errorsByCategory[category] || 0) + 1;
    
    // Update severity metrics
    const severity = errorInfo.severity;
    errorMetrics.value.errorsBySeverity[severity] = 
      (errorMetrics.value.errorsBySeverity[severity] || 0) + 1;
    
    // Update blockchain metrics
    const blockchain = data.blockchain;
    errorMetrics.value.errorsByBlockchain[blockchain] = 
      (errorMetrics.value.errorsByBlockchain[blockchain] || 0) + 1;
    
    // Add to recent errors (keep last 10)
    errorMetrics.value.recentErrors.unshift({
      ...errorInfo,
      originalData: data,
      timestamp: new Date().toISOString()
    });
    
    if (errorMetrics.value.recentErrors.length > 10) {
      errorMetrics.value.recentErrors = errorMetrics.value.recentErrors.slice(0, 10);
    }
    
    // Update trends (for charting)
    const now = new Date();
    const timeSlot = new Date(now.getTime() - (now.getTime() % (5 * 60 * 1000))); // 5-minute slots
    
    const existingTrend = errorMetrics.value.errorTrends.find(t => 
      t.timestamp === timeSlot.toISOString()
    );
    
    if (existingTrend) {
      existingTrend.count++;
    } else {
      errorMetrics.value.errorTrends.push({
        timestamp: timeSlot.toISOString(),
        count: 1
      });
      
      // Keep only last 24 hours of trends
      const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      errorMetrics.value.errorTrends = errorMetrics.value.errorTrends.filter(t => 
        new Date(t.timestamp) > cutoff
      );
    }
  }
  
  function startRealTimeUpdates() {
    updateInterval.value = setInterval(() => {
      // Could fetch additional metrics from backend here
      console.log('[MONITORING] Current error metrics:', errorMetrics.value);
    }, 30000); // Update every 30 seconds
  }
  
  function stopRealTimeUpdates() {
    if (updateInterval.value) {
      clearInterval(updateInterval.value);
      updateInterval.value = null;
    }
  }
  
  function getErrorRate() {
    const totalTransactions = errorMetrics.value.totalErrors; // Simplified
    const totalErrors = errorMetrics.value.totalErrors;
    
    return totalTransactions > 0 ? (totalErrors / totalTransactions * 100).toFixed(2) : 0;
  }
  
  function getMostCommonError() {
    const categories = errorMetrics.value.errorsByCategory;
    let maxCategory = null;
    let maxCount = 0;
    
    for (const [category, count] of Object.entries(categories)) {
      if (count > maxCount) {
        maxCount = count;
        maxCategory = category;
      }
    }
    
    return { category: maxCategory, count: maxCount };
  }
  
  // Lifecycle
  onMounted(() => {
    startRealTimeUpdates();
  });
  
  onUnmounted(() => {
    stopRealTimeUpdates();
    callbackSystem.unregisterCallback(callbackId);
  });
  
  return {
    errorMetrics,
    getErrorRate,
    getMostCommonError,
    startRealTimeUpdates,
    stopRealTimeUpdates
  };
}

////////////////////////////////////////////////////////////////////////
// Testing Functions
////////////////////////////////////////////////////////////////////////

/**
 * Test the error handling system with various error scenarios
 */
export function testErrorHandlingSystem() {
  console.log('[TEST] Starting error handling system tests...');
  
  const testScenarios = [
    {
      blockchain: 'ethereum',
      error: 'insufficient funds for gas',
      description: 'Ethereum insufficient funds'
    },
    {
      blockchain: 'solana',
      error: 'user rejected the request',
      description: 'Solana user rejection'
    },
    {
      blockchain: 'bitcoin',
      error: 'fee rate too low',
      description: 'Bitcoin low fee'
    },
    {
      blockchain: 'aptos',
      error: 'sequence number too old',
      description: 'Aptos sequence error'
    },
    {
      blockchain: 'cardano',
      error: 'UTxO not found',
      description: 'Cardano UTXO error'
    },
    {
      blockchain: 'sui',
      error: 'gas budget exceeded',
      description: 'Sui gas error'
    }
  ];
  
  testScenarios.forEach((scenario, index) => {
    setTimeout(() => {
      console.log(`[TEST] Testing scenario ${index + 1}: ${scenario.description}`);
      
      const errorInfo = ChainErrorHandler.analyzeError(scenario.blockchain, scenario.error);
      
      console.log(`[TEST] Result:`, {
        userMessage: errorInfo.userMessage,
        actionableAdvice: errorInfo.actionableAdvice,
        category: errorInfo.category,
        severity: errorInfo.severity,
        retryable: errorInfo.retryable
      });
      
      // Simulate callback execution
      const callbackSystem = getCallbackSystem();
      callbackSystem.executeCallbacks(CALLBACK_EVENTS.TRANSACTION_FAILED, {
        blockchain: scenario.blockchain,
        error: scenario.error,
        timestamp: new Date().toISOString(),
        trackingId: `test_${index + 1}`
      });
      
    }, index * 1000); // Stagger tests by 1 second
  });
}

////////////////////////////////////////////////////////////////////////
// Export all examples
////////////////////////////////////////////////////////////////////////

export default {
  useBasicErrorHandling,
  useAdvancedErrorHandling,
  useBlockchainSpecificErrorHandling,
  useErrorMonitoringDashboard,
  testErrorHandlingSystem
};

// Example usage in a Vue component:
/*

<template>
  <div>
    <button @click="executeTestTransaction" :disabled="isLoading">
      Execute Transaction
    </button>
    
    <div v-if="lastError" class="error-display">
      <h3>Last Error:</h3>
      <p>{{ lastError.message }}</p>
      <p>Blockchain: {{ lastError.blockchain }}</p>
      <p>Retryable: {{ lastError.retryable ? 'Yes' : 'No' }}</p>
    </div>
    
    <div class="error-history">
      <h3>Error History:</h3>
      <ul>
        <li v-for="error in errorHistory" :key="error.timestamp">
          {{ error.userMessage }} ({{ error.blockchain }})
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { useBasicErrorHandling, useAdvancedErrorHandling } from './errorHandlingIntegrationExample.js';

const { isLoading, lastError, executeTransaction } = useBasicErrorHandling();
const { errorHistory } = useAdvancedErrorHandling();

async function executeTestTransaction() {
  try {
    await executeTransaction({
      amount: 0.001,
      transactionData: { signedTransaction: '0x...' }
    });
  } catch (error) {
    console.error('Transaction failed:', error);
  }
}
</script>

*/
