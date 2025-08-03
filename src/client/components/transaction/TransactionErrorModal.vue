<!--
  Transaction Error Modal Component
  Displays detailed error information in a modal dialog
-->
<template>
  <Teleport to="body">
    <div v-if="isVisible" class="error-modal-overlay" @click="closeModal">
      <div 
        class="error-modal" 
        :class="`severity-${currentError?.severity}`"
        @click.stop
        role="dialog"
        aria-modal="true"
        :aria-labelledby="modalTitleId"
      >
        <!-- Modal Header -->
        <div class="modal-header">
          <div class="header-content">
            <div class="error-icon">
              {{ currentError?.icon }}
            </div>
            <div class="header-text">
              <h2 :id="modalTitleId" class="modal-title">
                {{ currentError?.title }}
              </h2>
              <div class="error-meta">
                <span class="blockchain-badge">{{ currentError?.blockchain }}</span>
                <span class="error-code">{{ currentError?.errorCode }}</span>
                <span class="error-severity" :class="`severity-${currentError?.severity}`">
                  {{ formatSeverity(currentError?.severity) }}
                </span>
              </div>
            </div>
          </div>
          <button @click="closeModal" class="close-btn" aria-label="Close error details">
            ✕
          </button>
        </div>

        <!-- Modal Body -->
        <div class="modal-body">
          <!-- Error Summary -->
          <div class="error-summary">
            <h3 class="section-title">
              <span class="section-icon">⚠️</span>
              Error Summary
            </h3>
            <div class="summary-content">
              <p class="error-message">{{ currentError?.message }}</p>
              <div v-if="currentError?.actionableAdvice" class="actionable-advice">
                <div class="advice-label">
                  <span class="advice-icon">💡</span>
                  Recommended Action
                </div>
                <p class="advice-text">{{ currentError?.actionableAdvice }}</p>
              </div>
            </div>
          </div>

          <!-- Transaction Details -->
          <div v-if="currentError?.transactionInfo" class="transaction-details">
            <h3 class="section-title">
              <span class="section-icon">📊</span>
              Transaction Details
            </h3>
            <div class="details-grid">
              <div v-if="currentError.transactionInfo.txHash" class="detail-item">
                <label>Transaction Hash</label>
                <div class="hash-container">
                  <code class="hash-value">{{ currentError.transactionInfo.txHash }}</code>
                  <button @click="copyToClipboard(currentError.transactionInfo.txHash)" class="copy-btn">
                    📋
                  </button>
                  <a 
                    v-if="getExplorerUrl(currentError.transactionInfo.txHash, currentError.blockchain)"
                    :href="getExplorerUrl(currentError.transactionInfo.txHash, currentError.blockchain)"
                    target="_blank"
                    class="explorer-link"
                  >
                    🔗 View on Explorer
                  </a>
                </div>
              </div>
              
              <div v-if="currentError.transactionInfo.amount" class="detail-item">
                <label>Amount</label>
                <span class="amount-value">
                  {{ currentError.transactionInfo.amount }} {{ getCurrency(currentError.blockchain) }}
                </span>
              </div>
              
              <div v-if="currentError.transactionInfo.walletType" class="detail-item">
                <label>Wallet Type</label>
                <span class="wallet-value">{{ formatWalletName(currentError.transactionInfo.walletType) }}</span>
              </div>
              
              <div v-if="currentError.transactionInfo.gasUsed" class="detail-item">
                <label>Gas Used</label>
                <span class="gas-value">{{ currentError.transactionInfo.gasUsed }}</span>
              </div>
              
              <div v-if="currentError.transactionInfo.blockNumber" class="detail-item">
                <label>Block Number</label>
                <span class="block-value">{{ currentError.transactionInfo.blockNumber }}</span>
              </div>
              
              <div class="detail-item">
                <label>Timestamp</label>
                <span class="timestamp-value">{{ formatTimestamp(currentError?.timestamp) }}</span>
              </div>
            </div>
          </div>

          <!-- Recovery Instructions -->
          <div v-if="currentError?.recoverySuggestions && currentError.recoverySuggestions.length > 0" class="recovery-section">
            <h3 class="section-title">
              <span class="section-icon">🔧</span>
              How to Fix This Issue
            </h3>
            <div class="recovery-content">
              <ol class="recovery-steps">
                <li v-for="(step, index) in currentError.recoverySuggestions" :key="index" class="recovery-step">
                  <div class="step-number">{{ index + 1 }}</div>
                  <div class="step-content">{{ step }}</div>
                </li>
              </ol>
            </div>
          </div>

          <!-- Error Analysis -->
          <div class="error-analysis">
            <h3 class="section-title">
              <span class="section-icon">🔍</span>
              Error Analysis
            </h3>
            <div class="analysis-content">
              <div class="analysis-grid">
                <div class="analysis-item">
                  <label>Error Category</label>
                  <span class="category-badge" :class="`category-${currentError?.category}`">
                    {{ formatCategory(currentError?.category) }}
                  </span>
                </div>
                <div class="analysis-item">
                  <label>Retryable</label>
                  <span class="retryable-badge" :class="{ 'retryable': currentError?.retryable }">
                    {{ currentError?.retryable ? 'Yes' : 'No' }}
                  </span>
                </div>
                <div class="analysis-item">
                  <label>Wallet Connection</label>
                  <span class="connection-status">
                    {{ isWalletError(currentError) ? 'Issue Detected' : 'Normal' }}
                  </span>
                </div>
              </div>
              
              <div v-if="currentError?.originalData?.error" class="technical-details">
                <details class="technical-toggle">
                  <summary>Technical Details</summary>
                  <div class="technical-content">
                    <h4>Original Error Message:</h4>
                    <pre class="error-trace">{{ currentError.originalData.error }}</pre>
                    
                    <h4>Error Context:</h4>
                    <pre class="error-context">{{ JSON.stringify(getErrorContext(), null, 2) }}</pre>
                  </div>
                </details>
              </div>
            </div>
          </div>

          <!-- Related Resources -->
          <div class="resources-section">
            <h3 class="section-title">
              <span class="section-icon">📚</span>
              Helpful Resources
            </h3>
            <div class="resources-grid">
              <a 
                v-for="resource in getRelatedResources()" 
                :key="resource.title"
                :href="resource.url" 
                target="_blank" 
                class="resource-link"
              >
                <span class="resource-icon">{{ resource.icon }}</span>
                <div class="resource-text">
                  <div class="resource-title">{{ resource.title }}</div>
                  <div class="resource-description">{{ resource.description }}</div>
                </div>
              </a>
            </div>
          </div>
        </div>

        <!-- Modal Footer -->
        <div class="modal-footer">
          <div class="footer-actions">
            <button
              v-if="currentError?.retryable"
              @click="retryTransaction"
              class="action-btn retry-btn"
            >
              <span class="btn-icon">🔄</span>
              Retry Transaction
            </button>
            
            <button
              v-if="isWalletError(currentError)"
              @click="reconnectWallet"
              class="action-btn wallet-btn"
            >
              <span class="btn-icon">👛</span>
              Reconnect Wallet
            </button>
            
            <button
              @click="copyErrorReport"
              class="action-btn copy-btn"
            >
              <span class="btn-icon">📋</span>
              Copy Error Report
            </button>
            
            <button
              @click="reportIssue"
              class="action-btn report-btn"
            >
              <span class="btn-icon">🐛</span>
              Report Issue
            </button>
          </div>
          
          <div class="footer-secondary">
            <button @click="closeModal" class="secondary-btn">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import ChainErrorHandler from '../../scripts/chainErrorHandler.js';
