////////////////////////////////////////////////////////////////////////
// Frontend Unified Transaction Client
// Integrates with the backend unified transaction handler
////////////////////////////////////////////////////////////////////////

import axios from 'axios';
import { useGlobalStore } from '../stores/global.js';
import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import ChainErrorHandler from './chainErrorHandler.js';
import { executeTransactionCallback, CALLBACK_EVENTS } from './transactionCallbackSystem.js';

////////////////////////////////////////////////////////////////////////
// Transaction Helper Functions
////////////////////////////////////////////////////////////////////////

/**
 * Execute a unified transaction across all supported blockchains
 * Automatically reads configuration from global.js - no manual selection required
 * @param {Object} params - Transaction parameters
 * @param {number} params.amount - Amount to transfer in native currency
 * @param {Object} params.transactionData - Signed transaction or transaction hash
 * @param {string} params.recipientAddress - Recipient address (optional, uses configured default)
 * @returns {Promise<Object>} Transaction result
 */
export async function executeUnifiedTransaction({
  amount,
  transactionData,
  recipientAddress = null
}) {
  const statusStore = useTransactionStatusStore();
  const globalStore = useGlobalStore();
  let txId = null;
  let callbackData = {};

  try {

    // Auto-detect ALL parameters from global store (no manual input required)
    const blockchain = globalStore.crypto_selected;
    const walletType = globalStore.wallet_selected;
    const senderAddress = globalStore.wallet_connected_address;
    const isAuthenticated = globalStore.is_authenticated;

    // Prepare callback data
    callbackData = {
      blockchain,
      walletType,
      amount,
      recipientAddress,
      senderAddress,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      sessionId: sessionStorage.getItem('session_id') || 'unknown'
    };

    // Create comprehensive transaction tracking entry
    txId = statusStore.addTransaction({
      blockchain,
      walletType,
      amount,
      recipientAddress,
      senderAddress,
      transactionType: transactionData.transactionType || 'TRANSFER',
      gasLimit: transactionData.gasLimit,
      gasPrice: transactionData.gasPrice,
      nonce: transactionData.nonce,
      ...transactionData
    });

    // Add tracking ID to callback data
    callbackData.trackingId = txId;
    callbackData.txId = txId;

    console.log(`[UNIFIED_CLIENT] Created transaction log entry: ${txId}`);

    // Execute transaction started callback
    await executeTransactionCallback(CALLBACK_EVENTS.TRANSACTION_STARTED, {
      ...callbackData,
      status: 'started'
    });

    // Validate global configuration with enhanced error handling
    if (!isAuthenticated) {
      const error = 'User not authenticated in global configuration. Please connect your wallet first.';
      await handleTransactionError(error, callbackData, txId, statusStore);
      throw new Error(error);
    }

    if (!blockchain) {
      const error = 'No blockchain selected in global configuration. Please set crypto_selected in global.js';
      await handleTransactionError(error, callbackData, txId, statusStore);
      throw new Error(error);
    }

    if (!walletType) {
      const error = 'No wallet type selected in global configuration. Please set wallet_selected in global.js';
      await handleTransactionError(error, callbackData, txId, statusStore);
      throw new Error(error);
    }

    if (!senderAddress) {
      const error = 'No wallet address found in global configuration. Please ensure wallet_connected_address is set.';
      await handleTransactionError(error, callbackData, txId, statusStore);
      throw new Error(error);
    }

    console.log(`[UNIFIED_CLIENT] Auto-detected from global.js: ${blockchain.toUpperCase()} / ${walletType}`);
    console.log(`[UNIFIED_CLIENT] Executing ${amount} ${blockchain.toUpperCase()} transaction`);
    console.log(`[UNIFIED_CLIENT] From: ${senderAddress} (${walletType})`);
    console.log(`[UNIFIED_CLIENT] To: ${recipientAddress || 'configured recipient'}`);

    // Update status to pending with detailed information
    const pendingHash = transactionData.txHash || transactionData.signature || transactionData.digest || transactionData.txId || null;
    statusStore.markTransactionPending(txId, pendingHash, blockchain);

    // Update callback data with transaction hash
    callbackData.txHash = pendingHash;

    // Log transaction submission details
    console.log(`[UNIFIED_CLIENT] Transaction submitted to ${blockchain.toUpperCase()} network`);
    console.log(`[UNIFIED_CLIENT] Hash/ID: ${pendingHash || 'Not available yet'}`);
    console.log(`[UNIFIED_CLIENT] Tracking ID: ${txId}`);

    // Execute transaction submitted callback
    await executeTransactionCallback(CALLBACK_EVENTS.TRANSACTION_SUBMITTED, {
      ...callbackData,
      status: 'submitted',
      txHash: pendingHash
    });

    // Get authentication token for the detected blockchain
    const token = getAuthToken(blockchain);
    if (!token) {
      statusStore.markTransactionFailed(txId, 'No authentication token found. Please re-authenticate.');
      throw new Error('No authentication token found. Please re-authenticate.');
    }

    // Execute transaction via backend API using auto-detected configuration
    const response = await axios.post('/api/transaction/execute', {
      blockchain,
      recipientAddress,
      amount,
      walletType,
      transactionData
    }, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (response.data.success) {
      console.log(`[UNIFIED_CLIENT] Transaction successful:`, response.data.transaction);

      // Update transaction status to success with comprehensive data
      const successData = {
        txHash: response.data.transaction.txHash || response.data.transaction.signature || response.data.transaction.digest,
        blockNumber: response.data.transaction.blockNumber,
        gasUsed: response.data.transaction.gasUsed,
        confirmations: response.data.transaction.confirmations || 1,
        finalAmount: response.data.transaction.finalAmount || amount,
        networkFee: response.data.transaction.networkFee,
        totalCost: response.data.transaction.totalCost,
        blockTime: response.data.transaction.blockTime,
        explorerUrl: response.data.transaction.explorerUrl
      };

      statusStore.markTransactionSuccess(txId, successData);

      // Update callback data with success information
      const successCallbackData = {
        ...callbackData,
        status: 'success',
        txHash: successData.txHash,
        blockNumber: successData.blockNumber,
        gasUsed: successData.gasUsed,
        confirmations: successData.confirmations,
        networkFee: successData.networkFee,
        totalCost: successData.totalCost,
        completedAt: new Date().toISOString()
      };

      // Log comprehensive success details
      console.log(`[UNIFIED_CLIENT] Transaction completed successfully:`);
      console.log(`[UNIFIED_CLIENT] - Hash: ${successData.txHash}`);
      console.log(`[UNIFIED_CLIENT] - Block: ${successData.blockNumber}`);
      console.log(`[UNIFIED_CLIENT] - Gas Used: ${successData.gasUsed}`);
      console.log(`[UNIFIED_CLIENT] - Network Fee: ${successData.networkFee}`);
      console.log(`[UNIFIED_CLIENT] - Total Cost: ${successData.totalCost}`);

      // Execute success callback
      await executeTransactionCallback(CALLBACK_EVENTS.TRANSACTION_SUCCESS, successCallbackData);

      // Return enhanced transaction data with tracking ID
      return {
        ...response.data.transaction,
        trackingId: txId
      };
    } else {
      const errorMessage = response.data.error || 'Transaction failed';
      await handleTransactionError(errorMessage, {
        ...callbackData,
        errorCode: response.data.errorCode,
        networkError: response.data.networkError,
        serverResponse: response.data
      }, txId, statusStore);

      throw new Error(errorMessage);
    }
    
  } catch (error) {
    console.error('[UNIFIED_CLIENT] Transaction error:', error);

    // Handle the error with enhanced error processing
    await handleTransactionError(error, callbackData, txId, statusStore);

    // Re-throw error for caller to handle
    if (error.response) {
      const serverError = error.response.data?.error || error.response.data?.details || 'Server error';
      throw new Error(`Transaction failed: ${serverError}`);
    } else if (error.request) {
      throw new Error('Network error: Unable to reach server');
    } else {
      throw new Error(error.message || 'Unknown transaction error');
    }
  }
}

/**
 * Execute transaction with wallet-signed data (Auto-detects blockchain from global.js)
 * Only use this if you need to override the global blockchain setting
 * @param {number} amount - Amount in native currency
 * @param {string} signedTransaction - Signed transaction hex
 * @param {string} recipientAddress - Optional recipient address
 * @param {Object} additionalData - Additional transaction metadata
 * @returns {Promise<Object>} Transaction result
 */
export async function executeWithSignedTransaction(amount, signedTransaction, recipientAddress = null, additionalData = {}) {
  console.log(`[UNIFIED_CLIENT] Executing signed transaction:`);
  console.log(`[UNIFIED_CLIENT] - Amount: ${amount}`);
  console.log(`[UNIFIED_CLIENT] - Recipient: ${recipientAddress || 'Default'}`);
  console.log(`[UNIFIED_CLIENT] - Additional Data:`, additionalData);

  try {
    return await executeUnifiedTransaction({
      amount,
      recipientAddress,
      transactionData: {
        signedTransaction,
        transactionType: 'SIGNED_TRANSACTION',
        ...additionalData
      }
    });
  } catch (error) {
    // Error handling is now managed by executeUnifiedTransaction
    throw error;
  }
}

/**
 * Execute transaction with transaction hash/ID (Auto-detects blockchain from global.js)
 * @param {number} amount - Amount in native currency
 * @param {string} txHash - Transaction hash/ID from wallet
 * @param {string} recipientAddress - Optional recipient address
 * @param {Object} additionalData - Additional transaction metadata
 * @returns {Promise<Object>} Transaction result
 */
export async function executeWithTransactionHash(amount, txHash, recipientAddress = null, additionalData = {}) {
  const globalStore = useGlobalStore();
  const blockchain = globalStore.crypto_selected;

  // Map the transaction hash to the correct field name for each blockchain
  const transactionData = {};

  switch (blockchain.toLowerCase()) {
    case 'ethereum':
      transactionData.txHash = txHash;
      break;
    case 'solana':
      transactionData.signature = txHash;
      break;
    case 'bitcoin':
      transactionData.txId = txHash;
      break;
    case 'aptos':
      transactionData.txHash = txHash;
      break;
    case 'cardano':
      transactionData.txId = txHash;
      break;
    case 'sui':
      transactionData.digest = txHash;
      break;
    default:
      transactionData.txHash = txHash; // Default fallback
  }

  console.log(`[UNIFIED_CLIENT] Executing with transaction hash:`);
  console.log(`[UNIFIED_CLIENT] - Blockchain: ${blockchain}`);
  console.log(`[UNIFIED_CLIENT] - Amount: ${amount}`);
  console.log(`[UNIFIED_CLIENT] - Hash/ID: ${txHash}`);
  console.log(`[UNIFIED_CLIENT] - Additional Data:`, additionalData);

  try {
    return await executeUnifiedTransaction({
      amount,
      recipientAddress,
      transactionData: {
        ...transactionData,
        transactionType: 'HASH_EXECUTION',
        originalHash: txHash,
        ...additionalData
      }
    });
  } catch (error) {
    // Error handling is now managed by executeUnifiedTransaction
    throw error;
  }
}

// Legacy functions for backward compatibility (all now auto-detect from global.js)
export async function executeEthereumTransaction(amount, signedTransaction, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithSignedTransaction() instead - blockchain auto-detected from global.js');
  return executeWithSignedTransaction(amount, signedTransaction, recipientAddress);
}

export async function executeSolanaTransaction(amount, signedTransaction, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithSignedTransaction() instead - blockchain auto-detected from global.js');
  return executeWithSignedTransaction(amount, signedTransaction, recipientAddress);
}

export async function executeBitcoinTransaction(amount, txId, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithTransactionHash() instead - blockchain auto-detected from global.js');
  return executeWithTransactionHash(amount, txId, recipientAddress);
}

export async function executeAptosTransaction(amount, txHash, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithTransactionHash() instead - blockchain auto-detected from global.js');
  return executeWithTransactionHash(amount, txHash, recipientAddress);
}

export async function executeCardanoTransaction(amount, txId, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithTransactionHash() instead - blockchain auto-detected from global.js');
  return executeWithTransactionHash(amount, txId, recipientAddress);
}

export async function executeSuiTransaction(amount, digest, recipientAddress = null) {
  console.warn('[DEPRECATED] Use executeWithTransactionHash() instead - blockchain auto-detected from global.js');
  return executeWithTransactionHash(amount, digest, recipientAddress);
}

////////////////////////////////////////////////////////////////////////
// Enhanced Error Handling
////////////////////////////////////////////////////////////////////////

/**
 * Handle transaction errors with chain-specific analysis and callbacks
 * @param {Error|string} error - The error object or message
 * @param {Object} callbackData - Transaction callback data
 * @param {string} txId - Transaction tracking ID
 * @param {Object} statusStore - Transaction status store
 */
async function handleTransactionError(error, callbackData, txId, statusStore) {
  console.log('[UNIFIED_CLIENT] Processing transaction error:', error);

  const errorMessage = typeof error === 'string' ? error : error?.message || 'Unknown transaction error';
  let errorDetails = {
    timestamp: new Date().toISOString(),
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    originalError: errorMessage,
    txId
  };

  // Determine error type and add details
  if (typeof error === 'object' && error.response) {
    // Server responded with error status
    errorDetails = {
      ...errorDetails,
      errorType: 'SERVER_ERROR',
      httpStatus: error.response.status,
      serverResponse: error.response.data,
      errorCode: error.response.data?.code || error.response.data?.errorCode
    };
  } else if (typeof error === 'object' && error.request) {
    // Request was made but no response received
    errorDetails = {
      ...errorDetails,
      errorType: 'NETWORK_ERROR',
      requestDetails: {
        url: error.config?.url,
        method: error.config?.method,
        timeout: error.config?.timeout
      }
    };
  } else {
    // Client-side error or string error
    errorDetails = {
      ...errorDetails,
      errorType: 'CLIENT_ERROR',
      errorStack: error?.stack
    };
  }

  // Analyze error with chain-specific handler
  const analyzedError = ChainErrorHandler.analyzeError(
    callbackData.blockchain,
    errorMessage,
    {
      txHash: callbackData.txHash,
      amount: callbackData.amount,
      walletType: callbackData.walletType,
      errorDetails
    }
  );

  // Update transaction status to failed if we have a tracking ID
  if (txId && statusStore) {
    statusStore.markTransactionFailed(txId, analyzedError.userMessage, {
      ...errorDetails,
      errorCode: analyzedError.errorCode,
      category: analyzedError.category,
      severity: analyzedError.severity,
      retryable: analyzedError.retryable
    });
  }

  // Prepare callback data for failure
  const failureCallbackData = {
    ...callbackData,
    status: 'failed',
    error: analyzedError.userMessage,
    errorCode: analyzedError.errorCode,
    errorCategory: analyzedError.category,
    errorSeverity: analyzedError.severity,
    retryable: analyzedError.retryable,
    actionableAdvice: analyzedError.actionableAdvice,
    failedAt: new Date().toISOString(),
    errorDetails: analyzedError
  };

  // Execute failure callback
  try {
    await executeTransactionCallback(CALLBACK_EVENTS.TRANSACTION_FAILED, failureCallbackData);
  } catch (callbackError) {
    console.error('[UNIFIED_CLIENT] Error executing failure callback:', callbackError);
  }

  console.error(`[UNIFIED_CLIENT] Transaction failed with analyzed error:`);
  console.error(`[UNIFIED_CLIENT] - User Message: ${analyzedError.userMessage}`);
  console.error(`[UNIFIED_CLIENT] - Error Code: ${analyzedError.errorCode}`);
  console.error(`[UNIFIED_CLIENT] - Category: ${analyzedError.category}`);
  console.error(`[UNIFIED_CLIENT] - Severity: ${analyzedError.severity}`);
  console.error(`[UNIFIED_CLIENT] - Retryable: ${analyzedError.retryable}`);
  console.error(`[UNIFIED_CLIENT] - Details:`, errorDetails);
}

////////////////////////////////////////////////////////////////////////
// Utility Functions
////////////////////////////////////////////////////////////////////////

/**
 * Get authentication token for the current blockchain
 * @param {string} blockchain - Target blockchain
 * @returns {string|null} Authentication token
 */
function getAuthToken(blockchain) {
  const tokenMap = {
    ethereum: 'eth_token',
    solana: 'sol_token',
    bitcoin: 'btc_token',
    aptos: 'apt_token',
    cardano: 'ada_token',
    sui: 'sui_token'
  };
  
  const tokenKey = tokenMap[blockchain.toLowerCase()];
  return tokenKey ? sessionStorage.getItem(tokenKey) : null;
}

/**
 * Get supported networks from backend
 * @returns {Promise<Object>} Network configurations
 */
export async function getSupportedNetworks() {
  try {
    const response = await axios.get('/api/networks/supported');
    return response.data;
  } catch (error) {
    console.error('[UNIFIED_CLIENT] Failed to get supported networks:', error);
    return {
      ethereum: { name: 'Ethereum', currency: 'ETH' },
      solana: { name: 'Solana', currency: 'SOL' },
      bitcoin: { name: 'Bitcoin', currency: 'BTC' },
      aptos: { name: 'Aptos', currency: 'APT' },
      cardano: { name: 'Cardano', currency: 'ADA' },
      sui: { name: 'Sui', currency: 'SUI' }
    };
  }
}

/**
 * Validate transaction parameters before execution
 * @param {Object} params - Transaction parameters
 * @returns {boolean} True if valid, throws error if invalid
 */
export function validateTransactionParams(params) {
  const { blockchain, amount, transactionData } = params;

  console.log('[UNIFIED_CLIENT] Validating transaction parameters:', params);

  if (!blockchain) {
    const error = 'Blockchain is required';
    console.error(`[UNIFIED_CLIENT] Validation failed: ${error}`);
    throw new Error(error);
  }

  if (!amount || amount <= 0) {
    const error = 'Amount must be greater than 0';
    console.error(`[UNIFIED_CLIENT] Validation failed: ${error}`);
    throw new Error(error);
  }

  if (!transactionData) {
    const error = 'Transaction data is required';
    console.error(`[UNIFIED_CLIENT] Validation failed: ${error}`);
    throw new Error(error);
  }

  const supportedBlockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  if (!supportedBlockchains.includes(blockchain.toLowerCase())) {
    const error = `Unsupported blockchain: ${blockchain}`;
    console.error(`[UNIFIED_CLIENT] Validation failed: ${error}`);
    throw new Error(error);
  }

  console.log('[UNIFIED_CLIENT] Transaction parameters validated successfully');
  return true;
}

////////////////////////////////////////////////////////////////////////
// Auto-execution Helper
////////////////////////////////////////////////////////////////////////

/**
 * Get wallet provider instance based on global configuration
 * @returns {Object|null} Wallet provider instance
 */
export function getWalletProviderFromGlobal() {
  const globalStore = useGlobalStore();
  const blockchain = globalStore.crypto_selected;
  const walletType = globalStore.wallet_selected;

  if (!blockchain || !walletType) {
    console.error('[WALLET_PROVIDER] Missing blockchain or wallet type in global configuration');
    return null;
  }

  const providerMap = {
    ethereum: {
      metamask: () => window?.ethereum,
      coinbase: () => window?.coinbaseWalletExtension,
      trust: () => window?.trustwallet,
      exodus: () => window?.exodus?.ethereum,
      enkrypt: () => window?.enkrypt?.providers?.ethereum
    },
    solana: {
      phantom: () => window?.phantom?.solana,
      solflare: () => window?.solflare,
      mathwallet: () => window?.solana,
      coin98: () => window?.coin98?.sol,
      exodus: () => window?.exodus?.solana
    },
    bitcoin: {
      xverse: () => window?.XverseProviders?.BitcoinProvider,
      unisat: () => window?.unisat,
      leather: () => window?.LeatherProvider
    },
    aptos: {
      petra: () => window?.aptos,
      martian: () => window?.martian,
      pontem: () => window?.pontem
    },
    cardano: {
      lace: () => window?.cardano?.lace,
      eternl: () => window?.cardano?.eternl,
      yoroi: () => window?.cardano?.yoroi,
      typhon: () => window?.cardano?.typhoncip30 || window?.cardano?.typhon
    },
    sui: {
      suiet: () => window?.suiet,
      nightly: () => window?.nightly,
      phantom: () => window?.phantom?.sui
    }
  };

  const blockchainProviders = providerMap[blockchain.toLowerCase()];
  if (!blockchainProviders) {
    console.error(`[WALLET_PROVIDER] Unsupported blockchain: ${blockchain}`);
    return null;
  }

  const providerGetter = blockchainProviders[walletType.toLowerCase()];
  if (!providerGetter) {
    console.error(`[WALLET_PROVIDER] Unsupported wallet type ${walletType} for ${blockchain}`);
    return null;
  }

  const provider = providerGetter();
  if (!provider) {
    console.error(`[WALLET_PROVIDER] Wallet provider ${walletType} not found for ${blockchain}`);
    return null;
  }

  console.log(`[WALLET_PROVIDER] Successfully retrieved ${walletType} provider for ${blockchain}`);
  return provider;
}

/**
 * Get global configuration summary
 * @returns {Object} Current global configuration
 */
export function getGlobalConfiguration() {
  const globalStore = useGlobalStore();

  return {
    blockchain: globalStore.crypto_selected,
    walletType: globalStore.wallet_selected,
    senderAddress: globalStore.wallet_connected_address,
    isAuthenticated: globalStore.is_authenticated,
    walletBalance: globalStore.coin_crypto
  };
}

/**
 * Validate global configuration for transaction execution
 * @returns {Object} Validation result with success boolean and error message
 */
export function validateGlobalConfiguration() {
  const config = getGlobalConfiguration();

  console.log('[UNIFIED_CLIENT] Validating global configuration:', config);

  if (!config.isAuthenticated) {
    const error = 'User not authenticated in global configuration';
    console.warn(`[UNIFIED_CLIENT] Global config validation failed: ${error}`);
    return {
      success: false,
      error
    };
  }

  if (!config.blockchain) {
    const error = 'No blockchain selected in global configuration (crypto_selected is empty)';
    console.warn(`[UNIFIED_CLIENT] Global config validation failed: ${error}`);
    return {
      success: false,
      error
    };
  }

  if (!config.walletType) {
    const error = 'No wallet type selected in global configuration (wallet_selected is empty)';
    console.warn(`[UNIFIED_CLIENT] Global config validation failed: ${error}`);
    return {
      success: false,
      error
    };
  }

  if (!config.senderAddress) {
    const error = 'No wallet address found in global configuration (wallet_connected_address is empty)';
    console.warn(`[UNIFIED_CLIENT] Global config validation failed: ${error}`);
    return {
      success: false,
      error
    };
  }

  const supportedBlockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  if (!supportedBlockchains.includes(config.blockchain.toLowerCase())) {
    const error = `Unsupported blockchain in global configuration: ${config.blockchain}`;
    console.warn(`[UNIFIED_CLIENT] Global config validation failed: ${error}`);
    return {
      success: false,
      error
    };
  }

  console.log('[UNIFIED_CLIENT] Global configuration validated successfully');
  return {
    success: true,
    config
  };
}

////////////////////////////////////////////////////////////////////////
// Export all functions
////////////////////////////////////////////////////////////////////////

export default {
  // Primary functions (use these for new implementations)
  executeUnifiedTransaction,
  executeWithSignedTransaction,
  executeWithTransactionHash,

  // Global configuration utilities
  getWalletProviderFromGlobal,
  getGlobalConfiguration,
  validateGlobalConfiguration,

  // Network utilities
  getSupportedNetworks,
  validateTransactionParams,

  // Legacy functions (deprecated but maintained for compatibility)
  executeEthereumTransaction,
  executeSolanaTransaction,
  executeBitcoinTransaction,
  executeAptosTransaction,
  executeCardanoTransaction,
  executeSuiTransaction
};
