////////////////////////////////////////////////////////////////////////
// Global Configuration Transaction Integrator
// Bridges existing blockchain transaction functions with unified handler
////////////////////////////////////////////////////////////////////////

import { executeUnifiedTransaction, getGlobalConfiguration, validateGlobalConfiguration, getWalletProviderFromGlobal } from './unifiedTransactionClient.js';
import { sendTransactionsEthereum } from './chains/ethereum.js';
import { sendTransactionsAptos } from './chains/aptos.js';

// Import other blockchain transaction functions as needed
// import { sendTransactionsSolana } from './chains/solana.js';
// import { sendTransactionsBitcoin } from './chains/bitcoin.js';
// import { sendTransactionsCardano } from './chains/cardano.js';
// import { sendTransactionsSui } from './chains/sui.js';

////////////////////////////////////////////////////////////////////////
// Integration Functions
////////////////////////////////////////////////////////////////////////

/**
 * Execute transaction using global configuration with automatic blockchain detection
 * This function bridges existing chain-specific functions with the unified handler
 * @param {number} amount - Amount to transfer in native currency
 * @param {string} recipientAddress - Optional recipient address
 * @returns {Promise<Object>} Transaction result
 */
export async function executeTransactionWithGlobalConfig(amount, recipientAddress = null) {
  try {
    // Validate global configuration first
    const validation = validateGlobalConfiguration();
    if (!validation.success) {
      throw new Error(`Global configuration invalid: ${validation.error}`);
    }
    
    const config = validation.config;
    console.log(`[GLOBAL_INTEGRATOR] Using global config: ${config.blockchain}/${config.walletType}`);
    console.log(`[GLOBAL_INTEGRATOR] Sender: ${config.senderAddress}`);
    
    // Execute blockchain-specific transaction and then process through unified handler
    const blockchain = config.blockchain.toLowerCase();
    let transactionResult;
    
    switch (blockchain) {
      case 'ethereum':
        transactionResult = await executeEthereumWithGlobal(amount, recipientAddress);
        break;
      case 'solana':
        transactionResult = await executeSolanaWithGlobal(amount, recipientAddress);
        break;
      case 'bitcoin':
        transactionResult = await executeBitcoinWithGlobal(amount, recipientAddress);
        break;
      case 'aptos':
        transactionResult = await executeAptosWithGlobal(amount, recipientAddress);
        break;
      case 'cardano':
        transactionResult = await executeCardanoWithGlobal(amount, recipientAddress);
        break;
      case 'sui':
        transactionResult = await executeSuiWithGlobal(amount, recipientAddress);
        break;
      default:
        throw new Error(`Unsupported blockchain in global config: ${blockchain}`);
    }
    
    return transactionResult;
    
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Transaction failed:', error);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Blockchain-specific integration functions
////////////////////////////////////////////////////////////////////////

async function executeEthereumWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Ethereum transaction from global config');
    
    // Use existing Ethereum transaction function if available
    if (typeof sendTransactionsEthereum === 'function') {
      // Get wallet provider from global config
      const provider = getWalletProviderFromGlobal();
      if (!provider) {
        throw new Error('Ethereum wallet provider not found');
      }
      
      // Execute the existing Ethereum transaction
      const txResult = await sendTransactionsEthereum(provider, amount);
      
      // Process through unified handler
      return await executeUnifiedTransaction({
        amount,
        recipientAddress,
        transactionData: { 
          txHash: txResult.hash || txResult.transactionHash,
          signedTransaction: txResult.raw || txResult.serialized
        }
      });
    } else {
      throw new Error('Ethereum transaction function not available. Please ensure ethereum.js is properly imported.');
    }
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Ethereum transaction failed:', error);
    throw error;
  }
}

async function executeSolanaWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Solana transaction from global config');
    
    // Placeholder for Solana integration
    // When sendTransactionsSolana is available, integrate here
    throw new Error('Solana integration with global config not yet implemented. Use executeWithSignedTransaction() after manually executing Solana transaction.');
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Solana transaction failed:', error);
    throw error;
  }
}

async function executeBitcoinWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Bitcoin transaction from global config');
    
    // Placeholder for Bitcoin integration
    throw new Error('Bitcoin integration with global config not yet implemented. Use executeWithTransactionHash() after manually executing Bitcoin transaction.');
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Bitcoin transaction failed:', error);
    throw error;
  }
}

async function executeAptosWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Aptos transaction from global config');
    
    // Use existing Aptos transaction function if available
    if (typeof sendTransactionsAptos === 'function') {
      // Get wallet provider from global config
      const provider = getWalletProviderFromGlobal();
      if (!provider) {
        throw new Error('Aptos wallet provider not found');
      }
      
      // Execute the existing Aptos transaction
      const txResult = await sendTransactionsAptos(provider, amount);
      
      // Process through unified handler
      return await executeUnifiedTransaction({
        amount,
        recipientAddress,
        transactionData: { 
          txHash: txResult.hash,
          hash: txResult.hash
        }
      });
    } else {
      throw new Error('Aptos transaction function not available. Please ensure aptos.js is properly imported.');
    }
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Aptos transaction failed:', error);
    throw error;
  }
}

async function executeCardanoWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Cardano transaction from global config');
    
    // Placeholder for Cardano integration
    throw new Error('Cardano integration with global config not yet implemented. Use executeWithTransactionHash() after manually executing Cardano transaction.');
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Cardano transaction failed:', error);
    throw error;
  }
}

async function executeSuiWithGlobal(amount, recipientAddress) {
  try {
    console.log('[GLOBAL_INTEGRATOR] Executing Sui transaction from global config');
    
    // Placeholder for Sui integration
    throw new Error('Sui integration with global config not yet implemented. Use executeWithTransactionHash() after manually executing Sui transaction.');
  } catch (error) {
    console.error('[GLOBAL_INTEGRATOR] Sui transaction failed:', error);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Utility Functions
////////////////////////////////////////////////////////////////////////

/**
 * Get current global configuration summary for debugging
 * @returns {Object} Configuration summary
 */
export function getConfigurationSummary() {
  const config = getGlobalConfiguration();
  return {
    isReady: config.isAuthenticated && config.blockchain && config.walletType && config.senderAddress,
    blockchain: config.blockchain,
    walletType: config.walletType,
    hasAddress: !!config.senderAddress,
    isAuthenticated: config.isAuthenticated,
    balance: config.walletBalance
  };
}

/**
 * Pre-validate global configuration for transaction readiness
 * @returns {boolean} True if ready for transactions
 */
export function isReadyForTransaction() {
  const validation = validateGlobalConfiguration();
  return validation.success;
}

////////////////////////////////////////////////////////////////////////
// Export functions
////////////////////////////////////////////////////////////////////////

export {
  executeTransactionWithGlobalConfig as default,
  getConfigurationSummary,
  isReadyForTransaction
};
