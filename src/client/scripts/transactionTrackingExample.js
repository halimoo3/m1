////////////////////////////////////////////////////////////////////////
// Transaction Tracking Integration Example
// Demonstrates how to use the real-time transaction status tracking system
////////////////////////////////////////////////////////////////////////

import { executeUnifiedTransaction } from './unifiedTransactionClient.js';
import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import { useGlobalStore } from '../stores/global.js';

////////////////////////////////////////////////////////////////////////
// Example Usage Functions
////////////////////////////////////////////////////////////////////////

/**
 * Example: Execute a transaction with full tracking
 */
export async function executeTrackedTransaction(amount, recipientAddress = null) {
  try {
    console.log('🚀 Starting tracked transaction...');
    
    // Example transaction data (in real use, this would come from wallet)
    const mockTransactionData = {
      txHash: '0x' + Math.random().toString(16).substr(2, 64), // Mock hash
      signedTransaction: '0x' + Math.random().toString(16).substr(2, 128) // Mock signed tx
    };
    
    // Execute the transaction - tracking happens automatically
    const result = await executeUnifiedTransaction({
      amount,
      recipientAddress,
      transactionData: mockTransactionData
    });
    
    console.log('✅ Transaction completed with tracking ID:', result.trackingId);
    return result;
    
  } catch (error) {
    console.error('❌ Transaction failed:', error);
    throw error;
  }
}

/**
 * Example: Monitor transaction status changes
 */
export function setupTransactionMonitoring() {
  const statusStore = useTransactionStatusStore();
  
  // Watch for status changes
  const stopWatching = statusStore.$subscribe((mutation, state) => {
    console.log('📊 Transaction status update:', {
      type: mutation.type,
      storeId: mutation.storeId,
      activeCount: statusStore.activeTransactions.length,
      completedCount: statusStore.completedTransactions.length
    });
  });
  
  return stopWatching; // Call this to stop watching
}

/**
 * Example: Simulate a transaction lifecycle for demo purposes
 */
export async function simulateTransactionLifecycle() {
  const statusStore = useTransactionStatusStore();
  const globalStore = useGlobalStore();
  
  console.log('🎭 Starting transaction lifecycle simulation...');
  
  // Step 1: Create a mock transaction
  const txId = statusStore.addTransaction({
    blockchain: globalStore.crypto_selected || 'ethereum',
    walletType: globalStore.wallet_selected || 'metamask',
    amount: 0.01,
    recipientAddress: '0x742d35Cc6548C8532C7B21B23f3D75aC4c9fE13E',
    senderAddress: globalStore.wallet_connected_address || '0x123...',
    txHash: null
  });
  
  console.log('📝 Created transaction:', txId);
  
  // Step 2: Mark as pending
  setTimeout(() => {
    const mockTxHash = '0x' + Math.random().toString(16).substr(2, 64);
    statusStore.markTransactionPending(txId, mockTxHash, 'ethereum');
    console.log('⏳ Transaction pending:', mockTxHash);
  }, 1000);
  
  // Step 3: Mark as confirming
  setTimeout(() => {
    statusStore.markTransactionConfirming(txId, 1);
    console.log('🔄 Transaction confirming (1 confirmation)');
  }, 3000);
  
  // Step 4: Add more confirmations
  setTimeout(() => {
    statusStore.markTransactionConfirming(txId, 3);
    console.log('🔄 Transaction confirming (3 confirmations)');
  }, 5000);
  
  // Step 5: Mark as successful
  setTimeout(() => {
    statusStore.markTransactionSuccess(txId, {
      confirmations: 12,
      gasUsed: '21000',
      blockNumber: 18500000
    });
    console.log('✅ Transaction successful!');
  }, 7000);
  
  return txId;
}

/**
 * Example: Simulate a failed transaction
 */
export async function simulateFailedTransaction() {
  const statusStore = useTransactionStatusStore();
  const globalStore = useGlobalStore();
  
  console.log('💥 Starting failed transaction simulation...');
  
  // Create a mock transaction
  const txId = statusStore.addTransaction({
    blockchain: globalStore.crypto_selected || 'ethereum',
    walletType: globalStore.wallet_selected || 'metamask',
    amount: 0.001,
    recipientAddress: '0x742d35Cc6548C8532C7B21B23f3D75aC4c9fE13E',
    senderAddress: globalStore.wallet_connected_address || '0x123...',
    txHash: null
  });
  
  // Mark as pending briefly
  setTimeout(() => {
    const mockTxHash = '0x' + Math.random().toString(16).substr(2, 64);
    statusStore.markTransactionPending(txId, mockTxHash, 'ethereum');
    console.log('⏳ Transaction pending:', mockTxHash);
  }, 500);
  
  // Mark as failed
  setTimeout(() => {
    statusStore.markTransactionFailed(txId, 'Insufficient gas fee');
    console.log('❌ Transaction failed: Insufficient gas fee');
  }, 2000);
  
  return txId;
}

/**
 * Example: Demo multiple blockchain transactions
 */
