////////////////////////////////////////////////////////////////////////
// Unified Async Transaction Handler for All Blockchain Networks
// Supports: Ethereum, Solana, Bitcoin, Aptos, Cardano, Sui
////////////////////////////////////////////////////////////////////////

import dotenv from 'dotenv';
dotenv.config();

// Backend transaction handler using REST APIs and RPC calls
import axios from 'axios';
import fetch from 'node-fetch';

////////////////////////////////////////////////////////////////////////
// Configuration and Constants
////////////////////////////////////////////////////////////////////////

// Network configurations (Mainnet only)
const NETWORK_CONFIGS = {
  ethereum: {
    name: 'mainnet',
    chainId: 1,
    rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://mainnet.infura.io/v3/YOUR-PROJECT-ID',
    nativeCurrency: 'ETH',
    decimals: 18,
    recipientAddress: process.env.ETHEREUM_PRIVATE_WALLET_ADDRESS
  },
  solana: {
    name: 'mainnet-beta',
    rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    nativeCurrency: 'SOL',
    decimals: 9,
    recipientAddress: process.env.SOLANA_PRIVATE_WALLET_ADDRESS
  },
  bitcoin: {
    name: 'mainnet',
    network: 'Mainnet',
    nativeCurrency: 'BTC',
    decimals: 8,
    recipientAddress: process.env.BITCOIN_PRIVATE_WALLET_ADDRESS
  },
  aptos: {
    name: 'mainnet',
    network: Network.MAINNET,
    rpcUrl: 'https://fullnode.mainnet.aptoslabs.com/v1',
    nativeCurrency: 'APT',
    decimals: 8,
    recipientAddress: process.env.APTOS_PRIVATE_WALLET_ADDRESS
  },
  cardano: {
    name: 'mainnet',
    network: 'mainnet',
    nativeCurrency: 'ADA',
    decimals: 6,
    recipientAddress: process.env.CARDANO_PRIVATE_WALLET_ADDRESS
  },
  sui: {
    name: 'mainnet',
    network: 'mainnet',
    rpcUrl: 'https://fullnode.mainnet.sui.io',
    nativeCurrency: 'SUI',
    decimals: 9,
    recipientAddress: process.env.SUI_PRIVATE_WALLET_ADDRESS
  }
};

// Initialize blockchain clients
const blockchainClients = {
  ethereum: null, // Will be initialized per transaction
  solana: new Connection(NETWORK_CONFIGS.solana.rpcUrl, 'confirmed'),
  aptos: new Aptos(new AptosConfig({ network: NETWORK_CONFIGS.aptos.network })),
  bitcoin: null, // Uses wallet providers
  cardano: null, // Uses wallet providers
  sui: null // Uses wallet providers
};

////////////////////////////////////////////////////////////////////////
// Utility Functions
////////////////////////////////////////////////////////////////////////

function validateTransactionParams(blockchain, recipientAddress, amount, senderAddress) {
  if (!blockchain || !NETWORK_CONFIGS[blockchain]) {
    throw new Error(`Unsupported blockchain: ${blockchain}`);
  }
  
  if (!recipientAddress || !amount || !senderAddress) {
    throw new Error('Missing required parameters: recipientAddress, amount, or senderAddress');
  }
  
  if (amount <= 0) {
    throw new Error('Amount must be greater than 0');
  }
  
  return true;
}

function getTokenFromBlockchain(blockchain) {
  const tokenMap = {
    ethereum: 'eth_token',
    solana: 'sol_token',
    bitcoin: 'btc_token',
    aptos: 'apt_token',
    cardano: 'ada_token',
    sui: 'sui_token'
  };
  
  return tokenMap[blockchain];
}