import { getCallbackSystem, CALLBACK_EVENTS } from '../../scripts/transactionCallbackSystem.js';

// Props
const props = defineProps({
  autoShow: {
    type: Boolean,
    default: true
  },
  showOnlyHighSeverity: {
    type: Boolean,
    default: false
  }
});

// Emits
const emit = defineEmits([
  'retry-transaction',
  'reconnect-wallet',
  'report-issue',
  'modal-closed'
]);

// Reactive data
const isVisible = ref(false);
const currentError = ref(null);
const callbackSystem = getCallbackSystem();
const modalTitleId = ref('error-modal-title');

// Computed
const shouldAutoShow = computed(() => {
  if (!props.autoShow || !currentError.value) return false;
  
  if (props.showOnlyHighSeverity) {
    return ['high', 'critical'].includes(currentError.value.severity);
  }
  
  return true;
});

// Lifecycle
onMounted(() => {
  // Register for transaction error callbacks
  callbackSystem.registerCallback('global', handleTransactionError, {
    id: 'error_modal_handler',
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    mode: 'async',
    priority: 3,
    description: 'Shows error modal for failed transactions'
  });

  // Handle escape key
  document.addEventListener('keydown', handleKeydown);
  
  console.log('[ERROR_MODAL] Component mounted and callback registered');
});