export async function demonstrateMultiChainTracking() {
  const statusStore = useTransactionStatusStore();
  
  console.log('🌐 Starting multi-chain tracking demonstration...');
  
  const blockchains = ['ethereum', 'solana', 'bitcoin', 'aptos'];
  const transactions = [];
  
  // Create transactions for different blockchains
  blockchains.forEach((blockchain, index) => {
    setTimeout(() => {
      const txId = statusStore.addTransaction({
        blockchain,
        walletType: getWalletForBlockchain(blockchain),
        amount: Math.random() * 0.1,
        recipientAddress: getMockAddress(blockchain),
        senderAddress: getMockAddress(blockchain),
        txHash: null
      });
      
      transactions.push(txId);
      console.log(`📝 Created ${blockchain} transaction:`, txId);
      
      // Simulate progression
      setTimeout(() => {
        const mockTxHash = generateMockHash(blockchain);
        statusStore.markTransactionPending(txId, mockTxHash, blockchain);
        console.log(`⏳ ${blockchain} transaction pending`);
        
        setTimeout(() => {
          if (Math.random() > 0.2) { // 80% success rate
            statusStore.markTransactionSuccess(txId, {
              confirmations: Math.floor(Math.random() * 10) + 1,
              gasUsed: String(Math.floor(Math.random() * 50000) + 21000)
            });
            console.log(`✅ ${blockchain} transaction successful`);
          } else {
            statusStore.markTransactionFailed(txId, 'Network congestion');
            console.log(`❌ ${blockchain} transaction failed`);
          }
        }, Math.random() * 3000 + 2000);
        
      }, Math.random() * 1000 + 500);
      
    }, index * 800);
  });
  
  return transactions;
}

////////////////////////////////////////////////////////////////////////
// Utility Functions for Demo
////////////////////////////////////////////////////////////////////////

function getWalletForBlockchain(blockchain) {
  const walletMap = {
    ethereum: 'metamask',
    solana: 'phantom',
    bitcoin: 'unisat',
    aptos: 'petra',
    cardano: 'lace',
    sui: 'suiet'
  };
  return walletMap[blockchain] || 'unknown';
}

function getMockAddress(blockchain) {
  const addressMap = {
    ethereum: '0x' + Math.random().toString(16).substr(2, 40),
    solana: Math.random().toString(36).substr(2, 44),
    bitcoin: 'bc1' + Math.random().toString(36).substr(2, 39),
    aptos: '0x' + Math.random().toString(16).substr(2, 64),
    cardano: 'addr1' + Math.random().toString(36).substr(2, 98),
    sui: '0x' + Math.random().toString(16).substr(2, 64)
  };
  return addressMap[blockchain] || '0x' + Math.random().toString(16).substr(2, 40);
}

function generateMockHash(blockchain) {
  const hashMap = {
    ethereum: '0x' + Math.random().toString(16).substr(2, 64),
    solana: Math.random().toString(36).substr(2, 88),
    bitcoin: Math.random().toString(16).substr(2, 64),
    aptos: '0x' + Math.random().toString(16).substr(2, 64),
    cardano: Math.random().toString(16).substr(2, 64),
    sui: Math.random().toString(16).substr(2, 64)
  };
  return hashMap[blockchain] || '0x' + Math.random().toString(16).substr(2, 64);
}

////////////////////////////////////////////////////////////////////////
// Advanced Examples
////////////////////////////////////////////////////////////////////////

/**
 * Example: Transaction with custom status callbacks
 */
export async function executeTransactionWithCallbacks(
  amount, 
  recipientAddress = null,
  callbacks = {}
) {
  try {
    console.log('🔄 Executing transaction with custom callbacks...');
    
    // Create transaction data
    const mockTransactionData = {
      txHash: '0x' + Math.random().toString(16).substr(2, 64),
      signedTransaction: '0x' + Math.random().toString(16).substr(2, 128)
    };
    
    // Set up status monitoring
    const statusStore = useTransactionStatusStore();
    const stopWatching = statusStore.$subscribe((mutation, state) => {
      // Find our transaction
      const transaction = Array.from(state.transactions.values())
        .find(tx => tx.txHash === mockTransactionData.txHash);
      
      if (transaction) {
        // Call appropriate callback
        switch (transaction.status) {
          case statusStore.TRANSACTION_STATUS.PENDING:
            callbacks.onPending?.(transaction);
            break;
          case statusStore.TRANSACTION_STATUS.CONFIRMING:
            callbacks.onConfirming?.(transaction);
            break;
          case statusStore.TRANSACTION_STATUS.SUCCESS:
            callbacks.onSuccess?.(transaction);
            stopWatching(); // Stop watching after completion
            break;
          case statusStore.TRANSACTION_STATUS.FAILED:
            callbacks.onFailed?.(transaction);
            stopWatching(); // Stop watching after completion
            break;
        }
      }
    });
    
    // Execute transaction
    const result = await executeUnifiedTransaction({
      amount,
      recipientAddress,
      transactionData: mockTransactionData
    });
    
    return result;
    
  } catch (error) {
    console.error('❌ Transaction with callbacks failed:', error);
    throw error;
  }
}

/**
 * Example: Batch transaction tracking
 */
export async function executeBatchTransactions(transactions) {
  const results = [];
  
  console.log(`📦 Executing batch of ${transactions.length} transactions...`);
  
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    
    try {
      console.log(`📝 Processing transaction ${i + 1}/${transactions.length}`);
      
      const result = await executeUnifiedTransaction({
        amount: tx.amount,
        recipientAddress: tx.recipientAddress,
        transactionData: {
          txHash: '0x' + Math.random().toString(16).substr(2, 64),
          signedTransaction: '0x' + Math.random().toString(16).substr(2, 128)
        }
      });
      
      results.push({ index: i, success: true, result });
      
      // Add delay between transactions
      if (i < transactions.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
    } catch (error) {
      console.error(`❌ Transaction ${i + 1} failed:`, error);
      results.push({ index: i, success: false, error: error.message });
    }
  }
  
  console.log(`✅ Batch processing complete. Success: ${results.filter(r => r.success).length}/${results.length}`);
  return results;
}

////////////////////////////////////////////////////////////////////////
// Export all examples
////////////////////////////////////////////////////////////////////////

export default {
  executeTrackedTransaction,
  setupTransactionMonitoring,
  simulateTransactionLifecycle,
  simulateFailedTransaction,
  demonstrateMultiChainTracking,
  executeTransactionWithCallbacks,
  executeBatchTransactions
};
