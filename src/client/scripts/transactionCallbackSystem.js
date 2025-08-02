////////////////////////////////////////////////////////////////////////
// Universal Transaction Callback System
// Handles post-transaction callbacks for all blockchains
////////////////////////////////////////////////////////////////////////

import axios from 'axios';
import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import { useGlobalStore } from '../stores/global.js';
import ChainErrorHandler from './chainErrorHandler.js';

/**
 * Transaction callback event types
 */
export const CALLBACK_EVENTS = {
  TRANSACTION_STARTED: 'transaction_started',
  TRANSACTION_SUBMITTED: 'transaction_submitted',
  TRANSACTION_CONFIRMED: 'transaction_confirmed',
  TRANSACTION_SUCCESS: 'transaction_success',
  TRANSACTION_FAILED: 'transaction_failed',
  TRANSACTION_CANCELLED: 'transaction_cancelled',
  TRANSACTION_TIMEOUT: 'transaction_timeout'
};

/**
 * Callback execution modes
 */
export const CALLBACK_MODES = {
  ASYNC: 'async',           // Non-blocking execution
  SYNC: 'sync',             // Blocking execution
  BACKGROUND: 'background'   // Background processing
};

/**
 * Universal Transaction Callback System
 */
export class TransactionCallbackSystem {
  constructor() {
    this.callbacks = new Map();
    this.globalCallbacks = [];
    this.statusStore = useTransactionStatusStore();
    this.globalStore = useGlobalStore();
    this.isEnabled = true;
    this.executionQueue = [];
    this.processing = false;
  }

  ////////////////////////////////////////////////////////////////////////
  // Callback Registration
  ////////////////////////////////////////////////////////////////////////

