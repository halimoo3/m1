<!--
  Transaction Error Manager Component
  Comprehensive integration of all error handling and callback systems
-->
<template>
  <div class="transaction-error-manager">
    <!-- Error Toast Notifications -->
    <TransactionErrorToast
      :position="toastPosition"
      :max-notifications="maxToastNotifications"
      :show-recovery-suggestions="showRecoverySuggestions"
      @retry-transaction="handleRetryTransaction"
      @reconnect-wallet="handleReconnectWallet"
      @view-logs="handleViewLogs"
      @notification-dismissed="handleToastDismissed"
    />

    <!-- Error Banners -->
    <TransactionErrorBanner
      :max-errors="maxBannerErrors"
      :persistent-errors="persistentBanners"
      :auto-dismiss-time="bannerAutoDismissTime"
      :show-only-high-severity="showOnlyHighSeverityBanners"
      @retry-transaction="handleRetryTransaction"
      @reconnect-wallet="handleReconnectWallet"
      @view-details="handleViewErrorDetails"
      @report-issue="handleReportIssue"
      @error-dismissed="handleBannerDismissed"
    />

    <!-- Error Modal -->
    <TransactionErrorModal
      ref="errorModal"
      :auto-show="autoShowModal"
      :show-only-high-severity="showOnlyHighSeverityModal"
      @retry-transaction="handleRetryTransaction"
      @reconnect-wallet="handleReconnectWallet"
      @report-issue="handleReportIssue"
      @modal-closed="handleModalClosed"
    />

    <!-- Connection Status Indicator -->
    <div v-if="showConnectionStatus" class="connection-status-bar" :class="connectionStatusClass">
      <div class="status-content">
        <span class="status-icon">{{ connectionStatusIcon }}</span>
        <span class="status-text">{{ connectionStatusText }}</span>
        <button 
          v-if="!isConnected" 
          @click="attemptReconnection" 
          class="reconnect-btn"
        >
          Reconnect
        </button>
      </div>
    </div>

    <!-- Error Statistics (Debug Mode) -->
    <div v-if="debugMode" class="error-debug-panel">
      <h4>Error Management Debug Panel</h4>
      <div class="debug-stats">
        <div class="stat-item">
          <label>Total Errors:</label>
          <span>{{ errorStatistics.totalErrors }}</span>
        </div>
        <div class="stat-item">
          <label>Active Callbacks:</label>
          <span>{{ callbackStatistics.totalCallbacks }}</span>
        </div>
        <div class="stat-item">
          <label>Connection Status:</label>
          <span :class="connectionStatusClass">{{ connectionStatusText }}</span>
        </div>
        <div class="stat-item">
          <label>Last Error:</label>
          <span>{{ lastErrorTime }}</span>
        </div>
      </div>
      <div class="debug-actions">
        <button @click="testErrorHandling" class="debug-btn">Test Error</button>
        <button @click="clearAllErrors" class="debug-btn">Clear All</button>
        <button @click="exportErrorReport" class="debug-btn">Export Report</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';
import { useGlobalStore } from '../../stores/global.js';
import { getCallbackSystem, CALLBACK_EVENTS } from '../../scripts/transactionCallbackSystem.js';
import { executeUnifiedTransaction } from '../../scripts/unifiedTransactionClient.js';
import ChainErrorHandler from '../../scripts/chainErrorHandler.js';

// Import error components
import TransactionErrorToast from './TransactionErrorToast.vue';
import TransactionErrorBanner from './TransactionErrorBanner.vue';
import TransactionErrorModal from './TransactionErrorModal.vue';

// Props
const props = defineProps({
  // Toast configuration
  toastPosition: {
    type: String,
    default: 'top-right'
  },
  maxToastNotifications: {
    type: Number,
    default: 3
  },
  
  // Banner configuration
  maxBannerErrors: {
    type: Number,
    default: 2
  },
  persistentBanners: {
    type: Boolean,
    default: true
  },
  bannerAutoDismissTime: {
    type: Number,
    default: 0 // No auto-dismiss by default
  },
  showOnlyHighSeverityBanners: {
    type: Boolean,
    default: false
  },
  
  // Modal configuration
  autoShowModal: {
    type: Boolean,
    default: false // Manual control by default
  },
  showOnlyHighSeverityModal: {
    type: Boolean,
    default: true
  },
  
  // General configuration
  showRecoverySuggestions: {
    type: Boolean,
    default: true
  },
  showConnectionStatus: {
    type: Boolean,
    default: true
  },
  debugMode: {
    type: Boolean,
    default: false
  },
  
  // Error handling behavior
  enableAutoRetry: {
    type: Boolean,
    default: false
  },
  maxAutoRetries: {
    type: Number,
    default: 3
  },
  retryDelay: {
    type: Number,
    default: 2000
  }
});

