////////////////////////////////////////////////////////////////////////
// Frontend Unified Transaction Client
// Integrates with the backend unified transaction handler
////////////////////////////////////////////////////////////////////////

import axios from 'axios';
import { useGlobalStore } from '../stores/global.js';
import { useTransactionStatusStore } from '../stores/transactionStatus.js';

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
  let txId = null;

  try {
    const globalStore = useGlobalStore();

    // Auto-detect ALL parameters from global store (no manual input required)
    const blockchain = globalStore.crypto_selected;
    const walletType = globalStore.wallet_selected;
    const senderAddress = globalStore.wallet_connected_address;
    const isAuthenticated = globalStore.is_authenticated;

    // Create transaction tracking entry
    txId = statusStore.addTransaction({
      blockchain,
      walletType,
      amount,
      recipientAddress,
      senderAddress,
      ...transactionData
    });

    // Validate global configuration
    if (!isAuthenticated) {
      throw new Error('User not authenticated in global configuration. Please connect your wallet first.');
    }

    if (!blockchain) {
      throw new Error('No blockchain selected in global configuration. Please set crypto_selected in global.js');
    }

    if (!walletType) {
      throw new Error('No wallet type selected in global configuration. Please set wallet_selected in global.js');
    }

    if (!senderAddress) {
      throw new Error('No wallet address found in global configuration. Please ensure wallet_connected_address is set.');
    }

    console.log(`[UNIFIED_CLIENT] Auto-detected from global.js: ${blockchain.toUpperCase()} / ${walletType}`);
    console.log(`[UNIFIED_CLIENT] Executing ${amount} ${blockchain.toUpperCase()} transaction`);
    console.log(`[UNIFIED_CLIENT] From: ${senderAddress} (${walletType})`);
    console.log(`[UNIFIED_CLIENT] To: ${recipientAddress || 'configured recipient'}`);

    // Update status to pending
    statusStore.markTransactionPending(txId, transactionData.txHash || transactionData.signature || 'pending', blockchain);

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

      // Update transaction status to success
      statusStore.markTransactionSuccess(txId, {
        txHash: response.data.transaction.txHash,
        blockNumber: response.data.transaction.blockNumber,
        gasUsed: response.data.transaction.gasUsed,
        confirmations: response.data.transaction.confirmations || 1
      });

      // Return enhanced transaction data with tracking ID
      return {
        ...response.data.transaction,
        trackingId: txId
      };
    } else {
      statusStore.markTransactionFailed(txId, response.data.error || 'Transaction failed');
      throw new Error(response.data.error || 'Transaction failed');
    }
    
  } catch (error) {
    console.error('[UNIFIED_CLIENT] Transaction error:', error);

    // Update transaction status to failed if we have a tracking ID
    if (txId) {
      let errorMessage = 'Unknown transaction error';

      if (error.response) {
        // Server responded with error status
        errorMessage = error.response.data?.error || error.response.data?.details || 'Server error';
      } else if (error.request) {
        // Request was made but no response received
        errorMessage = 'Network error: Unable to reach server';
      } else {
        // Something else happened
        errorMessage = error.message || 'Unknown transaction error';
      }

      statusStore.markTransactionFailed(txId, errorMessage);
    }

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
 * @returns {Promise<Object>} Transaction result
 */
export async function executeWithSignedTransaction(amount, signedTransaction, recipientAddress = null) {
  return executeUnifiedTransaction({
    amount,
    recipientAddress,
    transactionData: { signedTransaction }
  });
}

/**
 * Execute transaction with transaction hash/ID (Auto-detects blockchain from global.js)
 * @param {number} amount - Amount in native currency
 * @param {string} txHash - Transaction hash/ID from wallet
 * @param {string} recipientAddress - Optional recipient address
 * @returns {Promise<Object>} Transaction result
 */
export async function executeWithTransactionHash(amount, txHash, recipientAddress = null) {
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

  return executeUnifiedTransaction({
    amount,
    recipientAddress,
    transactionData
  });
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
  
  if (!blockchain) {
    throw new Error('Blockchain is required');
  }
  
  if (!amount || amount <= 0) {
    throw new Error('Amount must be greater than 0');
  }
  
  if (!transactionData) {
    throw new Error('Transaction data is required');
  }
  
  const supportedBlockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  if (!supportedBlockchains.includes(blockchain.toLowerCase())) {
    throw new Error(`Unsupported blockchain: ${blockchain}`);
  }
  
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

  if (!config.isAuthenticated) {
    return {
      success: false,
      error: 'User not authenticated in global configuration'
    };
  }

  if (!config.blockchain) {
    return {
      success: false,
      error: 'No blockchain selected in global configuration (crypto_selected is empty)'
    };
  }

  if (!config.walletType) {
    return {
      success: false,
      error: 'No wallet type selected in global configuration (wallet_selected is empty)'
    };
  }

  if (!config.senderAddress) {
    return {
      success: false,
      error: 'No wallet address found in global configuration (wallet_connected_address is empty)'
    };
  }

  const supportedBlockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  if (!supportedBlockchains.includes(config.blockchain.toLowerCase())) {
    return {
      success: false,
      error: `Unsupported blockchain in global configuration: ${config.blockchain}`
    };
  }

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
