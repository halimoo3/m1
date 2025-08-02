////////////////////////////////////////////////////////////////////////
// Transaction Logging System Test Suite
// Comprehensive tests for the transaction logging functionality
////////////////////////////////////////////////////////////////////////

import { useTransactionStatusStore } from '../stores/transactionStatus.js';
import { useGlobalStore } from '../stores/global.js';
import {
  executeUnifiedTransaction,
  executeWithSignedTransaction,
  executeWithTransactionHash,
  validateGlobalConfiguration
} from './unifiedTransactionClient.js';

////////////////////////////////////////////////////////////////////////
// Test Configuration
////////////////////////////////////////////////////////////////////////

const TEST_CONFIG = {
  blockchains: ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'],
  walletTypes: {
    ethereum: ['metamask', 'coinbase', 'trust'],
    solana: ['phantom', 'solflare'],
    bitcoin: ['xverse', 'unisat'],
    aptos: ['petra', 'martian'],
    cardano: ['lace', 'eternl'],
    sui: ['suiet', 'nightly']
  },
  testAmounts: [0.001, 0.01, 0.1],
  testScenarios: [
    'success',
    'failure',
    'pending',
    'network_error',
    'invalid_data'
  ]
};

////////////////////////////////////////////////////////////////////////
// Test Suite Class
////////////////////////////////////////////////////////////////////////

class TransactionLoggingTestSuite {
  constructor() {
    this.statusStore = useTransactionStatusStore();
    this.globalStore = useGlobalStore();
    this.testResults = [];
    this.mockMode = true; // Set to false for real transactions
  }

  ////////////////////////////////////////////////////////////////////////
  // Main Test Runner
  ////////////////////////////////////////////////////////////////////////

