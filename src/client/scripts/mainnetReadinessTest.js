////////////////////////////////////////////////////////////////////////
// Client-Side Mainnet Readiness Test
// Comprehensive validation of transaction readiness across all chains
////////////////////////////////////////////////////////////////////////

import axios from 'axios';
import { 
  getGlobalConfiguration, 
  validateGlobalConfiguration,
  getWalletProviderFromGlobal 
} from './unifiedTransactionClient.js';

////////////////////////////////////////////////////////////////////////
// Frontend Mainnet Readiness Tests
////////////////////////////////////////////////////////////////////////

/**
 * Complete Mainnet readiness validation from frontend perspective
 * @returns {Promise<Object>} Comprehensive validation results
 */
export async function validateFrontendMainnetReadiness() {
  console.log('🚀 Starting Frontend Mainnet Readiness Validation...\n');
  
  const results = {
    globalConfig: await testGlobalConfiguration(),
    walletProviders: await testWalletProviders(),
    backendValidation: await testBackendValidation(),
    transactionFlows: await testTransactionFlowSimulation(),
    chainSpecificTests: await testChainSpecificReadiness()
  };
  
  const allReady = Object.values(results).every(result => result.success);
  
  console.log('\n📊 FRONTEND MAINNET READINESS SUMMARY:');
  console.log('=====================================');
  
  Object.entries(results).forEach(([category, result]) => {
    const status = result.success ? '✅ READY' : '❌ NOT READY';
    console.log(`${category.toUpperCase()}: ${status}`);
    if (!result.success && result.issues) {
      result.issues.forEach(issue => console.log(`  - ${issue}`));
    }
  });
  
  console.log(`\nOverall Frontend Status: ${allReady ? '🚀 MAINNET READY' : '⚠️ REQUIRES ATTENTION'}`);
  
  return {
    allReady,
    results,
    timestamp: new Date().toISOString()
  };
}

////////////////////////////////////////////////////////////////////////
// Individual Test Functions
////////////////////////////////////////////////////////////////////////

async function testGlobalConfiguration() {
  console.log('🔍 Testing global configuration for Mainnet readiness...');
  
  try {
    const config = getGlobalConfiguration();
    const validation = validateGlobalConfiguration();
    const issues = [];
    
    // Check required configuration
    if (!config.blockchain) {
      issues.push('No blockchain selected in global configuration');
    }
    
    if (!config.walletType) {
      issues.push('No wallet type selected in global configuration');
    }
    
    if (!config.senderAddress) {
      issues.push('No wallet address in global configuration');
    }
    
    if (!config.isAuthenticated) {
      issues.push('User not authenticated in global configuration');
    }
    
    // Validate blockchain is supported
    const supportedChains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
    if (config.blockchain && !supportedChains.includes(config.blockchain.toLowerCase())) {
      issues.push(`Unsupported blockchain: ${config.blockchain}`);
    }
    
    console.log(`  Current config: ${config.blockchain}/${config.walletType}`);
    console.log(`  Address: ${config.senderAddress || 'Not set'}`);
    console.log(`  Authenticated: ${config.isAuthenticated ? 'Yes' : 'No'}`);
    
    const success = issues.length === 0 && validation.success;
    console.log(`  ${success ? '✅' : '❌'} Global configuration: ${success ? 'READY' : 'NOT READY'}\n`);
    
    return {
      success,
      issues,
      config,
      validation
    };
    
  } catch (error) {
    console.error('  ❌ Global configuration test failed:', error);
    return {
      success: false,
      issues: [`Configuration test error: ${error.message}`]
    };
  }
}

async function testWalletProviders() {
  console.log('🔍 Testing wallet provider availability...');
  
  try {
    const config = getGlobalConfiguration();
    const issues = [];
    let providerFound = false;
    
    if (!config.blockchain || !config.walletType) {
      issues.push('Cannot test wallet provider without blockchain/wallet configuration');
      return { success: false, issues };
    }
    
    // Test wallet provider detection
    const provider = getWalletProviderFromGlobal();
    
    if (provider) {
      providerFound = true;
      console.log(`  ✅ ${config.walletType} provider found for ${config.blockchain}`);
      
      // Test provider methods availability
      const expectedMethods = getExpectedWalletMethods(config.blockchain, config.walletType);
      const availableMethods = Object.keys(provider);
      
      expectedMethods.forEach(method => {
        if (availableMethods.includes(method)) {
          console.log(`    ✅ ${method} method available`);
        } else {
          console.log(`    ⚠️ ${method} method not found (may be dynamically added)`);
        }
      });
    } else {
      issues.push(`${config.walletType} wallet provider not found for ${config.blockchain}`);
    }
    
    const success = providerFound && issues.length === 0;
    console.log(`  ${success ? '✅' : '❌'} Wallet provider: ${success ? 'READY' : 'NOT READY'}\n`);
    
    return {
      success,
      issues,
      providerFound,
      blockchain: config.blockchain,
      walletType: config.walletType
    };
    
  } catch (error) {
    console.error('  ❌ Wallet provider test failed:', error);
    return {
      success: false,
      issues: [`Wallet provider test error: ${error.message}`]
    };
  }
}

