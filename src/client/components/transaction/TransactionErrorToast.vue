<!--
  Transaction Error Toast Component
  Displays chain-specific error notifications with actionable advice
-->
<template>
  <Teleport to="body">
    <div class="toast-container" :class="`position-${position}`">
      <TransitionGroup name="toast" tag="div">
        <div
          v-for="notification in visibleNotifications"
          :key="notification.id"
          :class="[
            'error-toast',
            `severity-${notification.severity}`,
            `category-${notification.category}`
          ]"
          :style="{ '--severity-color': notification.color }"
        >
          <!-- Toast Header -->
          <div class="toast-header">
            <div class="toast-icon">
              {{ notification.icon }}
            </div>
            <div class="toast-title-section">
              <h4 class="toast-title">{{ notification.title }}</h4>
              <div class="toast-meta">
                <span class="blockchain-badge">{{ notification.blockchain }}</span>
                <span class="error-code">{{ notification.errorCode }}</span>
              </div>
            </div>
            <button @click="dismissNotification(notification.id)" class="toast-close">
              ✕
            </button>
          </div>

          <!-- Toast Body -->
          <div class="toast-body">
            <p class="error-message">{{ notification.message }}</p>
            
            <div v-if="notification.action" class="action-advice">
              <div class="advice-label">
                <span class="advice-icon">💡</span>
                How to fix:
              </div>
              <p class="advice-text">{{ notification.action }}</p>
            </div>

            <!-- Recovery Suggestions -->
            <div v-if="showRecoverySuggestions && notification.recoverySuggestions" class="recovery-suggestions">
              <div class="suggestions-label">
                <span class="suggestions-icon">🔧</span>
                Try these solutions:
              </div>
              <ul class="suggestions-list">
                <li v-for="suggestion in notification.recoverySuggestions" :key="suggestion">
                  {{ suggestion }}
                </li>
              </ul>
            </div>
          </div>

          <!-- Toast Actions -->
          <div class="toast-actions">
            <button
              v-if="notification.retryable"
              @click="retryTransaction(notification)"
              class="action-btn retry-btn"
            >
              🔄 Retry Transaction
            </button>
            
            <button
              v-if="isWalletError(notification)"
              @click="reconnectWallet(notification)"
              class="action-btn wallet-btn"
            >
              👛 Reconnect Wallet
            </button>
            
            <button
              @click="copyErrorDetails(notification)"
              class="action-btn copy-btn"
            >
              📋 Copy Details
            </button>
            
            <button
              @click="viewTransactionLogs"
              class="action-btn logs-btn"
            >
              📊 View Logs
            </button>
          </div>

          <!-- Auto-hide progress bar -->
          <div
            v-if="notification.autoHide && notification.duration > 0"
            class="auto-hide-progress"
            :style="{ animationDuration: `${notification.duration}ms` }"
          ></div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import ChainErrorHandler from '../../scripts/chainErrorHandler.js';
import { getCallbackSystem, CALLBACK_EVENTS } from '../../scripts/transactionCallbackSystem.js';

// Props
const props = defineProps({
  position: {
    type: String,
    default: 'top-right',
    validator: value => ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'top-center', 'bottom-center'].includes(value)
  },
  maxNotifications: {
    type: Number,
    default: 5
  },
  showRecoverySuggestions: {
    type: Boolean,
    default: true
  },
  autoHideSuccess: {
    type: Boolean,
    default: true
  },
  defaultDuration: {
    type: Number,
    default: 5000
  }
});

// Emits
const emit = defineEmits(['retry-transaction', 'reconnect-wallet', 'view-logs', 'notification-dismissed']);

// Reactive data
const notifications = ref([]);
const callbackSystem = getCallbackSystem();

// Computed
const visibleNotifications = computed(() => {
  return notifications.value.slice(0, props.maxNotifications);
});

// Lifecycle
onMounted(() => {
  // Register for transaction error callbacks
  callbackSystem.registerCallback('global', handleTransactionError, {
    id: 'error_toast_handler',
    events: [CALLBACK_EVENTS.TRANSACTION_FAILED],
    mode: 'async',
    priority: 1,
    description: 'Shows error toasts for failed transactions'
  });

  console.log('[ERROR_TOAST] Component mounted and callback registered');
});