// Emits
const emit = defineEmits([
  'error-handled',
  'retry-attempted',
  'wallet-reconnection-requested',
  'error-report-requested',
  'connection-status-changed'
]);

// Reactive data
const statusStore = useTransactionStatusStore();
const globalStore = useGlobalStore();
const callbackSystem = getCallbackSystem();
const errorModal = ref(null);

const isConnected = ref(true);
const lastErrorTime = ref(null);
const errorCount = ref(0);
const retryAttempts = ref(new Map());

// Computed properties
const connectionStatusClass = computed(() => ({
  'status-connected': isConnected.value,
  'status-disconnected': !isConnected.value
}));

const connectionStatusIcon = computed(() => {
  return isConnected.value ? '🟢' : '🔴';
});

const connectionStatusText = computed(() => {
  return isConnected.value ? 'Connected' : 'Connection Issues';
});

const errorStatistics = computed(() => ({
  totalErrors: errorCount.value,
  activeErrors: statusStore.failedLogs.length,
  lastErrorTime: lastErrorTime.value
}));

const callbackStatistics = computed(() => {
  return callbackSystem.getStatistics();
});

// Lifecycle
onMounted(() => {
  console.log('[ERROR_MANAGER] Initializing transaction error management system');
  
  // Initialize callback system
  initializeCallbackSystem();
  
  // Setup connection monitoring
  setupConnectionMonitoring();
  
  // Setup error monitoring
  setupErrorMonitoring();
  
  console.log('[ERROR_MANAGER] Error management system initialized');
});

onUnmounted(() => {
  // Cleanup
  callbackSystem.unregisterCallback('error_manager_global');
  callbackSystem.unregisterCallback('error_manager_connection');
  
  console.log('[ERROR_MANAGER] Error management system cleaned up');
});

// Watch for connection status changes
watch(isConnected, (newStatus) => {
  emit('connection-status-changed', newStatus);
});

// Methods
function initializeCallbackSystem() {
  // Register global error callback
  callbackSystem.registerCallback('global', handleGlobalError, {
    id: 'error_manager_global',
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    mode: 'async',
    priority: 0, // Highest priority
    description: 'Global error manager for transaction failures'
  });
  
  // Register connection status callback
  callbackSystem.registerCallback('global', handleConnectionStatus, {
    id: 'error_manager_connection',
    events: Object.values(CALLBACK_EVENTS),
    mode: 'async',
    priority: 10,
    description: 'Connection status monitoring'
  });
}

function setupConnectionMonitoring() {
  // Monitor WebSocket connection
  if (statusStore.isConnected !== undefined) {
    watch(() => statusStore.isConnected, (connected) => {
      isConnected.value = connected;
    }, { immediate: true });
  }
  
  // Monitor for network errors
  window.addEventListener('online', () => {
    isConnected.value = true;
    console.log('[ERROR_MANAGER] Network connection restored');
  });
  
  window.addEventListener('offline', () => {
    isConnected.value = false;
    console.log('[ERROR_MANAGER] Network connection lost');
  });
}

function setupErrorMonitoring() {
  // Monitor transaction failures
  watch(() => statusStore.failedLogs.length, (newCount, oldCount) => {
    if (newCount > oldCount) {
      errorCount.value++;
      lastErrorTime.value = new Date().toISOString();
    }
  });
}