  /**
   * Register a callback for specific blockchain or global
   * @param {string} blockchain - Blockchain name or 'global' for all
   * @param {Function} callback - Callback function
   * @param {Object} options - Callback options
   */
  registerCallback(blockchain, callback, options = {}) {
    const config = {
      id: options.id || `callback_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      callback,
      mode: options.mode || CALLBACK_MODES.ASYNC,
      events: options.events || Object.values(CALLBACK_EVENTS),
      priority: options.priority || 5,
      retryOnFailure: options.retryOnFailure !== false,
      maxRetries: options.maxRetries || 3,
      timeout: options.timeout || 5000,
      enabled: options.enabled !== false,
      description: options.description || 'Transaction callback'
    };

    if (blockchain === 'global') {
      this.globalCallbacks.push(config);
      console.log(`[CALLBACK_SYS] Registered global callback: ${config.id}`);
    } else {
      if (!this.callbacks.has(blockchain)) {
        this.callbacks.set(blockchain, []);
      }
      this.callbacks.get(blockchain).push(config);
      console.log(`[CALLBACK_SYS] Registered ${blockchain} callback: ${config.id}`);
    }

    return config.id;
  }

  /**
   * Unregister a callback
   */
  unregisterCallback(callbackId, blockchain = null) {
    if (blockchain && blockchain !== 'global') {
      const chainCallbacks = this.callbacks.get(blockchain);
      if (chainCallbacks) {
        const index = chainCallbacks.findIndex(cb => cb.id === callbackId);
        if (index !== -1) {
          chainCallbacks.splice(index, 1);
          console.log(`[CALLBACK_SYS] Unregistered ${blockchain} callback: ${callbackId}`);
          return true;
        }
      }
    } else {
      // Search global callbacks
      const globalIndex = this.globalCallbacks.findIndex(cb => cb.id === callbackId);
      if (globalIndex !== -1) {
        this.globalCallbacks.splice(globalIndex, 1);
        console.log(`[CALLBACK_SYS] Unregistered global callback: ${callbackId}`);
        return true;
      }

      // Search all blockchain callbacks
      for (const [chain, chainCallbacks] of this.callbacks.entries()) {
        const index = chainCallbacks.findIndex(cb => cb.id === callbackId);
        if (index !== -1) {
          chainCallbacks.splice(index, 1);
          console.log(`[CALLBACK_SYS] Unregistered ${chain} callback: ${callbackId}`);
          return true;
        }
      }
    }

    return false;
  }

  ////////////////////////////////////////////////////////////////////////
  // Callback Execution
  ////////////////////////////////////////////////////////////////////////

  /**
   * Execute callbacks for a transaction event
   * @param {string} event - Event type
   * @param {Object} callbackData - Data to pass to callbacks
   */
  async executeCallbacks(event, callbackData) {
    if (!this.isEnabled) {
      console.log('[CALLBACK_SYS] Callback system is disabled');
      return;
    }

    console.log(`[CALLBACK_SYS] Executing callbacks for event: ${event}`);
    console.log(`[CALLBACK_SYS] Callback data:`, callbackData);

    const { blockchain } = callbackData;
    const allCallbacks = [];

    // Collect global callbacks
    const globalCallbacks = this.globalCallbacks.filter(cb => 
      cb.enabled && cb.events.includes(event)
    );
    allCallbacks.push(...globalCallbacks);

    // Collect blockchain-specific callbacks
    if (blockchain && this.callbacks.has(blockchain)) {
      const chainCallbacks = this.callbacks.get(blockchain).filter(cb => 
        cb.enabled && cb.events.includes(event)
      );
      allCallbacks.push(...chainCallbacks);
    }

    // Sort by priority (lower number = higher priority)
    allCallbacks.sort((a, b) => a.priority - b.priority);

    console.log(`[CALLBACK_SYS] Found ${allCallbacks.length} callbacks to execute`);

    // Execute callbacks based on mode
    const asyncCallbacks = allCallbacks.filter(cb => cb.mode === CALLBACK_MODES.ASYNC);
    const syncCallbacks = allCallbacks.filter(cb => cb.mode === CALLBACK_MODES.SYNC);
    const backgroundCallbacks = allCallbacks.filter(cb => cb.mode === CALLBACK_MODES.BACKGROUND);

    // Execute sync callbacks first (blocking)
    for (const callbackConfig of syncCallbacks) {
      await this.executeSingleCallback(callbackConfig, event, callbackData);
    }

    // Execute async callbacks (non-blocking)
    asyncCallbacks.forEach(callbackConfig => {
      this.executeSingleCallback(callbackConfig, event, callbackData);
    });

    // Queue background callbacks
    backgroundCallbacks.forEach(callbackConfig => {
      this.queueBackgroundCallback(callbackConfig, event, callbackData);
    });
  }

  /**
   * Execute a single callback with error handling and retries
   */
  async executeSingleCallback(callbackConfig, event, callbackData, retryCount = 0) {
    const startTime = Date.now();
    
    try {
      console.log(`[CALLBACK_SYS] Executing callback: ${callbackConfig.id}`);

      // Create timeout promise
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Callback timeout')), callbackConfig.timeout);
      });

      // Execute callback with timeout
      const callbackPromise = Promise.resolve(
        callbackConfig.callback(event, callbackData, {
          blockchain: callbackData.blockchain,
          retryCount,
          callbackId: callbackConfig.id
        })
      );

      await Promise.race([callbackPromise, timeoutPromise]);

      const duration = Date.now() - startTime;
      console.log(`[CALLBACK_SYS] Callback ${callbackConfig.id} completed in ${duration}ms`);

    } catch (error) {
      const duration = Date.now() - startTime;
      console.error(`[CALLBACK_SYS] Callback ${callbackConfig.id} failed after ${duration}ms:`, error);

      // Retry logic
      if (callbackConfig.retryOnFailure && retryCount < callbackConfig.maxRetries) {
        const delay = Math.pow(2, retryCount) * 1000; // Exponential backoff
        console.log(`[CALLBACK_SYS] Retrying callback ${callbackConfig.id} in ${delay}ms (attempt ${retryCount + 1})`);
        
        setTimeout(() => {
          this.executeSingleCallback(callbackConfig, event, callbackData, retryCount + 1);
        }, delay);
      } else {
        console.error(`[CALLBACK_SYS] Callback ${callbackConfig.id} failed permanently after ${retryCount + 1} attempts`);
        
        // Log callback failure
        this.logCallbackFailure(callbackConfig, event, callbackData, error);
      }
    }
  }

  /**
   * Queue background callback for later execution
   */
  queueBackgroundCallback(callbackConfig, event, callbackData) {
    this.executionQueue.push({
      callbackConfig,
      event,
      callbackData,
      queuedAt: Date.now()
    });

    if (!this.processing) {
      this.processBackgroundQueue();
    }
  }

  /**
   * Process background callback queue
   */
  async processBackgroundQueue() {
    if (this.processing || this.executionQueue.length === 0) {
      return;
    }

    this.processing = true;
    console.log(`[CALLBACK_SYS] Processing ${this.executionQueue.length} background callbacks`);

    while (this.executionQueue.length > 0) {
      const { callbackConfig, event, callbackData } = this.executionQueue.shift();
      
      try {
        await this.executeSingleCallback(callbackConfig, event, callbackData);
        await this.delay(100); // Small delay between background executions
      } catch (error) {
        console.error('[CALLBACK_SYS] Background callback execution failed:', error);
      }
    }

    this.processing = false;
    console.log('[CALLBACK_SYS] Background queue processing completed');
  }

  ////////////////////////////////////////////////////////////////////////
  // Built-in Callbacks
  ////////////////////////////////////////////////////////////////////////

  /**
   * Register default system callbacks
   */
  registerDefaultCallbacks() {
    console.log('[CALLBACK_SYS] Registering default system callbacks...');

    // UI State Update Callback
    this.registerCallback('global', this.updateUIStateCallback.bind(this), {
      id: 'ui_state_updater',
      mode: CALLBACK_MODES.ASYNC,
      priority: 1,
      description: 'Updates UI state after transactions'
    });

    // Backend Logging Callback
    this.registerCallback('global', this.backendLoggingCallback.bind(this), {
      id: 'backend_logger',
      mode: CALLBACK_MODES.BACKGROUND,
      priority: 3,
      description: 'Logs transaction results to backend'
    });

    // Error Analysis Callback
    this.registerCallback('global', this.errorAnalysisCallback.bind(this), {
      id: 'error_analyzer',
      mode: CALLBACK_MODES.ASYNC,
      priority: 2,
      events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
      description: 'Analyzes transaction errors'
    });

    // Success Metrics Callback
    this.registerCallback('global', this.successMetricsCallback.bind(this), {
      id: 'success_metrics',
      mode: CALLBACK_MODES.BACKGROUND,
      priority: 4,
      events: [CALLBACK_EVENTS.TRANSACTION_SUCCESS],
      description: 'Tracks success metrics'
    });

    console.log('[CALLBACK_SYS] Default callbacks registered');
  }

  /**
   * UI State Update Callback
   */
  async updateUIStateCallback(event, data) {
    console.log('[CALLBACK] Updating UI state for event:', event);

    try {
      // Update global store state
      this.globalStore.last_transaction_status = data.status;
      this.globalStore.last_transaction_hash = data.txHash;
      this.globalStore.last_transaction_time = new Date().toISOString();

      // Update transaction status store
      if (data.trackingId) {
        switch (event) {
          case CALLBACK_EVENTS.TRANSACTION_SUCCESS:
            this.statusStore.markTransactionSuccess(data.trackingId, {
              txHash: data.txHash,
              confirmations: data.confirmations,
              gasUsed: data.gasUsed,
              blockNumber: data.blockNumber
            });
            break;
          
          case CALLBACK_EVENTS.TRANSACTION_FAILED:
            this.statusStore.markTransactionFailed(data.trackingId, data.error, {
              errorCode: data.errorCode,
              errorCategory: data.errorCategory
            });
            break;
        }
      }

      // Trigger UI refresh if needed
      if (window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('transactionStatusUpdate', {
          detail: { event, data }
        }));
      }

      console.log('[CALLBACK] UI state updated successfully');
    } catch (error) {
      console.error('[CALLBACK] UI state update failed:', error);
      throw error;
    }
  }

  /**
   * Backend Logging Callback
   */
  async backendLoggingCallback(event, data) {
    console.log('[CALLBACK] Logging to backend for event:', event);

    try {
      const logData = {
        event,
        blockchain: data.blockchain,
        walletType: data.walletType,
        txHash: data.txHash,
        status: data.status,
        error: data.error,
        timestamp: new Date().toISOString(),
        amount: data.amount,
        gasUsed: data.gasUsed,
        blockNumber: data.blockNumber,
        userAddress: this.globalStore.wallet_connected_address
      };

      const response = await axios.post('/api/transaction/callback', logData, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.getAuthToken()}`
        },
        timeout: 5000
      });

      console.log('[CALLBACK] Backend logging successful:', response.data);
    } catch (error) {
      console.error('[CALLBACK] Backend logging failed:', error);
      // Don't re-throw to avoid blocking other callbacks
    }
  }

  /**
   * Error Analysis Callback
   */
  async errorAnalysisCallback(event, data) {
    console.log('[CALLBACK] Analyzing transaction error');

    try {
      const errorInfo = ChainErrorHandler.analyzeError(
        data.blockchain,
        data.error,
        {
          txHash: data.txHash,
          amount: data.amount,
          walletType: data.walletType
        }
      );

      // Store analyzed error info
      this.statusStore.addToTransactionLog({
        id: data.trackingId || `error_${Date.now()}`,
        blockchain: data.blockchain,
        walletType: data.walletType,
        amount: data.amount,
        status: 'failed',
        errorMessage: errorInfo.userMessage,
        errorCode: errorInfo.errorCode,
        errorCategory: errorInfo.category,
        actionType: 'ERROR_ANALYZED',
        timestamp: new Date().toISOString(),
        customData: {
          originalError: data.error,
          severity: errorInfo.severity,
          retryable: errorInfo.retryable,
          actionableAdvice: errorInfo.actionableAdvice
        }
      });

      console.log('[CALLBACK] Error analysis completed:', errorInfo.errorCode);
    } catch (error) {
      console.error('[CALLBACK] Error analysis failed:', error);
    }
  }

  /**
   * Success Metrics Callback
   */
  async successMetricsCallback(event, data) {
    console.log('[CALLBACK] Recording success metrics');

    try {
      const metrics = {
        blockchain: data.blockchain,
        walletType: data.walletType,
        txHash: data.txHash,
        confirmationTime: data.confirmationTime,
        gasUsed: data.gasUsed,
        blockNumber: data.blockNumber,
        timestamp: new Date().toISOString()
      };

      // Could send to analytics service
      console.log('[CALLBACK] Success metrics recorded:', metrics);
    } catch (error) {
      console.error('[CALLBACK] Success metrics recording failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Utility Methods
  ////////////////////////////////////////////////////////////////////////

  /**
   * Get authentication token
   */
  getAuthToken() {
    const blockchain = this.globalStore.crypto_selected?.toLowerCase();
    const tokenMap = {
      ethereum: 'eth_token',
      solana: 'sol_token',
      bitcoin: 'btc_token',
      aptos: 'apt_token',
      cardano: 'ada_token',
      sui: 'sui_token'
    };
    
    const tokenKey = tokenMap[blockchain];
    return tokenKey ? sessionStorage.getItem(tokenKey) : null;
  }

  /**
   * Log callback failure
   */
  logCallbackFailure(callbackConfig, event, callbackData, error) {
    const failureLog = {
      callbackId: callbackConfig.id,
      event,
      blockchain: callbackData.blockchain,
      error: error.message,
      timestamp: new Date().toISOString(),
      callbackDescription: callbackConfig.description
    };

    console.error('[CALLBACK_SYS] Logging callback failure:', failureLog);
    
    // Could send to error tracking service
  }

  /**
   * Delay utility
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Enable/disable callback system
   */
  setEnabled(enabled) {
    this.isEnabled = enabled;
    console.log(`[CALLBACK_SYS] Callback system ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get callback statistics
   */
  getStatistics() {
    const globalCount = this.globalCallbacks.length;
    const chainCount = Array.from(this.callbacks.values()).reduce((sum, callbacks) => sum + callbacks.length, 0);
    
    return {
      globalCallbacks: globalCount,
      chainSpecificCallbacks: chainCount,
      totalCallbacks: globalCount + chainCount,
      queuedBackgroundCallbacks: this.executionQueue.length,
      processingBackground: this.processing,
      enabled: this.isEnabled
    };
  }
}

////////////////////////////////////////////////////////////////////////
// Singleton Instance
////////////////////////////////////////////////////////////////////////

let callbackSystemInstance = null;

/**
 * Get singleton callback system instance
 */
export function getCallbackSystem() {
  if (!callbackSystemInstance) {
    callbackSystemInstance = new TransactionCallbackSystem();
    callbackSystemInstance.registerDefaultCallbacks();
  }
  return callbackSystemInstance;
}

/**
 * Execute transaction callback
 */
export async function executeTransactionCallback(event, callbackData) {
  const system = getCallbackSystem();
  return await system.executeCallbacks(event, callbackData);
}

/**
 * Register a transaction callback
 */
export function registerTransactionCallback(blockchain, callback, options = {}) {
  const system = getCallbackSystem();
  return system.registerCallback(blockchain, callback, options);
}

export default TransactionCallbackSystem;