onUnmounted(() => {
  // Cleanup callback
  callbackSystem.unregisterCallback('error_toast_handler');
  console.log('[ERROR_TOAST] Component unmounted and callback unregistered');
});

// Methods
function handleTransactionError(event, data) {
  console.log('[ERROR_TOAST] Handling transaction error:', data);

  const errorInfo = ChainErrorHandler.analyzeError(data.blockchain, data.error, {
    txHash: data.txHash,
    amount: data.amount,
    walletType: data.walletType
  });

  const notification = ChainErrorHandler.createNotification(errorInfo);
  
  // Add recovery suggestions
  notification.recoverySuggestions = ChainErrorHandler.getRecoverySuggestions(errorInfo);
  notification.blockchain = ChainErrorHandler.getChainDisplayName(data.blockchain);
  notification.isWalletError = ChainErrorHandler.isWalletConnectionIssue(errorInfo);
  notification.originalData = data;

  addNotification(notification);
}

function addNotification(notification) {
  // Add unique ID if not present
  if (!notification.id) {
    notification.id = `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Add to notifications array
  notifications.value.unshift(notification);

  // Limit number of notifications
  if (notifications.value.length > props.maxNotifications) {
    notifications.value = notifications.value.slice(0, props.maxNotifications);
  }

  console.log('[ERROR_TOAST] Added notification:', notification.id);

  // Auto-hide if configured
  if (notification.autoHide && notification.duration > 0) {
    setTimeout(() => {
      dismissNotification(notification.id);
    }, notification.duration);
  }
}

function dismissNotification(notificationId) {
  const index = notifications.value.findIndex(n => n.id === notificationId);
  if (index !== -1) {
    const notification = notifications.value[index];
    notifications.value.splice(index, 1);
    
    console.log('[ERROR_TOAST] Dismissed notification:', notificationId);
    emit('notification-dismissed', notification);
  }
}

function retryTransaction(notification) {
  console.log('[ERROR_TOAST] Retry transaction requested for:', notification.id);
  dismissNotification(notification.id);
  emit('retry-transaction', notification.originalData);
}

function reconnectWallet(notification) {
  console.log('[ERROR_TOAST] Reconnect wallet requested for:', notification.id);
  dismissNotification(notification.id);
  emit('reconnect-wallet', notification.originalData);
}

function copyErrorDetails(notification) {
  const details = {
    blockchain: notification.blockchain,
    errorCode: notification.errorCode,
    message: notification.message,
    action: notification.action,
    timestamp: notification.timestamp,
    txHash: notification.originalData?.txHash,
    walletType: notification.originalData?.walletType
  };

  const detailsText = `
Transaction Error Details:
========================
Blockchain: ${details.blockchain}
Error Code: ${details.errorCode}
Message: ${details.message}
Action: ${details.action}
Timestamp: ${details.timestamp}
Wallet: ${details.walletType || 'Unknown'}
${details.txHash ? `Transaction Hash: ${details.txHash}` : ''}
  `.trim();

  navigator.clipboard.writeText(detailsText).then(() => {
    console.log('[ERROR_TOAST] Error details copied to clipboard');
    // Could show a small success indicator
  }).catch(err => {
    console.error('[ERROR_TOAST] Failed to copy to clipboard:', err);
  });
}

function viewTransactionLogs() {
  console.log('[ERROR_TOAST] View transaction logs requested');
  emit('view-logs');
}

function isWalletError(notification) {
  return notification.isWalletError || notification.category === 'wallet_error';
}

// Expose methods for external use
defineExpose({
  addNotification,
  dismissNotification,
  clearAllNotifications: () => {
    notifications.value = [];
  }
});
</script>

<style scoped>
.toast-container {
  position: fixed;
  z-index: 9999;
  pointer-events: none;
  max-width: 400px;
  width: 100%;
}

.toast-container.position-top-right {
  top: 20px;
  right: 20px;
}

.toast-container.position-top-left {
  top: 20px;
  left: 20px;
}

.toast-container.position-bottom-right {
  bottom: 20px;
  right: 20px;
}

.toast-container.position-bottom-left {
  bottom: 20px;
  left: 20px;
}

.toast-container.position-top-center {
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
}

.toast-container.position-bottom-center {
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
}

.error-toast {
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  border-left: 4px solid var(--severity-color, #dc3545);
  margin-bottom: 12px;
  overflow: hidden;
  pointer-events: auto;
  position: relative;
  min-width: 350px;
  max-width: 100%;
}

.error-toast.severity-critical {
  border-left-width: 6px;
  box-shadow: 0 8px 32px rgba(220, 53, 69, 0.25);
}

.toast-header {
  display: flex;
  align-items: flex-start;
  padding: 16px 16px 12px 16px;
  border-bottom: 1px solid #f1f3f4;
}

.toast-icon {
  font-size: 24px;
  margin-right: 12px;
  flex-shrink: 0;
  margin-top: 2px;
}

.toast-title-section {
  flex: 1;
  min-width: 0;
}

.toast-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.3;
}

.toast-meta {
  display: flex;
  gap: 8px;
  margin-top: 4px;
  align-items: center;
}

.blockchain-badge {
  background: var(--severity-color, #dc3545);
  color: white;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.error-code {
  font-size: 11px;
  color: #666;
  font-family: monospace;
  background: #f8f9fa;
  padding: 2px 4px;
  border-radius: 3px;
}

.toast-close {
  background: none;
  border: none;
  font-size: 16px;
  color: #999;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  margin-left: 8px;
  flex-shrink: 0;
  transition: all 0.2s;
}

.toast-close:hover {
  background: #f1f3f4;
  color: #666;
}

.toast-body {
  padding: 0 16px 12px 16px;
}

.error-message {
  margin: 0 0 12px 0;
  color: #333;
  font-size: 14px;
  line-height: 1.4;
}

.action-advice {
  background: #f8f9fb;
  border: 1px solid #e9ecef;
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 12px;
}

.advice-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #495057;
  margin-bottom: 4px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.advice-icon {
  font-size: 14px;
}

.advice-text {
  margin: 0;
  font-size: 13px;
  color: #495057;
  line-height: 1.4;
}

.recovery-suggestions {
  background: #fff8e7;
  border: 1px solid #ffeaa7;
  border-radius: 6px;
  padding: 10px;
}

.suggestions-label {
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

.suggestions-icon {
  font-size: 14px;
}

.suggestions-list {
  margin: 0;
  padding-left: 16px;
  font-size: 13px;
  color: #856404;
  line-height: 1.4;
}

.suggestions-list li {
  margin-bottom: 2px;
}

.toast-actions {
  display: flex;
  gap: 6px;
  padding: 12px 16px;
  background: #f8f9fa;
  border-top: 1px solid #e9ecef;
  flex-wrap: wrap;
}

.action-btn {
  padding: 6px 10px;
  border: none;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 4px;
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

.logs-btn {
  background: #17a2b8;
  color: white;
}

.logs-btn:hover {
  background: #138496;
}

.auto-hide-progress {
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

/* Toast Transitions */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateX(100%);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
  margin-bottom: 0;
  padding: 0;
  height: 0;
  overflow: hidden;
}

.toast-move {
  transition: transform 0.3s ease;
}

/* Responsive Design */
@media (max-width: 768px) {
  .toast-container {
    left: 10px !important;
    right: 10px !important;
    max-width: none;
    transform: none !important;
  }

  .error-toast {
    min-width: auto;
  }

  .toast-actions {
    flex-direction: column;
  }

  .action-btn {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .toast-header {
    padding: 12px;
  }

  .toast-body {
    padding: 0 12px 12px 12px;
  }

  .toast-actions {
    padding: 12px;
  }

  .toast-title {
    font-size: 15px;
  }

  .error-message {
    font-size: 13px;
  }
}

/* Accessibility */
.error-toast:focus-within {
  outline: 2px solid var(--severity-color, #dc3545);
  outline-offset: 2px;
}

.action-btn:focus {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active,
  .toast-move {
    transition: none;
  }

  .auto-hide-progress {
    animation: none;
  }
}
</style>
