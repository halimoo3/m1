<!--
  Transaction Error Banner Component
  Displays persistent error banners with chain-specific information
-->
<template>
  <div v-if="visibleErrors.length > 0" class="error-banner-container">
    <TransitionGroup name="banner" tag="div">
      <div
        v-for="error in visibleErrors"
        :key="error.id"
        :class="[
          'error-banner',
          `severity-${error.severity}`,
          `category-${error.category}`,
          { 'banner-minimized': error.minimized }
        ]"
        :style="{ '--severity-color': error.color }"
      >
        <!-- Banner Header -->
        <div class="banner-header" @click="toggleMinimize(error.id)">
          <div class="banner-left">
            <div class="banner-icon">
              {{ error.icon }}
            </div>
            <div class="banner-info">
              <div class="banner-title">
                {{ error.title }}
                <span class="blockchain-tag">{{ error.blockchain }}</span>
              </div>
              <div v-if="!error.minimized" class="banner-subtitle">
                {{ error.message }}
              </div>
            </div>
          </div>
          
          <div class="banner-right">
            <div class="error-meta">
              <span class="error-code">{{ error.errorCode }}</span>
              <span class="error-time">{{ formatTime(error.timestamp) }}</span>
            </div>
            
            <div class="banner-controls">
              <button
                @click.stop="toggleMinimize(error.id)"
                class="control-btn minimize-btn"
                :title="error.minimized ? 'Expand' : 'Minimize'"
              >
                {{ error.minimized ? '▼' : '▲' }}
              </button>
              <button
                @click.stop="dismissError(error.id)"
                class="control-btn close-btn"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        <!-- Banner Content (when expanded) -->
        <div v-if="!error.minimized" class="banner-content">
          <!-- Error Details -->
          <div class="error-details">
            <div class="detail-section">
              <h4 class="section-title">
                <span class="section-icon">⚠️</span>
                Error Details
              </h4>
              <p class="error-description">{{ error.message }}</p>
              
              <div v-if="error.actionableAdvice" class="actionable-advice">
                <div class="advice-header">
                  <span class="advice-icon">💡</span>
                  Recommended Action
                </div>
                <p class="advice-text">{{ error.actionableAdvice }}</p>
              </div>
            </div>

            <!-- Recovery Steps -->
            <div v-if="error.recoverySuggestions && error.recoverySuggestions.length > 0" class="detail-section">
              <h4 class="section-title">
                <span class="section-icon">🔧</span>
                Recovery Steps
              </h4>
              <ol class="recovery-steps">
                <li v-for="(step, index) in error.recoverySuggestions" :key="index" class="recovery-step">
                  {{ step }}
                </li>
              </ol>
            </div>

            <!-- Transaction Information -->
            <div v-if="error.transactionInfo" class="detail-section">
              <h4 class="section-title">
                <span class="section-icon">📊</span>
                Transaction Information
              </h4>
              <div class="transaction-grid">
                <div v-if="error.transactionInfo.txHash" class="info-item">
                  <label>Transaction Hash:</label>
                  <code class="hash-value">{{ truncateHash(error.transactionInfo.txHash) }}</code>
                  <button @click="copyHash(error.transactionInfo.txHash)" class="copy-hash-btn">📋</button>
                </div>
                <div v-if="error.transactionInfo.amount" class="info-item">
                  <label>Amount:</label>
                  <span>{{ error.transactionInfo.amount }} {{ getCurrency(error.blockchain) }}</span>
                </div>
                <div v-if="error.transactionInfo.walletType" class="info-item">
                  <label>Wallet:</label>
                  <span>{{ formatWalletName(error.transactionInfo.walletType) }}</span>
                </div>
                <div v-if="error.transactionInfo.gasUsed" class="info-item">
                  <label>Gas Used:</label>
                  <span>{{ error.transactionInfo.gasUsed }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Banner Actions -->
          <div class="banner-actions">
            <button
              v-if="error.retryable"
              @click="retryTransaction(error)"
              class="action-btn retry-btn"
            >
              <span class="btn-icon">🔄</span>
              Retry Transaction
            </button>
            
            <button
              v-if="isWalletError(error)"
              @click="reconnectWallet(error)"
              class="action-btn wallet-btn"
            >
              <span class="btn-icon">👛</span>
              Reconnect Wallet
            </button>
            
            <button
              @click="openErrorDetails(error)"
              class="action-btn details-btn"
            >
              <span class="btn-icon">🔍</span>
              View Details
            </button>
            
            <button
              @click="copyErrorReport(error)"
              class="action-btn copy-btn"
            >
              <span class="btn-icon">📋</span>
              Copy Error Report
            </button>
            
            <button
              @click="reportIssue(error)"
              class="action-btn report-btn"
            >
              <span class="btn-icon">🐛</span>
              Report Issue
            </button>
          </div>
        </div>

        <!-- Banner Progress Bar (for auto-dismiss) -->
        <div
          v-if="error.autoDismiss && error.dismissTime > 0"
          class="auto-dismiss-progress"
          :style="{ 
            animationDuration: `${error.dismissTime}ms`,
            animationPlayState: error.minimized ? 'paused' : 'running'
          }"
        ></div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import ChainErrorHandler from '../../scripts/chainErrorHandler.js';