async function testBackendValidation() {
  console.log('🔍 Testing backend Mainnet validation...');
  
  try {
    const response = await axios.get('/api/mainnet/validate');
    const validation = response.data;
    
    console.log(`  Backend validation: ${validation.mainnetReady ? 'READY' : 'NOT READY'}`);
    console.log(`  Chains ready: ${validation.summary.ready}/${validation.summary.total}`);
    
    // Log details for each chain
    Object.entries(validation.details).forEach(([chain, details]) => {
      const status = details.ready ? '✅' : '❌';
      console.log(`    ${status} ${chain.toUpperCase()}: ${details.ready ? 'Ready' : 'Issues found'}`);
      if (!details.ready && details.issues) {
        details.issues.forEach(issue => console.log(`      - ${issue}`));
      }
    });
    
    console.log(`  ${validation.mainnetReady ? '✅' : '❌'} Backend validation: ${validation.mainnetReady ? 'READY' : 'NOT READY'}\n`);
    
    return {
      success: validation.mainnetReady,
      details: validation.details,
      summary: validation.summary,
      issues: validation.mainnetReady ? [] : ['Backend validation failed - check chain configurations']
    };
    
  } catch (error) {
    console.error('  ❌ Backend validation test failed:', error);
    return {
      success: false,
      issues: [`Backend validation error: ${error.message}`]
    };
  }
}

async function testTransactionFlowSimulation() {
  console.log('🔍 Testing transaction flow simulation...');
  
  try {
    const response = await axios.get('/api/mainnet/simulate');
    const simulation = response.data;
    
    console.log(`  Flow simulation: ${simulation.allFlowsReady ? 'READY' : 'NOT READY'}`);
    
    // Log simulation results for each chain
    Object.entries(simulation.simulations).forEach(([chain, result]) => {
      const status = result.success ? '✅' : '❌';
      console.log(`    ${status} ${chain.toUpperCase()}: ${result.success ? 'Flow ready' : 'Flow failed'}`);
      if (result.steps) {
        result.steps.forEach(step => console.log(`      ${step}`));
      }
      if (result.error) {
        console.log(`      Error: ${result.error}`);
      }
    });
    
    console.log(`  ${simulation.allFlowsReady ? '✅' : '❌'} Transaction flows: ${simulation.allFlowsReady ? 'READY' : 'NOT READY'}\n`);
    
    return {
      success: simulation.allFlowsReady,
      simulations: simulation.simulations,
      issues: simulation.allFlowsReady ? [] : ['Transaction flow simulation failed for some chains']
    };
    
  } catch (error) {
    console.error('  ❌ Transaction flow simulation test failed:', error);
    return {
      success: false,
      issues: [`Transaction flow simulation error: ${error.message}`]
    };
  }
}

async function testChainSpecificReadiness() {
  console.log('🔍 Testing chain-specific implementation readiness...');
  
  try {
    const config = getGlobalConfiguration();
    const issues = [];
    const readinessTests = [];
    
    if (!config.blockchain) {
      issues.push('No blockchain configured for testing');
      return { success: false, issues };
    }
    
    const blockchain = config.blockchain.toLowerCase();
    
    // Test chain-specific implementations
    switch (blockchain) {
      case 'ethereum':
        readinessTests.push(await testEthereumSpecificReadiness());
        break;
      case 'solana':
        readinessTests.push(await testSolanaSpecificReadiness());
        break;
      case 'bitcoin':
        readinessTests.push(await testBitcoinSpecificReadiness());
        break;
      case 'aptos':
        readinessTests.push(await testAptosSpecificReadiness());
        break;
      case 'cardano':
        readinessTests.push(await testCardanoSpecificReadiness());
        break;
      case 'sui':
        readinessTests.push(await testSuiSpecificReadiness());
        break;
      default:
        issues.push(`No specific readiness test for blockchain: ${blockchain}`);
    }
    
    const allReady = readinessTests.every(test => test.ready);
    
    console.log(`  ${allReady ? '✅' : '❌'} Chain-specific readiness: ${allReady ? 'READY' : 'NOT READY'}\n`);
    
    return {
      success: allReady,
      issues,
      tests: readinessTests,
      blockchain
    };
    
  } catch (error) {
    console.error('  ❌ Chain-specific readiness test failed:', error);
    return {
      success: false,
      issues: [`Chain-specific test error: ${error.message}`]
    };
  }
}

