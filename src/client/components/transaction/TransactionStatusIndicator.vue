<template>
  <div class="transaction-status-indicator" :class="statusClass">
    <div class="status-icon-container">
      <div v-if="isAnimated" class="status-animation">
        <div class="loading-spinner" v-if="isLoading"></div>
        <div class="pulse-ring" v-if="isPending"></div>
      </div>
      
      <div class="status-icon" :class="iconClass">
        <span class="icon-symbol">{{ statusIcon }}</span>
      </div>
    </div>
    
    <div class="status-content">
      <div class="status-main">
        <span class="status-label">{{ statusLabel }}</span>
        <span v-if="showConfirmations && transaction.confirmations > 0" class="confirmations">
          {{ transaction.confirmations }} confirmations
        </span>
      </div>
      
      <div v-if="showDetails" class="status-details">
        <div v-if="transaction.txHash" class="tx-hash">
          <span class="label">Hash:</span>
          <span class="hash-value" @click="openExplorer">
            {{ truncatedHash }}
            <span class="external-link">↗</span>
          </span>
        </div>
        
        <div v-if="transaction.amount" class="amount">
          <span class="label">Amount:</span>
          <span class="amount-value">
            {{ transaction.amount }} {{ blockchain.toUpperCase() }}
          </span>
        </div>
        
        <div v-if="transaction.gasUsed" class="gas-used">
          <span class="label">Gas Used:</span>
          <span class="gas-value">{{ transaction.gasUsed }}</span>
        </div>
        
        <div v-if="transaction.errorMessage" class="error-message">
          <span class="label">Error:</span>
          <span class="error-text">{{ transaction.errorMessage }}</span>
        </div>
      </div>
    </div>
    
    <div v-if="showTimestamp" class="status-timestamp">
      {{ formattedTimestamp }}
    </div>
  </div>
</template>

<script>
import { computed } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';

export default {
  name: 'TransactionStatusIndicator',
  props: {
    transactionId: {
      type: String,
      required: true
    },
    showDetails: {
      type: Boolean,
      default: true
    },
    showTimestamp: {
      type: Boolean,
      default: true
    },
    showConfirmations: {
      type: Boolean,
      default: true
    },
    size: {
      type: String,
      default: 'normal', // small, normal, large
      validator: (value) => ['small', 'normal', 'large'].includes(value)
    }
  },
  setup(props) {
    const statusStore = useTransactionStatusStore();
    
    const transaction = computed(() => {
      return statusStore.getTransaction(props.transactionId);
    });
    
    const blockchain = computed(() => {
      return transaction.value?.blockchain || '';
    });
    
    const statusClass = computed(() => {
      const status = transaction.value?.status || 'unknown';
      return [
        `status-${status}`,
        `size-${props.size}`,
        {
          'has-error': status === statusStore.TRANSACTION_STATUS.FAILED,
          'is-success': status === statusStore.TRANSACTION_STATUS.SUCCESS,
          'is-active': isActive.value
        }
      ];
    });
    
    const iconClass = computed(() => {
      const status = transaction.value?.status || 'unknown';
      return `icon-${status}`;
    });
    
    const statusIcon = computed(() => {
      const status = transaction.value?.status || 'unknown';
      const icons = {
        [statusStore.TRANSACTION_STATUS.PREPARING]: '⚡',
        [statusStore.TRANSACTION_STATUS.PENDING]: '⏳',
        [statusStore.TRANSACTION_STATUS.CONFIRMING]: '🔄',
        [statusStore.TRANSACTION_STATUS.SUCCESS]: '✅',
        [statusStore.TRANSACTION_STATUS.FAILED]: '❌',
        [statusStore.TRANSACTION_STATUS.CANCELLED]: '⏹️'
      };
      return icons[status] || '❓';
    });
    
    const statusLabel = computed(() => {
      const status = transaction.value?.status || 'unknown';
      const labels = {
        [statusStore.TRANSACTION_STATUS.PREPARING]: 'Preparing',
        [statusStore.TRANSACTION_STATUS.PENDING]: 'Pending',
        [statusStore.TRANSACTION_STATUS.CONFIRMING]: 'Confirming',
        [statusStore.TRANSACTION_STATUS.SUCCESS]: 'Success',
        [statusStore.TRANSACTION_STATUS.FAILED]: 'Failed',
        [statusStore.TRANSACTION_STATUS.CANCELLED]: 'Cancelled'
      };
      return labels[status] || 'Unknown';
    });
    
    const isLoading = computed(() => {
      const status = transaction.value?.status;
      return status === statusStore.TRANSACTION_STATUS.PREPARING;
    });
    
    const isPending = computed(() => {
      const status = transaction.value?.status;
      return status === statusStore.TRANSACTION_STATUS.PENDING || 
             status === statusStore.TRANSACTION_STATUS.CONFIRMING;
    });
    
    const isAnimated = computed(() => {
      return isLoading.value || isPending.value;
    });
    
    const isActive = computed(() => {
      const status = transaction.value?.status;
      return status === statusStore.TRANSACTION_STATUS.PREPARING ||
             status === statusStore.TRANSACTION_STATUS.PENDING ||
             status === statusStore.TRANSACTION_STATUS.CONFIRMING;
    });
    
    const truncatedHash = computed(() => {
      const hash = transaction.value?.txHash;
      if (!hash) return '';
      return `${hash.substring(0, 8)}...${hash.substring(hash.length - 6)}`;
    });
    
    const formattedTimestamp = computed(() => {
      const timestamp = transaction.value?.timestamp;
      if (!timestamp) return '';
      
      const date = new Date(timestamp);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
      return date.toLocaleDateString();
    });
    
    const openExplorer = () => {
      const explorerUrl = transaction.value?.explorerUrl;
      if (explorerUrl) {
        window.open(explorerUrl, '_blank');
      }
    };
    
    return {
      transaction,
      blockchain,
      statusClass,
      iconClass,
      statusIcon,
      statusLabel,
      isLoading,
      isPending,
      isAnimated,
      isActive,
      truncatedHash,
      formattedTimestamp,
      openExplorer
    };
  }
};
</script>