onUnmounted(() => {
  // Cleanup
  callbackSystem.unregisterCallback('error_modal_handler');
  document.removeEventListener('keydown', handleKeydown);
  console.log('[ERROR_MODAL] Component unmounted and callback unregistered');
});

// Methods
function handleTransactionError(event, data) {
  console.log('[ERROR_MODAL] Handling transaction error:', data);

  const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error, {
    txHash: data.txHash,
    amount: data.amount,
    walletType: data.walletType
  });

  const notification = ChainErrorHandler.createNotification(errorInfo);
  
  // Enhance notification for modal display
  const modalError = {
    ...notification,
    blockchain: ChainErrorHandler.getChainDisplayName(data.blockchain),
    recoverySuggestions: ChainErrorHandler.getRecoverySuggestions(errorInfo),
    isWalletError: ChainErrorHandler.isWalletConnectionIssue(errorInfo),
    transactionInfo: {
      txHash: data.txHash,
      amount: data.amount,
      walletType: data.walletType,
      gasUsed: data.gasUsed,
      blockNumber: data.blockNumber
    },
    originalData: data
  };

  showError(modalError);
}

function showError(error) {
  currentError.value = error;
  
  if (shouldAutoShow.value) {
    openModal();
  }
}

function openModal() {
  isVisible.value = true;
  nextTick(() => {
    // Focus management for accessibility
    const modal = document.querySelector('.error-modal');
    if (modal) {
      modal.focus();
    }
  });
}

function closeModal() {
  isVisible.value = false;
  currentError.value = null;
  emit('modal-closed');
}

function handleKeydown(event) {
  if (event.key === 'Escape' && isVisible.value) {
    closeModal();
  }
}

function retryTransaction() {
  console.log('[ERROR_MODAL] Retry transaction requested');
  emit('retry-transaction', currentError.value.originalData);
  closeModal();
}

function reconnectWallet() {
  console.log('[ERROR_MODAL] Reconnect wallet requested');
  emit('reconnect-wallet', currentError.value.originalData);
  closeModal();
}

function reportIssue() {
  console.log('[ERROR_MODAL] Report issue requested');
  emit('report-issue', currentError.value);
  closeModal();
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    console.log('[ERROR_MODAL] Text copied to clipboard');
  });
}

function copyErrorReport() {
  const report = generateErrorReport();
  copyToClipboard(report);
}

// Utility functions
function formatSeverity(severity) {
  const severityMap = {
    low: 'Low',
    medium: 'Medium', 
    high: 'High',
    critical: 'Critical'
  };
  return severityMap[severity] || severity;
}

function formatCategory(category) {
  const categoryMap = {
    insufficient_funds: 'Insufficient Funds',
    network_error: 'Network Error',
    validation_error: 'Validation Error',
    wallet_error: 'Wallet Error',
    contract_error: 'Contract Error',
    gas_error: 'Gas Error',
    signature_error: 'Signature Error',
    timeout_error: 'Timeout Error',
    unknown_error: 'Unknown Error'
  };
  return categoryMap[category] || category;
}

function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short'
  });
}

function getCurrency(blockchain) {
  const currencies = {
    ethereum: 'ETH',
    solana: 'SOL',
    bitcoin: 'BTC',
    aptos: 'APT',
    cardano: 'ADA',
    sui: 'SUI'
  };
  return currencies[blockchain.toLowerCase()] || '';
}