async function handleGlobalError(event, data) {
  console.log('[ERROR_MANAGER] Handling global error:', data);
  
  errorCount.value++;
  lastErrorTime.value = new Date().toISOString();
  
  // Analyze error
  const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error, {
    txHash: data.txHash,
    amount: data.amount,
    walletType: data.walletType
  });
  
  // Emit error handled event
  emit('error-handled', {
    errorInfo,
    originalData: data,
    timestamp: lastErrorTime.value
  });
  
  // Auto-retry logic if enabled
  if (props.enableAutoRetry && errorInfo.retryable) {
    await attemptAutoRetry(data, errorInfo);
  }
}

function handleConnectionStatus(event, data) {
  // Update connection status based on callback events
  if (event === CALLBACK_EVENTS.TRANSACTION_FAILED) {
    const error = data.error?.toLowerCase() || '';
    if (error.includes('network') || error.includes('connection') || error.includes('timeout')) {
      isConnected.value = false;
    }
  } else if (event === CALLBACK_EVENTS.TRANSACTION_SUCCESS) {
    isConnected.value = true;
  }
}

async function attemptAutoRetry(originalData, errorInfo) {
  const retryKey = originalData.trackingId || `${originalData.blockchain}_${Date.now()}`;
  const currentAttempts = retryAttempts.value.get(retryKey) || 0;
  
  if (currentAttempts >= props.maxAutoRetries) {
    console.log(`[ERROR_MANAGER] Max retry attempts reached for ${retryKey}`);
    return;
  }
  
  console.log(`[ERROR_MANAGER] Auto-retry attempt ${currentAttempts + 1} for ${retryKey}`);
  
  // Update retry count
  retryAttempts.value.set(retryKey, currentAttempts + 1);
  
  // Wait before retrying
  await new Promise(resolve => setTimeout(resolve, props.retryDelay));
  
  try {
    // Attempt to retry the transaction
    const result = await executeUnifiedTransaction({
      amount: originalData.amount,
      transactionData: originalData.transactionData || {},
      recipientAddress: originalData.recipientAddress
    });
    
    console.log(`[ERROR_MANAGER] Auto-retry successful for ${retryKey}:`, result);
    
    // Clear retry count on success
    retryAttempts.value.delete(retryKey);
    
  } catch (retryError) {
    console.error(`[ERROR_MANAGER] Auto-retry failed for ${retryKey}:`, retryError);
    
    // Check if we should try again
    if (currentAttempts + 1 < props.maxAutoRetries) {
      await attemptAutoRetry(originalData, errorInfo);
    }
  }
}

// Event handlers
function handleRetryTransaction(transactionData) {
  console.log('[ERROR_MANAGER] Manual retry requested:', transactionData);
  
  emit('retry-attempted', transactionData);
  
  // Implement retry logic
  executeUnifiedTransaction({
    amount: transactionData.amount,
    transactionData: transactionData.transactionData || {},
    recipientAddress: transactionData.recipientAddress
  }).then(result => {
    console.log('[ERROR_MANAGER] Manual retry successful:', result);
  }).catch(error => {
    console.error('[ERROR_MANAGER] Manual retry failed:', error);
  });
}

function handleReconnectWallet(transactionData) {
  console.log('[ERROR_MANAGER] Wallet reconnection requested:', transactionData);
  
  emit('wallet-reconnection-requested', {
    blockchain: transactionData.blockchain,
    walletType: transactionData.walletType,
    userAddress: transactionData.senderAddress
  });
  
  // Could trigger wallet connection modal or redirect
}

function handleViewLogs() {
  console.log('[ERROR_MANAGER] View logs requested');
  
  // Could open transaction log table or navigate to logs page
  // This would typically be handled by the parent component
}

function handleViewErrorDetails(error) {
  console.log('[ERROR_MANAGER] View error details requested:', error);
  
  // Show detailed error in modal
  if (errorModal.value) {
    errorModal.value.showError(error);
  }
}

function handleReportIssue(errorData) {
  console.log('[ERROR_MANAGER] Issue report requested:', errorData);
  
  emit('error-report-requested', {
    errorData,
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    blockchain: errorData.blockchain,
    errorCode: errorData.errorCode
  });
  
  // Could open support form or send to error tracking service
}

function handleToastDismissed(notification) {
  console.log('[ERROR_MANAGER] Toast notification dismissed:', notification.id);
}

function handleBannerDismissed(error) {
  console.log('[ERROR_MANAGER] Error banner dismissed:', error.id);
}

