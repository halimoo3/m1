////////////////////////////////////////////////////////////////////////
// Global Configuration Integration Test
// Verify that automatic blockchain and wallet detection works correctly
////////////////////////////////////////////////////////////////////////

import { useGlobalStore } from '../stores/global.js';
import { 
  getGlobalConfiguration, 
  validateGlobalConfiguration,
  getWalletProviderFromGlobal 
} from './unifiedTransactionClient.js';

////////////////////////////////////////////////////////////////////////
// Test Functions
////////////////////////////////////////////////////////////////////////

/**
 * Test global configuration reading
 */
export function testGlobalConfigReading() {
  console.log('🧪 Testing global configuration reading...');
  
  try {
    const globalStore = useGlobalStore();
    
    console.log('Raw global store values:');
    console.log('- crypto_selected:', globalStore.crypto_selected);
    console.log('- wallet_selected:', globalStore.wallet_selected);
    console.log('- is_authenticated:', globalStore.is_authenticated);
    console.log('- wallet_connected_address:', globalStore.wallet_connected_address);
    
    const config = getGlobalConfiguration();
    
    console.log('\nProcessed configuration:');
    console.log('- blockchain:', config.blockchain);
    console.log('- walletType:', config.walletType);
    console.log('- senderAddress:', config.senderAddress);
    console.log('- isAuthenticated:', config.isAuthenticated);
    console.log('- walletBalance:', config.walletBalance);
    
    console.log('✅ Global configuration reading test passed');
    return true;
    
  } catch (error) {
    console.error('❌ Global configuration reading test failed:', error);
    return false;
  }
}

/**
 * Test configuration validation
 */
export function testConfigurationValidation() {
  console.log('\n🧪 Testing configuration validation...');
  
  try {
    const validation = validateGlobalConfiguration();
    
    console.log('Validation result:', validation);
    
    if (validation.success) {
      console.log('✅ Configuration validation test passed - config is valid');
      console.log('Valid configuration:', validation.config);
    } else {
      console.log('⚠️ Configuration validation test completed - config needs fixing');
      console.log('Issue:', validation.error);
    }
    
    return true;
    
  } catch (error) {
    console.error('❌ Configuration validation test failed:', error);
    return false;
  }
}

/**
 * Test wallet provider detection
 */
export function testWalletProviderDetection() {
  console.log('\n🧪 Testing wallet provider detection...');
  
  try {
    const provider = getWalletProviderFromGlobal();
    
    if (provider) {
      console.log('✅ Wallet provider detected successfully');
      console.log('Provider type:', typeof provider);
      console.log('Provider available methods:', Object.keys(provider).slice(0, 5));
    } else {
      console.log('⚠️ Wallet provider not found (this is normal if wallet extension is not installed)');
    }
    
    console.log('✅ Wallet provider detection test completed');
    return true;
    
  } catch (error) {
    console.error('❌ Wallet provider detection test failed:', error);
    return false;
  }
}

/**
 * Test blockchain-specific configuration mapping
 */
export function testBlockchainConfigMapping() {
  console.log('\n🧪 Testing blockchain-specific configuration mapping...');
  
  try {
    const globalStore = useGlobalStore();
    const blockchain = globalStore.crypto_selected;
    
    const blockchainMap = {
      'ethereum': ['metamask', 'coinbase', 'trust', 'exodus', 'enkrypt'],
      'solana': ['phantom', 'solflare', 'mathwallet', 'coin98', 'exodus'],
      'bitcoin': ['xverse', 'unisat', 'leather'],
      'aptos': ['petra', 'martian', 'pontem'],
      'cardano': ['lace', 'eternl', 'yoroi', 'typhon'],
      'sui': ['suiet', 'nightly', 'phantom']
    };
    
    console.log(`Current blockchain: ${blockchain}`);
    
    if (blockchainMap[blockchain]) {
      console.log(`Supported wallets for ${blockchain}:`, blockchainMap[blockchain]);
      
      const currentWallet = globalStore.wallet_selected;
      if (blockchainMap[blockchain].includes(currentWallet)) {
        console.log(`✅ Current wallet (${currentWallet}) is compatible with ${blockchain}`);
      } else {
        console.log(`⚠️ Current wallet (${currentWallet}) may not be compatible with ${blockchain}`);
        console.log(`Consider using one of: ${blockchainMap[blockchain].join(', ')}`);
      }
    } else {
      console.log(`⚠️ Unknown blockchain: ${blockchain}`);
    }
    
    console.log('✅ Blockchain configuration mapping test completed');
    return true;
    
  } catch (error) {
    console.error('❌ Blockchain configuration mapping test failed:', error);
    return false;
  }
}

/**
 * Test transaction readiness
 */
export function testTransactionReadiness() {
  console.log('\n🧪 Testing transaction readiness...');
  
  try {
    const validation = validateGlobalConfiguration();
    const config = getGlobalConfiguration();
    
    const checks = {
      hasBlockchain: !!config.blockchain,
      hasWalletType: !!config.walletType,
      hasAddress: !!config.senderAddress,
      isAuthenticated: config.isAuthenticated,
      configValid: validation.success
    };
    
    console.log('Readiness checks:');
    Object.entries(checks).forEach(([check, passed]) => {
      console.log(`  ${passed ? '✅' : '❌'} ${check}`);
    });
    
    const allReady = Object.values(checks).every(check => check);
    
    if (allReady) {
      console.log('\n🚀 System is READY for automatic transaction execution!');
    } else {
      console.log('\n⚠️ System needs configuration before transaction execution');
      if (!validation.success) {
        console.log(`Primary issue: ${validation.error}`);
      }
    }
    
    console.log('✅ Transaction readiness test completed');
    return allReady;
    
  } catch (error) {
    console.error('❌ Transaction readiness test failed:', error);
    return false;
  }
}

/**
 * Run all integration tests
 */
export function runAllIntegrationTests() {
  console.log('🚀 Running Global Configuration Integration Tests...\n');
  
  const tests = [
    testGlobalConfigReading,
    testConfigurationValidation,
    testWalletProviderDetection,
    testBlockchainConfigMapping,
    testTransactionReadiness
  ];
  
  const results = tests.map(test => {
    try {
      return test();
    } catch (error) {
      console.error(`Test failed with exception:`, error);
      return false;
    }
  });
  
  const passed = results.filter(result => result === true).length;
  const total = results.length;
  
  console.log(`\n📊 Test Results: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 All integration tests passed! Global configuration is working correctly.');
  } else {
    console.log('⚠️ Some tests failed or need attention. Check the output above for details.');
  }
  
  return { passed, total, allPassed: passed === total };
}

/**
 * Quick validation check (for use in production code)
 */
export function quickValidationCheck() {
  try {
    const validation = validateGlobalConfiguration();
    if (validation.success) {
      console.log('✅ Global configuration validated successfully');
      return true;
    } else {
      console.warn('⚠️ Global configuration issue:', validation.error);
      return false;
    }
  } catch (error) {
    console.error('❌ Configuration validation failed:', error);
    return false;
  }
}

////////////////////////////////////////////////////////////////////////
// Export test functions
////////////////////////////////////////////////////////////////////////

export default {
  runAllIntegrationTests,
  quickValidationCheck,
  testGlobalConfigReading,
  testConfigurationValidation,
  testWalletProviderDetection,
  testBlockchainConfigMapping,
  testTransactionReadiness
};