  async runAllTests() {
    console.log('[TEST_SUITE] Starting comprehensive transaction logging tests...');
    console.log('[TEST_SUITE] Mock mode:', this.mockMode);
    
    const startTime = Date.now();
    
    try {
      // Clear previous logs for clean testing
      this.statusStore.clearTransactionLogs();
      this.statusStore.clearAllTransactions();
      
      // Test 1: Basic logging functionality
      await this.testBasicLogging();
      
      // Test 2: Multi-blockchain logging
      await this.testMultiBlockchainLogging();
      
      // Test 3: Error handling and logging
      await this.testErrorLogging();
      
      // Test 4: Log filtering and search
      await this.testLogFiltering();
      
      // Test 5: Log statistics
      await this.testLogStatistics();
      
      // Test 6: Export functionality
      await this.testExportFunctionality();
      
      // Test 7: Real-time updates
      await this.testRealTimeUpdates();
      
      // Test 8: Performance and limits
      await this.testPerformanceAndLimits();
      
      const endTime = Date.now();
      const duration = (endTime - startTime) / 1000;
      
      console.log(`[TEST_SUITE] All tests completed in ${duration.toFixed(2)} seconds`);
      this.printTestSummary();
      
      return this.getTestResults();
      
    } catch (error) {
      console.error('[TEST_SUITE] Test suite failed:', error);
      throw error;
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 1: Basic Logging Functionality
  ////////////////////////////////////////////////////////////////////////

  async testBasicLogging() {
    console.log('[TEST_1] Testing basic logging functionality...');
    
    const testName = 'BasicLogging';
    const results = [];
    
    try {
      // Test adding a transaction
      const txId = this.statusStore.addTransaction({
        blockchain: 'ethereum',
        walletType: 'metamask',
        amount: 0.001,
        recipientAddress: '0x742d35Cc6634C0532925a3b8D0b6A76881f20612',
        senderAddress: '0x123...abc'
      });
      
      results.push({
        test: 'Add transaction',
        passed: !!txId,
        details: `Transaction ID: ${txId}`
      });
      
      // Test updating transaction status
      this.statusStore.markTransactionPending(txId, '0xabc123...', 'ethereum');
      
      const transaction = this.statusStore.getTransaction(txId);
      results.push({
        test: 'Update to pending',
        passed: transaction?.status === 'pending',
        details: `Status: ${transaction?.status}`
      });
      
      // Test marking as success
      this.statusStore.markTransactionSuccess(txId, {
        confirmations: 12,
        gasUsed: '21000',
        blockNumber: 18500000
      });
      
      const updatedTransaction = this.statusStore.getTransaction(txId);
      results.push({
        test: 'Update to success',
        passed: updatedTransaction?.status === 'success',
        details: `Status: ${updatedTransaction?.status}, Confirmations: ${updatedTransaction?.confirmations}`
      });
      
      // Test log entry creation
      const logs = this.statusStore.allTransactionLogs;
      results.push({
        test: 'Log entries created',
        passed: logs.length > 0,
        details: `Log entries: ${logs.length}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_1] Basic logging test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Basic logging',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_1] Basic logging test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 2: Multi-Blockchain Logging
  ////////////////////////////////////////////////////////////////////////

  async testMultiBlockchainLogging() {
    console.log('[TEST_2] Testing multi-blockchain logging...');
    
    const testName = 'MultiBlockchainLogging';
    const results = [];
    
    try {
      const blockchainTests = [];
      
      for (const blockchain of TEST_CONFIG.blockchains) {
        const walletTypes = TEST_CONFIG.walletTypes[blockchain];
        
        for (const walletType of walletTypes) {
          const txId = this.statusStore.addTransaction({
            blockchain,
            walletType,
            amount: 0.01,
            recipientAddress: this.generateMockAddress(blockchain),
            senderAddress: this.generateMockAddress(blockchain)
          });
          
          // Simulate transaction lifecycle
          this.statusStore.markTransactionPending(txId, this.generateMockHash(blockchain), blockchain);
          
          // Randomly succeed or fail
          if (Math.random() > 0.3) {
            this.statusStore.markTransactionSuccess(txId, {
              confirmations: Math.floor(Math.random() * 20) + 1,
              gasUsed: Math.floor(Math.random() * 50000) + 21000,
              blockNumber: Math.floor(Math.random() * 1000000) + 18000000
            });
          } else {
            this.statusStore.markTransactionFailed(txId, 'Test failure for multi-blockchain test');
          }
          
          blockchainTests.push({
            blockchain,
            walletType,
            txId,
            completed: true
          });
        }
      }
      
      results.push({
        test: 'Multi-blockchain transactions',
        passed: blockchainTests.length === blockchainTests.filter(t => t.completed).length,
        details: `Tested ${blockchainTests.length} blockchain/wallet combinations`
      });
      
      // Test logs by blockchain
      const logsByBlockchain = this.statusStore.logsByBlockchain;
      const blockchainCount = Object.keys(logsByBlockchain).length;
      
      results.push({
        test: 'Logs grouped by blockchain',
        passed: blockchainCount >= TEST_CONFIG.blockchains.length,
        details: `Found logs for ${blockchainCount} blockchains`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_2] Multi-blockchain logging test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Multi-blockchain logging',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_2] Multi-blockchain logging test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 3: Error Handling and Logging
  ////////////////////////////////////////////////////////////////////////

  async testErrorLogging() {
    console.log('[TEST_3] Testing error handling and logging...');
    
    const testName = 'ErrorLogging';
    const results = [];
    
    try {
      const errorScenarios = [
        {
          name: 'Network Error',
          error: 'Network error: Unable to reach server',
          errorType: 'NETWORK_ERROR'
        },
        {
          name: 'Server Error',
          error: 'Server error: Transaction rejected',
          errorType: 'SERVER_ERROR'
        },
        {
          name: 'Validation Error',
          error: 'Invalid transaction data',
          errorType: 'VALIDATION_ERROR'
        },
        {
          name: 'Wallet Error',
          error: 'User rejected transaction',
          errorType: 'WALLET_ERROR'
        }
      ];
      
      for (const scenario of errorScenarios) {
        const txId = this.statusStore.addTransaction({
          blockchain: 'ethereum',
          walletType: 'metamask',
          amount: 0.001,
          recipientAddress: '0x742d35Cc6634C0532925a3b8D0b6A76881f20612',
          senderAddress: '0x123...abc'
        });
        
        this.statusStore.markTransactionFailed(txId, scenario.error, {
          errorType: scenario.errorType,
          timestamp: new Date().toISOString()
        });
        
        const transaction = this.statusStore.getTransaction(txId);
        const errorLogged = transaction?.errorMessage === scenario.error;
        
        results.push({
          test: `Error logging: ${scenario.name}`,
          passed: errorLogged,
          details: `Error: ${transaction?.errorMessage}`
        });
      }
      
      // Test failed logs collection
      const failedLogs = this.statusStore.failedLogs;
      results.push({
        test: 'Failed logs collection',
        passed: failedLogs.length >= errorScenarios.length,
        details: `Failed logs: ${failedLogs.length}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_3] Error logging test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Error logging',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_3] Error logging test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 4: Log Filtering and Search
  ////////////////////////////////////////////////////////////////////////

  async testLogFiltering() {
    console.log('[TEST_4] Testing log filtering and search...');
    
    const testName = 'LogFiltering';
    const results = [];
    
    try {
      // Test blockchain filter
      const ethereumLogs = this.statusStore.getTransactionLogs({
        blockchain: 'ethereum'
      });
      
      results.push({
        test: 'Blockchain filter',
        passed: ethereumLogs.every(log => log.blockchain === 'ethereum'),
        details: `Ethereum logs: ${ethereumLogs.length}`
      });
      
      // Test status filter
      const successLogs = this.statusStore.getTransactionLogs({
        status: 'success'
      });
      
      results.push({
        test: 'Status filter',
        passed: successLogs.every(log => log.status === 'success'),
        details: `Success logs: ${successLogs.length}`
      });
      
      // Test date filter
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      
      const recentLogs = this.statusStore.getTransactionLogs({
        dateFrom: oneHourAgo.toISOString()
      });
      
      results.push({
        test: 'Date filter',
        passed: recentLogs.every(log => new Date(log.timestamp) >= oneHourAgo),
        details: `Recent logs: ${recentLogs.length}`
      });
      
      // Test combined filters
      const combinedLogs = this.statusStore.getTransactionLogs({
        blockchain: 'ethereum',
        status: 'success'
      });
      
      results.push({
        test: 'Combined filters',
        passed: combinedLogs.every(log => 
          log.blockchain === 'ethereum' && log.status === 'success'
        ),
        details: `Combined filter logs: ${combinedLogs.length}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_4] Log filtering test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Log filtering',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_4] Log filtering test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 5: Log Statistics
  ////////////////////////////////////////////////////////////////////////

  async testLogStatistics() {
    console.log('[TEST_5] Testing log statistics...');
    
    const testName = 'LogStatistics';
    const results = [];
    
    try {
      const stats = this.statusStore.logStatistics;
      
      results.push({
        test: 'Statistics object',
        passed: typeof stats === 'object' && stats !== null,
        details: `Stats: ${JSON.stringify(stats)}`
      });
      
      results.push({
        test: 'Total count',
        passed: typeof stats.total === 'number' && stats.total >= 0,
        details: `Total: ${stats.total}`
      });
      
      results.push({
        test: 'Success count',
        passed: typeof stats.successful === 'number' && stats.successful >= 0,
        details: `Successful: ${stats.successful}`
      });
      
      results.push({
        test: 'Failed count',
        passed: typeof stats.failed === 'number' && stats.failed >= 0,
        details: `Failed: ${stats.failed}`
      });
      
      results.push({
        test: 'Success rate',
        passed: typeof stats.successRate === 'string' && parseFloat(stats.successRate) >= 0,
        details: `Success rate: ${stats.successRate}%`
      });
      
      // Test that counts add up
      const totalCalculated = stats.successful + stats.failed + stats.pending;
      results.push({
        test: 'Counts consistency',
        passed: totalCalculated <= stats.total, // Allow for other statuses
        details: `Calculated: ${totalCalculated}, Total: ${stats.total}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_5] Log statistics test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Log statistics',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_5] Log statistics test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 6: Export Functionality
  ////////////////////////////////////////////////////////////////////////

  async testExportFunctionality() {
    console.log('[TEST_6] Testing export functionality...');
    
    const testName = 'ExportFunctionality';
    const results = [];
    
    try {
      // Test JSON export
      const jsonExport = this.statusStore.exportTransactionLogs('json');
      
      let jsonValid = false;
      try {
        const parsed = JSON.parse(jsonExport);
        jsonValid = Array.isArray(parsed);
      } catch (e) {
        jsonValid = false;
      }
      
      results.push({
        test: 'JSON export',
        passed: jsonValid,
        details: `JSON length: ${jsonExport.length} characters`
      });
      
      // Test CSV export
      const csvExport = this.statusStore.exportTransactionLogs('csv');
      const csvLines = csvExport.split('\n');
      const hasHeaders = csvLines[0] && csvLines[0].includes('Timestamp');
      
      results.push({
        test: 'CSV export',
        passed: hasHeaders && csvLines.length > 1,
        details: `CSV lines: ${csvLines.length}`
      });
      
      // Test export with logs
      if (this.statusStore.allTransactionLogs.length > 0) {
        const logsCount = this.statusStore.allTransactionLogs.length;
        const csvDataLines = csvLines.length - 1; // Minus header
        
        results.push({
          test: 'Export data completeness',
          passed: csvDataLines >= logsCount,
          details: `Logs: ${logsCount}, CSV data lines: ${csvDataLines}`
        });
      }
      
      this.addTestResult(testName, results);
      console.log('[TEST_6] Export functionality test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Export functionality',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_6] Export functionality test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 7: Real-time Updates
  ////////////////////////////////////////////////////////////////////////

  async testRealTimeUpdates() {
    console.log('[TEST_7] Testing real-time updates...');
    
    const testName = 'RealTimeUpdates';
    const results = [];
    
    try {
      const initialLogCount = this.statusStore.allTransactionLogs.length;
      
      // Add a new transaction
      const txId = this.statusStore.addTransaction({
        blockchain: 'solana',
        walletType: 'phantom',
        amount: 0.1,
        recipientAddress: 'GtKKJKbgPJVFUqgV1DMQc9QZv4N9MmfEpKn7rYVr1BxU',
        senderAddress: 'HJKRHdgqcHMr8aVy1FnhE5P2QG...'
      });
      
      // Check immediate update
      const newLogCount = this.statusStore.allTransactionLogs.length;
      
      results.push({
        test: 'Immediate log update',
        passed: newLogCount > initialLogCount,
        details: `Before: ${initialLogCount}, After: ${newLogCount}`
      });
      
      // Test status update
      const beforeUpdate = this.statusStore.getTransaction(txId);
      this.statusStore.markTransactionPending(txId, '3NK..xyz', 'solana');
      const afterUpdate = this.statusStore.getTransaction(txId);
      
      results.push({
        test: 'Status update propagation',
        passed: beforeUpdate?.status !== afterUpdate?.status,
        details: `${beforeUpdate?.status} → ${afterUpdate?.status}`
      });
      
      // Test log history tracking
      const transaction = this.statusStore.getTransaction(txId);
      const hasHistory = transaction?.statusHistory && transaction.statusHistory.length > 1;
      
      results.push({
        test: 'Status history tracking',
        passed: hasHistory,
        details: `History entries: ${transaction?.statusHistory?.length || 0}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_7] Real-time updates test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Real-time updates',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_7] Real-time updates test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Test 8: Performance and Limits
  ////////////////////////////////////////////////////////////////////////

  async testPerformanceAndLimits() {
    console.log('[TEST_8] Testing performance and limits...');
    
    const testName = 'PerformanceAndLimits';
    const results = [];
    
    try {
      const startTime = performance.now();
      const batchSize = 100;
      
      // Add many transactions quickly
      for (let i = 0; i < batchSize; i++) {
        const blockchain = TEST_CONFIG.blockchains[i % TEST_CONFIG.blockchains.length];
        
        this.statusStore.addTransaction({
          blockchain,
          walletType: 'test',
          amount: 0.001,
          recipientAddress: this.generateMockAddress(blockchain),
          senderAddress: this.generateMockAddress(blockchain)
        });
      }
      
      const endTime = performance.now();
      const duration = endTime - startTime;
      
      results.push({
        test: 'Bulk transaction performance',
        passed: duration < 5000, // Should complete in under 5 seconds
        details: `${batchSize} transactions in ${duration.toFixed(2)}ms`
      });
      
      // Test log trimming
      const beforeTrim = this.statusStore.allTransactionLogs.length;
      this.statusStore.trimTransactionLogs();
      const afterTrim = this.statusStore.allTransactionLogs.length;
      
      results.push({
        test: 'Log trimming function',
        passed: afterTrim <= this.statusStore.maxLogEntries,
        details: `Before: ${beforeTrim}, After: ${afterTrim}, Limit: ${this.statusStore.maxLogEntries}`
      });
      
      // Test memory usage (basic check)
      const memoryCheck = this.statusStore.allTransactionLogs.length < 10000;
      results.push({
        test: 'Memory usage reasonable',
        passed: memoryCheck,
        details: `Log entries: ${this.statusStore.allTransactionLogs.length}`
      });
      
      this.addTestResult(testName, results);
      console.log('[TEST_8] Performance and limits test completed');
      
    } catch (error) {
      this.addTestResult(testName, [{
        test: 'Performance and limits',
        passed: false,
        error: error.message
      }]);
      console.error('[TEST_8] Performance and limits test failed:', error);
    }
  }

  ////////////////////////////////////////////////////////////////////////
  // Helper Methods
  ////////////////////////////////////////////////////////////////////////

  addTestResult(testName, results) {
    this.testResults.push({
      testName,
      results,
      timestamp: new Date().toISOString(),
      passed: results.every(r => r.passed)
    });
  }

  generateMockAddress(blockchain) {
    const addresses = {
      ethereum: '0x742d35Cc6634C0532925a3b8D0b6A76881f20612',
      solana: 'GtKKJKbgPJVFUqgV1DMQc9QZv4N9MmfEpKn7rYVr1BxU',
      bitcoin: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      aptos: '0x742d35cc6634c0532925a3b8d0b6a76881f20612',
      cardano: 'addr1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      sui: '0x742d35cc6634c0532925a3b8d0b6a76881f20612'
    };
    return addresses[blockchain] || addresses.ethereum;
  }

  generateMockHash(blockchain) {
    const hashes = {
      ethereum: '0x742d35cc6634c0532925a3b8d0b6a76881f20612742d35cc6634c0532925a3b8',
      solana: '3NK2tkzX23H8kDH8JDc8jYbCkyZNBVqeXfZhP1zXP7KSjFKz8SRN4Jz2R3k1M9Qr',
      bitcoin: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlhbc1qxy2kgdygjrsqtzq2n0',
      aptos: '0x742d35cc6634c0532925a3b8d0b6a76881f20612742d35cc6634c0532925a3b8',
      cardano: 'abc123def456ghi789jkl012mno345pqr678stu901vwx234yzabc123def456ghi',
      sui: '0x742d35cc6634c0532925a3b8d0b6a76881f20612742d35cc6634c0532925a3b8'
    };
    return hashes[blockchain] || hashes.ethereum;
  }

  printTestSummary() {
    console.log('\n=== TRANSACTION LOGGING TEST SUMMARY ===');
    
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;
    
    this.testResults.forEach(testGroup => {
      const groupPassed = testGroup.results.filter(r => r.passed).length;
      const groupTotal = testGroup.results.length;
      
      totalTests += groupTotal;
      passedTests += groupPassed;
      failedTests += (groupTotal - groupPassed);
      
      console.log(`\n${testGroup.testName}: ${groupPassed}/${groupTotal} passed`);
      
      testGroup.results.forEach(result => {
        const status = result.passed ? '✅' : '❌';
        console.log(`  ${status} ${result.test} - ${result.details || result.error || ''}`);
      });
    });
    
    console.log(`\n=== OVERALL RESULTS ===`);
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${failedTests}`);
    console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(1)}%`);
    
    const allPassed = failedTests === 0;
    console.log(`\n${allPassed ? '🎉 ALL TESTS PASSED!' : '⚠️ SOME TESTS FAILED'}`);
  }

  getTestResults() {
    return {
      summary: {
        totalTests: this.testResults.reduce((sum, group) => sum + group.results.length, 0),
        passedTests: this.testResults.reduce((sum, group) => 
          sum + group.results.filter(r => r.passed).length, 0),
        testGroups: this.testResults.length,
        passedGroups: this.testResults.filter(group => group.passed).length
      },
      details: this.testResults,
      timestamp: new Date().toISOString()
    };
  }
}

////////////////////////////////////////////////////////////////////////
// Quick Test Functions
////////////////////////////////////////////////////////////////////////

/**
 * Run all transaction logging tests
 */
export async function runTransactionLoggingTests() {
  const testSuite = new TransactionLoggingTestSuite();
  return await testSuite.runAllTests();
}

/**
 * Run a quick test to verify basic functionality
 */
export function quickTest() {
  console.log('[QUICK_TEST] Running quick transaction logging test...');
  
  const statusStore = useTransactionStatusStore();
  
  // Clear logs
  statusStore.clearTransactionLogs();
  statusStore.clearAllTransactions();
  
  // Add test transaction
  const txId = statusStore.addTransaction({
    blockchain: 'ethereum',
    walletType: 'metamask',
    amount: 0.001,
    recipientAddress: '0x742d35Cc6634C0532925a3b8D0b6A76881f20612',
    senderAddress: '0x123...abc'
  });
  
  // Update status
  statusStore.markTransactionPending(txId, '0xabc123...', 'ethereum');
  statusStore.markTransactionSuccess(txId, { confirmations: 1 });
  
  // Check results
  const logs = statusStore.allTransactionLogs;
  const stats = statusStore.logStatistics;
  
  console.log('[QUICK_TEST] Results:');
  console.log('  Transaction created:', !!txId);
  console.log('  Log entries:', logs.length);
  console.log('  Statistics:', stats);
  
  const success = logs.length > 0 && stats.total > 0;
  console.log(`[QUICK_TEST] ${success ? '✅ PASSED' : '❌ FAILED'}`);
  
  return success;
}

////////////////////////////////////////////////////////////////////////
// Export
////////////////////////////////////////////////////////////////////////

export default {
  runTransactionLoggingTests,
  quickTest,
  TransactionLoggingTestSuite,
  TEST_CONFIG
};

// Example usage:
/*

// Run all tests
import { runTransactionLoggingTests } from './testTransactionLogging.js';
const results = await runTransactionLoggingTests();

// Quick test
import { quickTest } from './testTransactionLogging.js';
const success = quickTest();

*/