function formatWalletName(walletType) {
  const names = {
    metamask: 'MetaMask',
    phantom: 'Phantom',
    coinbase: 'Coinbase',
    trust: 'Trust Wallet',
    petra: 'Petra',
    xverse: 'Xverse',
    lace: 'Lace',
    suiet: 'Suiet'
  };
  return names[walletType?.toLowerCase()] || walletType;
}

function getExplorerUrl(txHash, blockchain) {
  const explorers = {
    ethereum: `https://etherscan.io/tx/${txHash}`,
    solana: `https://explorer.solana.com/tx/${txHash}`,
    bitcoin: `https://blockstream.info/tx/${txHash}`,
    aptos: `https://explorer.aptoslabs.com/txn/${txHash}`,
    cardano: `https://cardanoscan.io/transaction/${txHash}`,
    sui: `https://explorer.sui.io/txblock/${txHash}`
  };
  return explorers[blockchain.toLowerCase()] || null;
}

function isWalletError(error) {
  return error?.isWalletError || error?.category === 'wallet_error';
}

function getErrorContext() {
  return {
    blockchain: currentError.value?.blockchain,
    errorCode: currentError.value?.errorCode,
    category: currentError.value?.category,
    severity: currentError.value?.severity,
    timestamp: currentError.value?.timestamp,
    retryable: currentError.value?.retryable,
    transactionInfo: currentError.value?.transactionInfo
  };
}

function getRelatedResources() {
  const blockchain = currentError.value?.blockchain?.toLowerCase();
  const category = currentError.value?.category;
  
  const resources = [
    {
      title: 'Transaction Troubleshooting Guide',
      description: 'Common issues and solutions',
      icon: '📖',
      url: '#'
    },
    {
      title: `${currentError.value?.blockchain} Documentation`,
      description: 'Official blockchain documentation',
      icon: '📚',
      url: getBlockchainDocsUrl(blockchain)
    },
    {
      title: 'Wallet Connection Help',
      description: 'Wallet setup and connection guide',
      icon: '👛',
      url: '#'
    }
  ];

  // Add category-specific resources
  if (category === 'insufficient_funds') {
    resources.push({
      title: 'How to Add Funds',
      description: 'Guide to adding cryptocurrency to your wallet',
      icon: '💰',
      url: '#'
    });
  } else if (category === 'gas_error') {
    resources.push({
      title: 'Gas Fee Optimization',
      description: 'Tips for setting optimal gas fees',
      icon: '⛽',
      url: '#'
    });
  }

  return resources;
}

function getBlockchainDocsUrl(blockchain) {
  const docsUrls = {
    ethereum: 'https://ethereum.org/en/developers/docs/',
    solana: 'https://docs.solana.com/',
    bitcoin: 'https://developer.bitcoin.org/',
    aptos: 'https://aptos.dev/',
    cardano: 'https://developers.cardano.org/',
    sui: 'https://docs.sui.io/'
  };
  return docsUrls[blockchain] || '#';
}

function generateErrorReport() {
  const error = currentError.value;
  if (!error) return '';

  return `
Transaction Error Report
=======================
Generated: ${new Date().toLocaleString()}

ERROR SUMMARY
${error.title}
${error.message}

TRANSACTION DETAILS
Blockchain: ${error.blockchain}
Error Code: ${error.errorCode}
Category: ${formatCategory(error.category)}
Severity: ${formatSeverity(error.severity)}
Retryable: ${error.retryable ? 'Yes' : 'No'}
Timestamp: ${formatTimestamp(error.timestamp)}

TRANSACTION INFORMATION
${error.transactionInfo?.txHash ? `Hash: ${error.transactionInfo.txHash}` : 'Hash: N/A'}
${error.transactionInfo?.amount ? `Amount: ${error.transactionInfo.amount} ${getCurrency(error.blockchain)}` : 'Amount: N/A'}
${error.transactionInfo?.walletType ? `Wallet: ${formatWalletName(error.transactionInfo.walletType)}` : 'Wallet: N/A'}
${error.transactionInfo?.gasUsed ? `Gas Used: ${error.transactionInfo.gasUsed}` : 'Gas Used: N/A'}
${error.transactionInfo?.blockNumber ? `Block: ${error.transactionInfo.blockNumber}` : 'Block: N/A'}

RECOMMENDED ACTION
${error.actionableAdvice || 'No specific recommendation available'}

RECOVERY STEPS
${error.recoverySuggestions?.map((step, i) => `${i + 1}. ${step}`).join('\n') || 'No recovery steps available'}

TECHNICAL DETAILS
Original Error: ${error.originalData?.error || 'N/A'}
Context: ${JSON.stringify(getErrorContext(), null, 2)}
  `.trim();
}