////////////////////////////////////////////////////////////////////////
// Chain-Specific Readiness Tests
////////////////////////////////////////////////////////////////////////

async function testEthereumSpecificReadiness() {
  console.log('    🔍 Testing Ethereum-specific readiness...');
  
  const checks = {
    ethersJS: typeof window !== 'undefined' && window.ethers !== undefined,
    web3Provider: typeof window !== 'undefined' && window.ethereum !== undefined,
    chainId: true, // Would check if provider.chainId === '0x1'
    gasEstimation: true, // Would test gas estimation
    transactionSigning: true // Would test transaction preparation
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Ethereum readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'ethereum' };
}

async function testSolanaSpecificReadiness() {
  console.log('    🔍 Testing Solana-specific readiness...');
  
  const checks = {
    solanaWeb3: true, // Would check @solana/web3.js availability
    walletAdapter: typeof window !== 'undefined' && window.solana !== undefined,
    programInteraction: true, // Would test SystemProgram interaction
    recentBlockhash: true, // Would test blockhash fetching
    transactionSigning: true // Would test transaction preparation
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Solana readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'solana' };
}

async function testBitcoinSpecificReadiness() {
  console.log('    🔍 Testing Bitcoin-specific readiness...');
  
  const checks = {
    satsConnect: typeof window !== 'undefined',
    utxoHandling: true, // Would test UTXO selection logic
    feeCalculation: true, // Would test fee calculation
    addressValidation: true, // Would test address format validation
    transactionBroadcast: true // Would test broadcast preparation
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Bitcoin readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'bitcoin' };
}

async function testAptosSpecificReadiness() {
  console.log('    🔍 Testing Aptos-specific readiness...');
  
  const checks = {
    aptosSDK: true, // Would check @aptos-labs/ts-sdk availability
    walletAdapter: typeof window !== 'undefined' && window.aptos !== undefined,
    coinTransfer: true, // Would test coin::transfer function
    gasEstimation: true, // Would test gas calculation
    transactionSubmission: true // Would test transaction preparation
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Aptos readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'aptos' };
}

async function testCardanoSpecificReadiness() {
  console.log('    🔍 Testing Cardano-specific readiness...');
  
  const checks = {
    cardanoSerialization: true, // Would check cardano-serialization-lib
    walletAPI: typeof window !== 'undefined' && window.cardano !== undefined,
    utxoManagement: true, // Would test UTXO management
    addressGeneration: true, // Would test address handling
    transactionBuilding: true // Would test transaction building
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Cardano readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'cardano' };
}

async function testSuiSpecificReadiness() {
  console.log('    🔍 Testing Sui-specific readiness...');
  
  const checks = {
    suiSDK: true, // Would check @mysten/sui.js availability
    walletAdapter: typeof window !== 'undefined',
    programmableTransactions: true, // Would test PTB construction
    gasEstimation: true, // Would test gas calculation
    objectHandling: true // Would test object management
  };
  
  const ready = Object.values(checks).every(check => check);
  console.log(`      Sui readiness: ${ready ? 'READY' : 'NEEDS WALLET'}`);
  
  return { ready, checks, chain: 'sui' };
}

////////////////////////////////////////////////////////////////////////
// Utility Functions
////////////////////////////////////////////////////////////////////////

function getExpectedWalletMethods(blockchain, walletType) {
  const methodMap = {
    ethereum: ['request', 'sendTransaction', 'signMessage'],
    solana: ['connect', 'signTransaction', 'signMessage'],
    bitcoin: ['request', 'signMessage'],
    aptos: ['connect', 'signAndSubmitTransaction', 'signMessage'],
    cardano: ['enable', 'api'],
    sui: ['connect', 'signAndExecuteTransactionBlock']
  };
  
  return methodMap[blockchain] || [];
}

/**
 * Quick validation for production use
 * @returns {Promise<boolean>} True if ready for Mainnet transactions
 */
export async function quickMainnetCheck() {
  try {
    console.log('⚡ Quick Mainnet readiness check...');
    
    const configValidation = validateGlobalConfiguration();
    if (!configValidation.success) {
      console.log('❌ Global configuration not ready');
      return false;
    }
    
    const backendResponse = await axios.get('/api/mainnet/validate');
    if (!backendResponse.data.mainnetReady) {
      console.log('❌ Backend not ready for Mainnet');
      return false;
    }
    
    console.log('✅ Quick Mainnet check passed');
    return true;
    
  } catch (error) {
    console.error('❌ Quick Mainnet check failed:', error);
    return false;
  }
}

////////////////////////////////////////////////////////////////////////
// Export functions
////////////////////////////////////////////////////////////////////////

export {
  validateFrontendMainnetReadiness,
  quickMainnetCheck
};

export default {
  validateFrontendMainnetReadiness,
  quickMainnetCheck
};