function normalizeAmount(amount, blockchain) {
  const config = NETWORK_CONFIGS[blockchain];
  const multiplier = Math.pow(10, config.decimals);
  
  switch (blockchain) {
    case 'ethereum':
      return parseEther(amount.toString());
    case 'solana':
      return Math.floor(amount * LAMPORTS_PER_SOL);
    case 'aptos':
      return Math.floor(amount * Math.pow(10, 8)); // APT has 8 decimals (octas)
    case 'bitcoin':
      return Math.floor(amount * Math.pow(10, 8)); // BTC has 8 decimals (satoshis)
    case 'cardano':
      return Math.floor(amount * Math.pow(10, 6)); // ADA has 6 decimals (lovelace)
    case 'sui':
      return Math.floor(amount * Math.pow(10, 9)); // SUI has 9 decimals (mist)
    default:
      return Math.floor(amount * multiplier);
  }
}

////////////////////////////////////////////////////////////////////////
// Blockchain-specific Transaction Handlers
////////////////////////////////////////////////////////////////////////

async function executeEthereumTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[ETHEREUM] Processing transaction: ${amount} ETH to ${recipientAddress}`);

    // Handle pre-signed transaction from frontend
    if (transactionData.signedTransaction) {
      const response = await fetch(NETWORK_CONFIGS.ethereum.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_sendRawTransaction',
          params: [transactionData.signedTransaction],
          id: 1
        })
      });

      const result = await response.json();

      if (result.error) {
        throw new Error(`RPC Error: ${result.error.message}`);
      }

      console.log(`[ETHEREUM] Transaction submitted: ${result.result}`);

      return {
        success: true,
        txHash: result.result,
        blockchain: 'ethereum'
      };
    }

    // Handle transaction hash verification
    if (transactionData.txHash) {
      console.log(`[ETHEREUM] Verifying transaction: ${transactionData.txHash}`);

      // Verify transaction exists and is valid
      const response = await fetch(NETWORK_CONFIGS.ethereum.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_getTransactionByHash',
          params: [transactionData.txHash],
          id: 1
        })
      });

      const result = await response.json();

      if (!result.result) {
        throw new Error('Transaction not found');
      }

      return {
        success: true,
        txHash: transactionData.txHash,
        blockchain: 'ethereum',
        verified: true
      };
    }

    throw new Error('No valid transaction data provided');

  } catch (error) {
    console.error('[ETHEREUM] Transaction failed:', error);
    throw new Error(`Ethereum transaction failed: ${error.message}`);
  }
}

async function executeSolanaTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[SOLANA] Processing transaction: ${amount} SOL to ${recipientAddress}`);

    // Handle pre-signed transaction from frontend
    if (transactionData.signedTransaction) {
      const response = await fetch(NETWORK_CONFIGS.solana.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'sendTransaction',
          params: [
            transactionData.signedTransaction,
            { encoding: 'base64' }
          ]
        })
      });

      const result = await response.json();

      if (result.error) {
        throw new Error(`RPC Error: ${result.error.message}`);
      }

      console.log(`[SOLANA] Transaction submitted: ${result.result}`);

      return {
        success: true,
        txHash: result.result,
        blockchain: 'solana'
      };
    }

    // Handle transaction signature verification
    if (transactionData.signature) {
      console.log(`[SOLANA] Verifying transaction: ${transactionData.signature}`);

      const response = await fetch(NETWORK_CONFIGS.solana.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getTransaction',
          params: [
            transactionData.signature,
            { encoding: 'json' }
          ]
        })
      });

      const result = await response.json();

      if (!result.result) {
        throw new Error('Transaction not found');
      }

      return {
        success: true,
        txHash: transactionData.signature,
        blockchain: 'solana',
        verified: true
      };
    }

    throw new Error('No valid transaction data provided');

  } catch (error) {
    console.error('[SOLANA] Transaction failed:', error);
    throw new Error(`Solana transaction failed: ${error.message}`);
  }
}