// Expose methods for external use
defineExpose({
  showError,
  openModal,
  closeModal
});
</script>

<style scoped>
.error-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10000;
  padding: 20px;
  box-sizing: border-box;
}

.error-modal {
  background: white;
  border-radius: 12px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  max-width: 800px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}

.error-modal.severity-critical {
  border: 2px solid #dc3545;
  box-shadow: 0 20px 60px rgba(220, 53, 69, 0.4);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 24px 24px 20px 24px;
  border-bottom: 1px solid #e9ecef;
  background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%);
}

.header-content {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  flex: 1;
}

.error-icon {
  font-size: 32px;
  flex-shrink: 0;
  margin-top: 4px;
}

.header-text {
  flex: 1;
  min-width: 0;
}

.modal-title {
  margin: 0 0 8px 0;
  font-size: 20px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.3;
}

.error-meta {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  align-items: center;
}

.blockchain-badge {
  background: #dc3545;
  color: white;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.error-code {
  font-family: monospace;
  font-size: 11px;
  color: #666;
  background: #f8f9fa;
  padding: 4px 6px;
  border-radius: 3px;
}

.error-severity {
  font-size: 11px;
  font-weight: 600;
  padding: 4px 8px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.error-severity.severity-low {
  background: #d4edda;
  color: #155724;
}

.error-severity.severity-medium {
  background: #fff3cd;
  color: #856404;
}

.error-severity.severity-high {
  background: #f8d7da;
  color: #721c24;
}

.error-severity.severity-critical {
  background: #721c24;
  color: white;
}

.close-btn {
  background: none;
  border: none;
  font-size: 20px;
  color: #999;
  cursor: pointer;
  padding: 8px;
  border-radius: 4px;
  transition: all 0.2s;
  flex-shrink: 0;
}

.close-btn:hover {
  background: #f1f3f4;
  color: #666;
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 16px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.section-icon {
  font-size: 18px;
}

.error-summary {
  background: #f8f9fb;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 20px;
}

.summary-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.error-message {
  margin: 0;
  font-size: 16px;
  color: #333;
  line-height: 1.5;
}

.actionable-advice {
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 6px;
  padding: 16px;
}

.advice-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #856404;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.advice-icon {
  font-size: 16px;
}

.advice-text {
  margin: 0;
  font-size: 14px;
  color: #856404;
  line-height: 1.5;
}

.transaction-details {
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 20px;
}

.details-grid {
  display: grid;
  gap: 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-item label {
  font-size: 12px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.hash-container {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hash-value {
  font-family: monospace;
  font-size: 13px;
  background: #f8f9fa;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid #e9ecef;
  word-break: break-all;
  flex: 1;
  min-width: 200px;
}

.copy-btn {
  background: #6c757d;
  color: white;
  border: none;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  transition: background 0.2s;
}

.copy-btn:hover {
  background: #5a6268;
}

.explorer-link {
  background: #17a2b8;
  color: white;
  text-decoration: none;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  transition: background 0.2s;
}

.explorer-link:hover {
  background: #138496;
}

.amount-value,
.wallet-value,
.gas-value,
.block-value,
.timestamp-value {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.recovery-section {
  background: #e7f3ff;
  border: 1px solid #b3d9ff;
  border-radius: 8px;
  padding: 20px;
}

.recovery-content {
  background: white;
  border-radius: 6px;
  padding: 16px;
}

.recovery-steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.recovery-step {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.step-number {
  background: #007bff;
  color: white;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
  margin-top: 2px;
}

.step-content {
  flex: 1;
  font-size: 14px;
  color: #333;
  line-height: 1.5;
}

.error-analysis {
  background: #f1f3f4;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 20px;
}

.analysis-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.analysis-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.analysis-item {
  background: white;
  padding: 12px;
  border-radius: 6px;
  border: 1px solid #e9ecef;
}

.analysis-item label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
}

.category-badge {
  font-size: 13px;
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 4px;
  text-transform: capitalize;
}

.category-badge.category-insufficient_funds {
  background: #f8d7da;
  color: #721c24;
}

.category-badge.category-network_error {
  background: #d1ecf1;
  color: #0c5460;
}

.category-badge.category-wallet_error {
  background: #e2e3e5;
  color: #383d41;
}

.retryable-badge {
  font-size: 13px;
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 4px;
  background: #f8d7da;
  color: #721c24;
}

.retryable-badge.retryable {
  background: #d4edda;
  color: #155724;
}

.connection-status {
  font-size: 13px;
  font-weight: 500;
  color: #333;
}

.technical-details {
  margin-top: 16px;
}

.technical-toggle {
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  padding: 12px;
}

.technical-toggle summary {
  cursor: pointer;
  font-weight: 600;
  color: #666;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.technical-content {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #e9ecef;
}

.technical-content h4 {
  margin: 0 0 8px 0;
  font-size: 13px;
  font-weight: 600;
  color: #666;
}

.error-trace,
.error-context {
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 4px;
  padding: 12px;
  margin: 0 0 12px 0;
  font-family: monospace;
  font-size: 12px;
  color: #495057;
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.resources-section {
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 20px;
}

.resources-grid {
  display: grid;
  gap: 8px;
}

.resource-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  text-decoration: none;
  color: inherit;
  transition: all 0.2s;
}

.resource-link:hover {
  background: #e9ecef;
  border-color: #dee2e6;
}

.resource-icon {
  font-size: 20px;
  flex-shrink: 0;
}

.resource-text {
  flex: 1;
  min-width: 0;
}

.resource-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 2px;
}

.resource-description {
  font-size: 12px;
  color: #666;
}

.modal-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-top: 1px solid #e9ecef;
  background: #f8f9fa;
}

.footer-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-icon {
  font-size: 16px;
}

.retry-btn {
  background: #28a745;
  color: white;
}

.retry-btn:hover {
  background: #218838;
}

.wallet-btn {
  background: #6f42c1;
  color: white;
}

.wallet-btn:hover {
  background: #5a32a3;
}

.copy-btn {
  background: #6c757d;
  color: white;
}

.copy-btn:hover {
  background: #5a6268;
}

.report-btn {
  background: #fd7e14;
  color: white;
}

.report-btn:hover {
  background: #e8681c;
}

.footer-secondary {
  display: flex;
  gap: 8px;
}

.secondary-btn {
  background: none;
  border: 1px solid #6c757d;
  color: #6c757d;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.secondary-btn:hover {
  background: #6c757d;
  color: white;
}

/* Responsive Design */
@media (max-width: 768px) {
  .error-modal-overlay {
    padding: 10px;
  }

  .error-modal {
    max-height: 95vh;
  }

  .modal-header {
    padding: 20px 20px 16px 20px;
  }

  .modal-body {
    padding: 20px;
  }

  .modal-footer {
    padding: 16px 20px;
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }

  .footer-actions {
    justify-content: center;
  }

  .analysis-grid {
    grid-template-columns: 1fr;
  }

  .hash-container {
    flex-direction: column;
    align-items: stretch;
  }

  .hash-value {
    min-width: auto;
  }
}

@media (max-width: 480px) {
  .modal-header {
    padding: 16px;
  }

  .header-content {
    gap: 12px;
  }

  .error-icon {
    font-size: 28px;
  }

  .modal-title {
    font-size: 18px;
  }

  .modal-body {
    padding: 16px;
    gap: 20px;
  }

  .modal-footer {
    padding: 16px;
  }

  .footer-actions {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
    justify-content: center;
  }
}

/* Accessibility */
.error-modal:focus {
  outline: none;
}

.action-btn:focus,
.close-btn:focus,
.copy-btn:focus,
.secondary-btn:focus {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.resource-link:focus {
  outline: 2px solid #007bff;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .action-btn,
  .close-btn,
  .copy-btn,
  .secondary-btn,
  .resource-link {
    transition: none;
  }
}
</style>
