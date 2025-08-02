////////////////////////////////////////////////////////////////////////
// Global Configuration Integration Demo
// Demonstrates automatic blockchain and wallet detection from global.js
////////////////////////////////////////////////////////////////////////

import { 
  executeUnifiedTransaction, 
  getGlobalConfiguration, 
  validateGlobalConfiguration,
  executeWithSignedTransaction,
  executeWithTransactionHash
} from './unifiedTransactionClient.js';

import { executeTransactionWithGlobalConfig } from './globalTransactionIntegrator.js';

////////////////////////////////////////////////////////////////////////
// Demo Functions
////////////////////////////////////////////////////////////////////////

/**
 * Demonstrate automatic global configuration usage
 */
export async function demoGlobalConfigIntegration() {
  console.log('=== Global Configuration Integration Demo ===');
  
  try {
    // Step 1: Check current global configuration
    console.log('\n1. Checking global configuration...');
    const config = getGlobalConfiguration();
    console.log('Current global config:', config);
    
    // Step 2: Validate configuration
    console.log('\n2. Validating global configuration...');
    const validation = validateGlobalConfiguration();
    
    if (!validation.success) {
      console.error('❌ Global configuration invalid:', validation.error);
      console.log('\n📋 Required configuration in global.js:');
      console.log('- crypto_selected: "ethereum|solana|bitcoin|aptos|cardano|sui"');
      console.log('- wallet_selected: "metamask|phantom|unisat|petra|lace|suiet|etc"');
      console.log('- wallet_connected_address: "0x..." or valid address');
      console.log('- is_authenticated: true');
      return;
    }
    
    console.log('✅ Global configuration is valid');
    console.log('Configuration:', validation.config);
    
    // Step 3: Demonstrate transaction execution (simulation)
    console.log('\n3. Simulating transaction execution...');
    console.log(`Would execute: 0.01 ${config.blockchain.toUpperCase()} transaction`);
    console.log(`From: ${config.senderAddress} (${config.walletType})`);
    console.log(`To: configured recipient`);
    
    // Note: In real usage, you would have actual transaction data
    const mockTransactionData = {
      txHash: '0x1234567890abcdef...',
      timestamp: Date.now()
    };
    
    console.log('\n4. Transaction data that would be processed:');
    console.log({
      amount: 0.01,
      blockchain: config.blockchain,
      walletType: config.walletType,
      senderAddress: config.senderAddress,
      transactionData: mockTransactionData
    });
    
    console.log('\n✅ Demo completed successfully!');
    console.log('💡 The system is ready for automatic transaction execution');
    
  } catch (error) {
    console.error('❌ Demo failed:', error.message);
  }
}

/**
 * Show how to execute different transaction types with global config
 */
export function showTransactionExamples() {
  console.log('\n=== Transaction Execution Examples ===');
  
  console.log('\n1. Basic unified transaction (auto-detects everything):');
  console.log(`
  import { executeUnifiedTransaction } from './unifiedTransactionClient.js';
  
  const result = await executeUnifiedTransaction({
    amount: 0.01,
    transactionData: { txHash: 'your_transaction_hash' }
  });
  `);
  
  console.log('\n2. With signed transaction data:');
  console.log(`
  import { executeWithSignedTransaction } from './unifiedTransactionClient.js';
  
  const result = await executeWithSignedTransaction(
    0.01, 
    'signed_transaction_data'
  );
  `);
  
  console.log('\n3. With transaction hash/ID:');
  console.log(`
  import { executeWithTransactionHash } from './unifiedTransactionClient.js';
  
  const result = await executeWithTransactionHash(
    0.01, 
    'transaction_hash_or_id'
  );
  `);
  
  console.log('\n4. Integrated with existing chain functions:');
  console.log(`
  import { executeTransactionWithGlobalConfig } from './globalTransactionIntegrator.js';
  
  const result = await executeTransactionWithGlobalConfig(0.01);
  `);
}

/**
 * Check system readiness for transaction execution
 */
export function checkTransactionReadiness() {
  console.log('\n=== Transaction Readiness Check ===');
  
  const config = getGlobalConfiguration();
  const validation = validateGlobalConfiguration();
  
  console.log('\n🔍 Configuration Status:');
  console.log(`✓ Blockchain selected: ${config.blockchain || '❌ Not set'}`);
  console.log(`✓ Wallet type selected: ${config.walletType || '❌ Not set'}`);
  console.log(`✓ Wallet connected: ${config.senderAddress ? '✅ ' + config.senderAddress.substring(0, 10) + '...' : '❌ Not connected'}`);
  console.log(`✓ Authentication status: ${config.isAuthenticated ? '✅ Authenticated' : '❌ Not authenticated'}`);
  
  if (validation.success) {
    console.log('\n🚀 System is READY for automatic transaction execution!');
    console.log(`Configured for: ${config.blockchain.toUpperCase()} via ${config.walletType}`);
  } else {
    console.log('\n⚠️ System is NOT ready for transactions');
    console.log(`Issue: ${validation.error}`);
  }
  
  return validation.success;
}

////////////////////////////////////////////////////////////////////////
// Usage Examples
////////////////////////////////////////////////////////////////////////

/**
 * Example: Execute a simple transaction using global configuration
 */
export async function exampleSimpleTransaction() {
  try {
    // All parameters are automatically detected from global.js
    const result = await executeUnifiedTransaction({
      amount: 0.001, // Only amount and transaction data needed
      transactionData: { 
        txHash: 'example_hash_from_wallet' 
      }
    });
    
    console.log('Transaction result:', result);
    return result;
    
  } catch (error) {
    console.error('Transaction failed:', error.message);
    throw error;
  }
}

/**
 * Example: Execute transaction with specific recipient
 */
export async function exampleTransactionWithRecipient() {
  try {
    const result = await executeUnifiedTransaction({
      amount: 0.001,
      recipientAddress: '0x742d35Cc6548C8532C7B21B23f3D75aC4c9fE13E', // Override default
      transactionData: { 
        signedTransaction: 'signed_tx_data_from_wallet' 
      }
    });
    
    console.log('Transaction with custom recipient:', result);
    return result;
    
  } catch (error) {
    console.error('Transaction failed:', error.message);
    throw error;
  }
}

////////////////////////////////////////////////////////////////////////
// Export all demo functions
////////////////////////////////////////////////////////////////////////

export default {
  demoGlobalConfigIntegration,
  showTransactionExamples,
  checkTransactionReadiness,
  exampleSimpleTransaction,
  exampleTransactionWithRecipient
};
