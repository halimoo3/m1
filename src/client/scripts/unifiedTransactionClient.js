////////////////////////////////////////////////////////////////////////
// Frontend Unified Transaction Client
// Integrates with the backend unified transaction handler
////////////////////////////////////////////////////////////////////////

import axios from 'axios';
import { useGlobalStore } from '../stores/global.js';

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
  try {
    const globalStore = useGlobalStore();

    // Auto-detect ALL parameters from global store (no manual input required)
    const blockchain = globalStore.crypto_selected;
    const walletType = globalStore.wallet_selected;
    const senderAddress = globalStore.wallet_connected_address;
    const isAuthenticated = globalStore.is_authenticated;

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

    // Get authentication token for the detected blockchain
    const token = getAuthToken(blockchain);
    if (!token) {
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
      return response.data.transaction;
    } else {
      throw new Error(response.data.error || 'Transaction failed');
    }
    
  } catch (error) {
    console.error('[UNIFIED_CLIENT] Transaction error:', error);
    
    if (error.response) {
      // Server responded with error status
      const serverError = error.response.data?.error || error.response.data?.details || 'Server error';
      throw new Error(`Transaction failed: ${serverError}`);
    } else if (error.request) {
      // Request was made but no response received
      throw new Error('Network error: Unable to reach server');
    } else {
      // Something else happened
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
 * Auto-execute transaction based on current global store state
 * This function automatically detects the blockchain and uses appropriate wallet
 * @param {number} amount - Amount to transfer
 * @param {string} recipientAddress - Optional recipient address
 * @returns {Promise<Object>} Transaction result
 */
export async function autoExecuteTransaction(amount, recipientAddress = null) {
  const globalStore = useGlobalStore();
  const blockchain = globalStore.crypto_selected;
  const walletType = globalStore.wallet_selected;
  
  console.log(`[AUTO_EXECUTE] Starting ${blockchain} transaction using ${walletType} wallet`);
  
  // This would integrate with the existing blockchain-specific transaction functions
  // from the individual chain files (ethereum.js, solana.js, etc.)
  
  switch (blockchain.toLowerCase()) {
    case 'ethereum':
      // Would call existing sendTransactionsEthereum and then pass result to unified handler
      throw new Error('Auto-execution for Ethereum not yet implemented. Use executeEthereumTransaction with signed data.');
      
    case 'solana':
      // Would call existing Solana transaction functions
      throw new Error('Auto-execution for Solana not yet implemented. Use executeSolanaTransaction with signed data.');
      
    case 'bitcoin':
      throw new Error('Auto-execution for Bitcoin not yet implemented. Use executeBitcoinTransaction with txId.');
      
    case 'aptos':
      throw new Error('Auto-execution for Aptos not yet implemented. Use executeAptosTransaction with txHash.');
      
    case 'cardano':
      throw new Error('Auto-execution for Cardano not yet implemented. Use executeCardanoTransaction with txId.');
      
    case 'sui':
      throw new Error('Auto-execution for Sui not yet implemented. Use executeSuiTransaction with digest.');
      
    default:
      throw new Error(`Unsupported blockchain for auto-execution: ${blockchain}`);
  }
}

////////////////////////////////////////////////////////////////////////
// Export all functions
////////////////////////////////////////////////////////////////////////

export default {
  executeUnifiedTransaction,
  executeEthereumTransaction,
  executeSolanaTransaction,
  executeBitcoinTransaction,
  executeAptosTransaction,
  executeCardanoTransaction,
  executeSuiTransaction,
  getSupportedNetworks,
  validateTransactionParams,
  autoExecuteTransaction
};