import { getCallbackSystem, CALLBACK_EVENTS } from '../../scripts/transactionCallbackSystem.js';

// Props
const props = defineProps({
  maxErrors: {
    type: Number,
    default: 3
  },
  persistentErrors: {
    type: Boolean,
    default: true
  },
  autoDismissTime: {
    type: Number,
    default: 0 // 0 means no auto-dismiss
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
  'view-details',
  'report-issue',
  'error-dismissed'
]);

// Reactive data
const errors = ref([]);
const callbackSystem = getCallbackSystem();

// Computed
const visibleErrors = computed(() => {
  let filteredErrors = [...errors.value];
  
  // Filter by severity if needed
  if (props.showOnlyHighSeverity) {
    filteredErrors = filteredErrors.filter(error => 
      ['high', 'critical'].includes(error.severity)
    );
  }
  
  // Limit number of errors
  return filteredErrors.slice(0, props.maxErrors);
});

// Lifecycle
onMounted(() => {
  // Register for transaction error callbacks
  callbackSystem.registerCallback('global', handleTransactionError, {
    id: 'error_banner_handler',
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    mode: 'async',
    priority: 2,
    description: 'Shows error banners for failed transactions'
  });

  console.log('[ERROR_BANNER] Component mounted and callback registered');
});

onUnmounted(() => {
  // Cleanup callback
  callbackSystem.unregisterCallback('error_banner_handler');
  console.log('[ERROR_BANNER] Component unmounted and callback unregistered');
});

// Methods
function handleTransactionError(event, data) {
  console.log('[ERROR_BANNER] Handling transaction error:', data);

  const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error, {
    txHash: data.txHash,
    amount: data.amount,
    walletType: data.walletType
  });

  const notification = ChainErrorHandler.createNotification(errorInfo);
  
  // Enhance notification for banner display
  const bannerError = {
    ...notification,
    id: `banner_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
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
    originalData: data,
    minimized: false,
    autoDismiss: props.autoDismissTime > 0,
    dismissTime: props.autoDismissTime
  };

  addError(bannerError);
}

function addError(error) {
  // Add to errors array
  errors.value.unshift(error);

  console.log('[ERROR_BANNER] Added error:', error.id);

  // Auto-dismiss if configured
  if (error.autoDismiss && error.dismissTime > 0) {
    setTimeout(() => {
      dismissError(error.id);
    }, error.dismissTime);
  }
}

function dismissError(errorId) {
  const index = errors.value.findIndex(e => e.id === errorId);
  if (index !== -1) {
    const error = errors.value[index];
    errors.value.splice(index, 1);
    
    console.log('[ERROR_BANNER] Dismissed error:', errorId);
    emit('error-dismissed', error);
  }
}

function toggleMinimize(errorId) {
  const error = errors.value.find(e => e.id === errorId);
  if (error) {
    error.minimized = !error.minimized;
  }
}

function retryTransaction(error) {
  console.log('[ERROR_BANNER] Retry transaction requested for:', error.id);
  emit('retry-transaction', error.originalData);
}

function reconnectWallet(error) {
  console.log('[ERROR_BANNER] Reconnect wallet requested for:', error.id);
  emit('reconnect-wallet', error.originalData);
}

function openErrorDetails(error) {
  console.log('[ERROR_BANNER] View details requested for:', error.id);
  emit('view-details', error);
}

function copyErrorReport(error) {
  const report = generateErrorReport(error);
  
  navigator.clipboard.writeText(report).then(() => {
    console.log('[ERROR_BANNER] Error report copied to clipboard');
  }).catch(err => {
    console.error('[ERROR_BANNER] Failed to copy error report:', err);
  });
}

function reportIssue(error) {
  console.log('[ERROR_BANNER] Report issue requested for:', error.id);
  emit('report-issue', error);
}

function copyHash(hash) {
  navigator.clipboard.writeText(hash).then(() => {
    console.log('[ERROR_BANNER] Transaction hash copied to clipboard');
  });
}

function isWalletError(error) {
  return error.isWalletError || error.category === 'wallet_error';
}

// Utility functions
function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString();
}

function truncateHash(hash) {
  if (!hash) return '';
  return `${hash.substring(0, 10)}...${hash.substring(hash.length - 6)}`;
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

function generateErrorReport(error) {
  return `
Transaction Error Report
=======================
Timestamp: ${new Date(error.timestamp).toLocaleString()}
Blockchain: ${error.blockchain}
Error Code: ${error.errorCode}
Category: ${error.category}
Severity: ${error.severity}

Error Message:
${error.message}

Actionable Advice:
${error.actionableAdvice}

Transaction Information:
- Hash: ${error.transactionInfo?.txHash || 'N/A'}
- Amount: ${error.transactionInfo?.amount || 'N/A'} ${getCurrency(error.blockchain)}
- Wallet: ${formatWalletName(error.transactionInfo?.walletType) || 'N/A'}
- Gas Used: ${error.transactionInfo?.gasUsed || 'N/A'}

Recovery Suggestions:
${error.recoverySuggestions?.map((s, i) => `${i + 1}. ${s}`).join('\n') || 'None provided'}

Original Error:
${error.originalData?.error || 'N/A'}
  `.trim();
}

// Expose methods for external use
defineExpose({
  addError,
  dismissError,
  clearAllErrors: () => {
    errors.value = [];
  }
});
</script>

<style scoped>
.error-banner-container {
  position: relative;
  z-index: 1000;
  margin-bottom: 20px;
}

.error-banner {
  background: white;
  border: 1px solid #e9ecef;
  border-left: 4px solid var(--severity-color, #dc3545);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  margin-bottom: 12px;
  overflow: hidden;
  position: relative;
}

.error-banner.severity-critical {
  border-left-width: 6px;
  box-shadow: 0 4px 16px rgba(220, 53, 69, 0.15);
}

.error-banner.banner-minimized .banner-header {
  cursor: pointer;
}

.banner-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  background: linear-gradient(90deg, rgba(var(--severity-color), 0.05) 0%, transparent 100%);
  border-bottom: 1px solid #f1f3f4;
}

.banner-minimized .banner-header {
  border-bottom: none;
  background: linear-gradient(90deg, rgba(var(--severity-color), 0.03) 0%, transparent 100%);
}

.banner-left {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.banner-icon {
  font-size: 24px;
  margin-right: 16px;
  flex-shrink: 0;
}

.banner-info {
  flex: 1;
  min-width: 0;
}

.banner-title {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  margin-bottom: 4px;
}

.blockchain-tag {
  background: var(--severity-color, #dc3545);
  color: white;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 12px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.banner-subtitle {
  font-size: 14px;
  color: #666;
  line-height: 1.4;
  margin-top: 4px;
}

.banner-right {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

.error-meta {
  text-align: right;
  font-size: 12px;
}

.error-code {
  display: block;
  font-family: monospace;
  color: #666;
  background: #f8f9fa;
  padding: 2px 6px;
  border-radius: 3px;
  margin-bottom: 2px;
}

.error-time {
  color: #999;
}

.banner-controls {
  display: flex;
  gap: 4px;
}

.control-btn {
  background: none;
  border: 1px solid #ddd;
  border-radius: 4px;
  padding: 6px 8px;
  cursor: pointer;
  font-size: 12px;
  color: #666;
  transition: all 0.2s;
}

.control-btn:hover {
  background: #f8f9fa;
  border-color: #ccc;
  color: #333;
}

.banner-content {
  padding: 20px;
}

.error-details {
  display: grid;
  gap: 24px;
}

.detail-section {
  background: #f8f9fb;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  padding: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #495057;
}

.section-icon {
  font-size: 16px;
}

.error-description {
  margin: 0 0 12px 0;
  color: #333;
  font-size: 14px;
  line-height: 1.5;
}

.actionable-advice {
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 4px;
  padding: 12px;
  margin-top: 12px;
}

.advice-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #856404;
  margin-bottom: 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.advice-icon {
  font-size: 14px;
}

.advice-text {
  margin: 0;
  font-size: 13px;
  color: #856404;
  line-height: 1.4;
}

.recovery-steps {
  margin: 0;
  padding-left: 20px;
  color: #495057;
}

.recovery-step {
  margin-bottom: 8px;
  font-size: 14px;
  line-height: 1.4;
}

.transaction-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 4px;
}

.info-item label {
  font-size: 12px;
  font-weight: 600;
  color: #666;
  min-width: 0;
  flex-shrink: 0;
}

.hash-value {
  font-family: monospace;
  font-size: 12px;
  background: #f8f9fa;
  padding: 2px 4px;
  border-radius: 3px;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.copy-hash-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  padding: 2px;
  border-radius: 3px;
  color: #666;
}

.copy-hash-btn:hover {
  background: #f1f3f4;
}

.banner-actions {
  display: flex;
  gap: 8px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid #e9ecef;
  flex-wrap: wrap;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-icon {
  font-size: 14px;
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

.details-btn {
  background: #17a2b8;
  color: white;
}

.details-btn:hover {
  background: #138496;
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

.auto-dismiss-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: var(--severity-color, #dc3545);
  opacity: 0.7;
  animation: progress-shrink linear;
  transform-origin: left;
}

@keyframes progress-shrink {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

/* Banner Transitions */
.banner-enter-active,
.banner-leave-active {
  transition: all 0.3s ease;
}

.banner-enter-from {
  opacity: 0;
  transform: translateY(-20px);
}

.banner-leave-to {
  opacity: 0;
  transform: translateY(-20px);
  margin-bottom: 0;
  padding: 0;
  height: 0;
  overflow: hidden;
}

.banner-move {
  transition: transform 0.3s ease;
}

/* Responsive Design */
@media (max-width: 768px) {
  .banner-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .banner-right {
    align-self: stretch;
    justify-content: space-between;
  }

  .transaction-grid {
    grid-template-columns: 1fr;
  }

  .banner-actions {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .banner-header {
    padding: 12px 16px;
  }

  .banner-content {
    padding: 16px;
  }

  .detail-section {
    padding: 12px;
  }

  .info-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}

/* Accessibility */
.error-banner:focus-within {
  outline: 2px solid var(--severity-color, #dc3545);
  outline-offset: 2px;
}

.action-btn:focus,
.control-btn:focus {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .banner-enter-active,
  .banner-leave-active,
  .banner-move {
    transition: none;
  }

  .auto-dismiss-progress {
    animation: none;
  }
}
</style>