function handleModalClosed() {
  console.log('[ERROR_MANAGER] Error modal closed');
}

function attemptReconnection() {
  console.log('[ERROR_MANAGER] Attempting reconnection...');
  
  // Force refresh connection status
  statusStore.initializeWebSocketTracking();
  
  // Test with a simple API call
  fetch('/api/status')
    .then(() => {
      isConnected.value = true;
      console.log('[ERROR_MANAGER] Reconnection successful');
    })
    .catch(() => {
      console.error('[ERROR_MANAGER] Reconnection failed');
    });
}

// Debug methods
function testErrorHandling() {
  console.log('[ERROR_MANAGER] Testing error handling...');
  
  const testError = {
    blockchain: 'ethereum',
    walletType: 'metamask',
    amount: 0.001,
    error: 'Test error for demonstration',
    txHash: '0x1234567890abcdef',
    timestamp: new Date().toISOString()
  };
  
  handleGlobalError(CALLBACK_EVENTS.TRANSACTION_FAILED, testError);
}

function clearAllErrors() {
  console.log('[ERROR_MANAGER] Clearing all errors...');
  
  statusStore.clearTransactionLogs();
  errorCount.value = 0;
  lastErrorTime.value = null;
  retryAttempts.value.clear();
}

function exportErrorReport() {
  console.log('[ERROR_MANAGER] Exporting error report...');
  
  const report = {
    timestamp: new Date().toISOString(),
    errorStatistics: errorStatistics.value,
    callbackStatistics: callbackStatistics.value,
    connectionStatus: {
      isConnected: isConnected.value,
      lastErrorTime: lastErrorTime.value
    },
    recentErrors: statusStore.failedLogs.slice(0, 10),
    retryAttempts: Object.fromEntries(retryAttempts.value),
    systemInfo: {
      userAgent: navigator.userAgent,
      language: navigator.language,
      platform: navigator.platform
    }
  };
  
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `error-report-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// Expose methods for external use
defineExpose({
  handleRetryTransaction,
  handleReconnectWallet,
  testErrorHandling,
  clearAllErrors,
  exportErrorReport,
  showErrorDetails: handleViewErrorDetails
});
</script>

<style scoped>
.transaction-error-manager {
  position: relative;
  z-index: 1000;
}

.connection-status-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 9999;
  padding: 8px 16px;
  transition: all 0.3s ease;
}

.connection-status-bar.status-connected {
  background: #d4edda;
  border-bottom: 2px solid #c3e6cb;
  color: #155724;
  display: none; /* Hide when connected */
}

.connection-status-bar.status-disconnected {
  background: #f8d7da;
  border-bottom: 2px solid #f5c6cb;
  color: #721c24;
  animation: pulse-error 2s ease-in-out infinite;
}

@keyframes pulse-error {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.8; }
}

.status-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
}

.status-icon {
  font-size: 16px;
}

.reconnect-btn {
  background: #dc3545;
  color: white;
  border: none;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.reconnect-btn:hover {
  background: #c82333;
}

.error-debug-panel {
  position: fixed;
  bottom: 20px;
  right: 20px;
  background: white;
  border: 2px solid #e9ecef;
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  min-width: 300px;
  z-index: 9998;
}

.error-debug-panel h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  color: #333;
  border-bottom: 1px solid #e9ecef;
  padding-bottom: 8px;
}

.debug-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
}

.stat-item label {
  color: #666;
  font-weight: 500;
}

.stat-item span {
  color: #333;
  font-weight: 600;
}

.stat-item span.status-connected {
  color: #28a745;
}

.stat-item span.status-disconnected {
  color: #dc3545;
}

.debug-actions {
  display: flex;
  gap: 6px;
}

.debug-btn {
  background: #6c757d;
  color: white;
  border: none;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  transition: background 0.2s;
}

.debug-btn:hover {
  background: #5a6268;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .error-debug-panel {
    bottom: 10px;
    right: 10px;
    left: 10px;
    min-width: auto;
  }
  
  .debug-actions {
    flex-direction: column;
  }
  
  .debug-btn {
    width: 100%;
  }
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .connection-status-bar {
    transition: none;
  }
  
  .connection-status-bar.status-disconnected {
    animation: none;
  }
}
</style>