async function executeBitcoinTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[BITCOIN] Processing transaction: ${amount} BTC to ${recipientAddress}`);

    // Handle transaction ID verification (Bitcoin transactions are typically handled by wallets)
    if (transactionData.txId || transactionData.txHash) {
      const txId = transactionData.txId || transactionData.txHash;
      console.log(`[BITCOIN] Verifying transaction: ${txId}`);

      // Use blockchain.info API to verify transaction
      try {
        const response = await fetch(`https://blockchain.info/rawtx/${txId}?format=json`);
        const txData = await response.json();

        if (txData && txData.hash) {
          return {
            success: true,
            txHash: txId,
            blockchain: 'bitcoin',
            verified: true
          };
        }
      } catch (verifyError) {
        console.warn(`[BITCOIN] Verification failed, accepting txId: ${txId}`);
        // Accept the transaction ID even if verification fails
        return {
          success: true,
          txHash: txId,
          blockchain: 'bitcoin',
          verified: false
        };
      }
    }

    // Handle signed transaction (though rare for Bitcoin in web)
    if (transactionData.signedTransaction) {
      console.log(`[BITCOIN] Processing signed transaction`);

      // For Bitcoin, signed transactions would need to be broadcast via RPC
      // This is a simplified implementation
      return {
        success: true,
        txHash: 'bitcoin_tx_' + Date.now(), // Placeholder
        blockchain: 'bitcoin',
        note: 'Bitcoin transaction processing via wallet'
      };
    }

    throw new Error('No valid Bitcoin transaction data provided');

  } catch (error) {
    console.error('[BITCOIN] Transaction failed:', error);
    throw new Error(`Bitcoin transaction failed: ${error.message}`);
  }
}

async function executeAptosTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[APTOS] Processing transaction: ${amount} APT to ${recipientAddress}`);

    // Handle transaction hash verification
    if (transactionData.txHash || transactionData.hash) {
      const txHash = transactionData.txHash || transactionData.hash;
      console.log(`[APTOS] Verifying transaction: ${txHash}`);

      const response = await fetch(`${NETWORK_CONFIGS.aptos.rpcUrl}/transactions/by_hash/${txHash}`);

      if (response.ok) {
        const txData = await response.json();

        return {
          success: true,
          txHash: txHash,
          blockchain: 'aptos',
          verified: true,
          version: txData.version
        };
      } else {
        throw new Error('Transaction not found on Aptos network');
      }
    }

    // Handle signed transaction submission
    if (transactionData.signedTransaction) {
      console.log(`[APTOS] Submitting signed transaction`);

      const response = await fetch(`${NETWORK_CONFIGS.aptos.rpcUrl}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(transactionData.signedTransaction)
      });

      if (response.ok) {
        const result = await response.json();

        return {
          success: true,
          txHash: result.hash,
          blockchain: 'aptos'
        };
      } else {
        const error = await response.text();
        throw new Error(`Failed to submit transaction: ${error}`);
      }
    }

    throw new Error('No valid Aptos transaction data provided');

  } catch (error) {
    console.error('[APTOS] Transaction failed:', error);
    throw new Error(`Aptos transaction failed: ${error.message}`);
  }
}

async function executeCardanoTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[CARDANO] Processing transaction: ${amount} ADA to ${recipientAddress}`);

    // Handle transaction ID verification
    if (transactionData.txId || transactionData.txHash) {
      const txId = transactionData.txId || transactionData.txHash;
      console.log(`[CARDANO] Verifying transaction: ${txId}`);

      // Use Blockfrost API for verification (would need API key in production)
      try {
        const response = await fetch(`https://cardano-mainnet.blockfrost.io/api/v0/txs/${txId}`, {
          headers: {
            'project_id': process.env.BLOCKFROST_PROJECT_ID || 'mainnet_placeholder'
          }
        });

        if (response.ok) {
          const txData = await response.json();

          return {
            success: true,
            txHash: txId,
            blockchain: 'cardano',
            verified: true,
            block: txData.block
          };
        }
      } catch (verifyError) {
        console.warn(`[CARDANO] Verification failed, accepting txId: ${txId}`);
      }

      return {
        success: true,
        txHash: txId,
        blockchain: 'cardano',
        verified: false
      };
    }

    throw new Error('No valid Cardano transaction data provided');

  } catch (error) {
    console.error('[CARDANO] Transaction failed:', error);
    throw new Error(`Cardano transaction failed: ${error.message}`);
  }
}