<style scoped>
.transaction-status-indicator {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid var(--border-color, #e0e0e0);
  background: var(--bg-color, #ffffff);
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.transaction-status-indicator:hover {
  border-color: var(--primary-color, #007bff);
  box-shadow: 0 2px 8px rgba(0, 123, 255, 0.1);
}

/* Size variations */
.transaction-status-indicator.size-small {
  padding: 8px 12px;
  font-size: 0.875rem;
}

.transaction-status-indicator.size-large {
  padding: 16px 20px;
  font-size: 1.125rem;
}

/* Status-based styling */
.transaction-status-indicator.status-preparing {
  border-color: #6c757d;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
}

.transaction-status-indicator.status-pending {
  border-color: #ffc107;
  background: linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%);
}

.transaction-status-indicator.status-confirming {
  border-color: #17a2b8;
  background: linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%);
}

.transaction-status-indicator.status-success {
  border-color: #28a745;
  background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%);
}

.transaction-status-indicator.status-failed {
  border-color: #dc3545;
  background: linear-gradient(135deg, #f8d7da 0%, #f1b0b7 100%);
}

.transaction-status-indicator.status-cancelled {
  border-color: #6c757d;
  background: linear-gradient(135deg, #e2e3e5 0%, #d6d8db 100%);
}

/* Icon container */
.status-icon-container {
  position: relative;
  margin-right: 12px;
  flex-shrink: 0;
}

.status-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: bold;
  position: relative;
  z-index: 2;
}

.size-small .status-icon {
  width: 24px;
  height: 24px;
  font-size: 12px;
}

.size-large .status-icon {
  width: 40px;
  height: 40px;
  font-size: 20px;
}

/* Icon styling by status */
.icon-preparing { background: #6c757d; color: white; }
.icon-pending { background: #ffc107; color: #212529; }
.icon-confirming { background: #17a2b8; color: white; }
.icon-success { background: #28a745; color: white; }
.icon-failed { background: #dc3545; color: white; }
.icon-cancelled { background: #6c757d; color: white; }

/* Animations */
.status-animation {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid transparent;
  border-top: 3px solid #6c757d;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.pulse-ring {
  width: 50px;
  height: 50px;
  border: 2px solid #ffc107;
  border-radius: 50%;
  animation: pulse 1.5s ease-in-out infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes pulse {
  0% {
    transform: scale(0.8);
    opacity: 1;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.5;
  }
  100% {
    transform: scale(0.8);
    opacity: 1;
  }
}

/* Content */
.status-content {
  flex: 1;
  min-width: 0;
}

.status-main {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.status-label {
  font-weight: 600;
  color: var(--text-primary, #212529);
}

.confirmations {
  font-size: 0.875rem;
  color: var(--text-secondary, #6c757d);
  background: rgba(0, 123, 255, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}

/* Details */
.status-details {
  font-size: 0.875rem;
  color: var(--text-secondary, #6c757d);
  margin-top: 8px;
}

.status-details > div {
  margin-bottom: 4px;
}

.status-details .label {
  font-weight: 500;
  margin-right: 6px;
}

.hash-value {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  cursor: pointer;
  color: var(--primary-color, #007bff);
  text-decoration: underline;
}

.hash-value:hover {
  color: var(--primary-dark, #0056b3);
}

.external-link {
  margin-left: 4px;
  font-size: 0.75rem;
}

.amount-value {
  font-weight: 600;
  color: var(--success-color, #28a745);
}

.error-text {
  color: var(--danger-color, #dc3545);
  font-weight: 500;
}

/* Timestamp */
.status-timestamp {
  font-size: 0.75rem;
  color: var(--text-muted, #adb5bd);
  margin-left: 12px;
  flex-shrink: 0;
}

/* Active state animation */
.is-active {
  background: linear-gradient(45deg, 
    rgba(255, 255, 255, 0.1) 25%, 
    transparent 25%, 
    transparent 50%, 
    rgba(255, 255, 255, 0.1) 50%, 
    rgba(255, 255, 255, 0.1) 75%, 
    transparent 75%, 
    transparent
  );
  background-size: 20px 20px;
  animation: move-stripes 1s linear infinite;
}

@keyframes move-stripes {
  0% { background-position: 0 0; }
  100% { background-position: 20px 0; }
}

/* Responsive */
@media (max-width: 768px) {
  .transaction-status-indicator {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  
  .status-icon-container {
    margin-right: 0;
  }
  
  .status-timestamp {
    margin-left: 0;
    align-self: flex-end;
  }
}
</style>