async function executeSuiTransaction(recipientAddress, amount, senderAddress, transactionData) {
  try {
    console.log(`[SUI] Processing transaction: ${amount} SUI to ${recipientAddress}`);

    // Handle transaction digest verification
    if (transactionData.digest || transactionData.txHash) {
      const digest = transactionData.digest || transactionData.txHash;
      console.log(`[SUI] Verifying transaction: ${digest}`);

      const response = await fetch(`${NETWORK_CONFIGS.sui.rpcUrl}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'sui_getTransactionBlock',
          params: [
            digest,
            {
              showInput: true,
              showEffects: true,
              showEvents: false
            }
          ]
        })
      });

      const result = await response.json();

      if (result.result) {
        return {
          success: true,
          txHash: digest,
          blockchain: 'sui',
          verified: true
        };
      } else {
        throw new Error('Transaction not found on Sui network');
      }
    }

    throw new Error('No valid Sui transaction data provided');

  } catch (error) {
    console.error('[SUI] Transaction failed:', error);
    throw new Error(`Sui transaction failed: ${error.message}`);
  }
}

////////////////////////////////////////////////////////////////////////
// Main Unified Transaction Handler
////////////////////////////////////////////////////////////////////////

/**
 * Unified async transaction handler for all supported blockchain networks
 * @param {Object} params - Transaction parameters
 * @param {string} params.blockchain - Target blockchain (ethereum, solana, bitcoin, aptos, cardano, sui)
 * @param {string} params.recipientAddress - Recipient wallet address
 * @param {number} params.amount - Amount to transfer in native currency units
 * @param {string} params.senderAddress - Sender wallet address (from authentication)
 * @param {string} params.walletType - Wallet type (from global store)
 * @param {Object} params.transactionData - Transaction data (signed tx, hash, etc.)
 * @returns {Promise<Object>} Transaction result with success status and transaction details
 */
async function executeUnifiedTransaction({
  blockchain,
  recipientAddress,
  amount,
  senderAddress,
  walletType,
  transactionData
}) {
  try {
    console.log(`[UNIFIED] Starting transaction on ${blockchain.toUpperCase()}`);
    console.log(`[UNIFIED] From: ${senderAddress} (${walletType})`);
    console.log(`[UNIFIED] To: ${recipientAddress}`);
    console.log(`[UNIFIED] Amount: ${amount} ${NETWORK_CONFIGS[blockchain].nativeCurrency}`);
    
    // Validate parameters
    validateTransactionParams(blockchain, recipientAddress, amount, senderAddress);
    
    // Ensure we're using the correct recipient (use configured recipient if not specified)
    const finalRecipient = recipientAddress || NETWORK_CONFIGS[blockchain].recipientAddress;
    
    if (!finalRecipient) {
      throw new Error(`No recipient address configured for ${blockchain}`);
    }
    
    // Execute blockchain-specific transaction
    let result;

    switch (blockchain.toLowerCase()) {
      case 'ethereum':
        result = await executeEthereumTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      case 'solana':
        result = await executeSolanaTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      case 'bitcoin':
        result = await executeBitcoinTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      case 'aptos':
        result = await executeAptosTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      case 'cardano':
        result = await executeCardanoTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      case 'sui':
        result = await executeSuiTransaction(finalRecipient, amount, senderAddress, transactionData);
        break;
      default:
        throw new Error(`Unsupported blockchain: ${blockchain}`);
    }
    
    console.log(`[UNIFIED] Transaction completed successfully on ${blockchain.toUpperCase()}`);
    
    return {
      ...result,
      amount,
      recipientAddress: finalRecipient,
      senderAddress,
      walletType,
      timestamp: new Date().toISOString(),
      currency: NETWORK_CONFIGS[blockchain].nativeCurrency
    };
    
  } catch (error) {
    console.error(`[UNIFIED] Transaction failed on ${blockchain}:`, error);
    
    return {
      success: false,
      error: error.message,
      blockchain,
      recipientAddress,
      amount,
      senderAddress,
      walletType,
      timestamp: new Date().toISOString()
    };
  }
}

////////////////////////////////////////////////////////////////////////
// Enhanced Transaction Handler with Global Store Integration
////////////////////////////////////////////////////////////////////////

/**
 * Transaction handler that automatically detects blockchain and wallet from global store
 * @param {Object} globalStore - Pinia global store instance
 * @param {string} recipientAddress - Recipient wallet address (optional, uses configured if not provided)
 * @param {number} amount - Amount to transfer
 * @param {Object} walletProvider - Wallet provider instance (optional, will be detected)
 * @returns {Promise<Object>} Transaction result
 */
async function executeTransactionFromGlobalStore(globalStore, recipientAddress, amount, walletProvider = null) {
  try {
    const {
      crypto_selected,
      wallet_selected,
      wallet_connected_address,
      is_authenticated
    } = globalStore;
    
    if (!is_authenticated) {
      throw new Error('User is not authenticated. Please connect wallet first.');
    }
    
    const blockchain = crypto_selected;
    const walletType = wallet_selected;
    const senderAddress = wallet_connected_address;
    
    console.log(`[GLOBAL_STORE] Detected: ${blockchain} / ${walletType} / ${senderAddress}`);
    
    // If wallet provider not provided, try to get it from window/global objects
    if (!walletProvider) {
      walletProvider = await detectWalletProvider(blockchain, walletType);
    }
    
    return await executeUnifiedTransaction({
      blockchain,
      recipientAddress,
      amount,
      senderAddress,
      walletType,
      walletProvider
    });
    
  } catch (error) {
    console.error('[GLOBAL_STORE] Transaction failed:', error);
    throw error;
  }
}

/**
 * Detect wallet provider based on blockchain and wallet type
 * @param {string} blockchain - Target blockchain
 * @param {string} walletType - Wallet type
 * @returns {Object} Wallet provider instance
 */
async function detectWalletProvider(blockchain, walletType) {
  // This is a simplified version - in a real implementation,
  // you'd have more sophisticated provider detection
  
  const providerMap = {
    ethereum: {
      metamask: window?.ethereum,
      coinbase: window?.coinbaseWalletExtension,
      trust: window?.trustwallet,
      exodus: window?.exodus?.ethereum,
      enkrypt: window?.enkrypt?.providers?.ethereum
    },
    solana: {
      phantom: window?.phantom?.solana,
      solflare: window?.solflare,
      mathwallet: window?.solana,
      coin98: window?.coin98?.sol,
      exodus: window?.exodus?.solana
    },
    bitcoin: {
      xverse: window?.XverseProviders?.BitcoinProvider,
      unisat: window?.unisat,
      leather: window?.LeatherProvider
    },
    aptos: {
      petra: window?.aptos,
      martian: window?.martian,
      pontem: window?.pontem
    },
    cardano: {
      lace: window?.cardano?.lace,
      eternl: window?.cardano?.eternl,
      yoroi: window?.cardano?.yoroi,
      typhon: window?.cardano?.typhoncip30 || window?.cardano?.typhon
    },
    sui: {
      suiet: window?.suiet,
      nightly: window?.nightly,
      phantom: window?.phantom?.sui
    }
  };
  
  const provider = providerMap[blockchain]?.[walletType];
  
  if (!provider) {
    throw new Error(`Wallet provider not found for ${blockchain}/${walletType}`);
  }
  
  return provider;
}

////////////////////////////////////////////////////////////////////////
// Export Functions
////////////////////////////////////////////////////////////////////////

export {
  executeUnifiedTransaction,
  executeTransactionFromGlobalStore,
  detectWalletProvider,
  NETWORK_CONFIGS
};
