<template>
  <Teleport to="body">
    <div class="transaction-notifications">
      <TransitionGroup name="notification" tag="div" class="notifications-container">
        <div
          v-for="notification in visibleNotifications"
          :key="notification.id"
          :class="getNotificationClass(notification)"
          class="notification-item"
          @click="handleNotificationClick(notification)"
        >
          <div class="notification-content">
            <div class="notification-icon">
              <div class="icon-wrapper" :class="getIconClass(notification.status)">
                <span class="icon-symbol">{{ getStatusIcon(notification.status) }}</span>
                <div v-if="isAnimatedStatus(notification.status)" class="icon-animation">
                  <div class="spinner" v-if="notification.status === 'preparing'"></div>
                  <div class="ripple" v-else></div>
                </div>
              </div>
            </div>
            
            <div class="notification-body">
              <div class="notification-header">
                <span class="notification-title">{{ getNotificationTitle(notification) }}</span>
                <span class="notification-blockchain">{{ notification.blockchain.toUpperCase() }}</span>
              </div>
              
              <div class="notification-message">{{ getNotificationMessage(notification) }}</div>
              
              <div v-if="notification.txHash" class="notification-hash">
                {{ truncateHash(notification.txHash) }}
              </div>
            </div>
            
            <div class="notification-actions">
              <button 
                v-if="notification.explorerUrl"
                class="action-btn explorer-btn"
                @click.stop="openExplorer(notification.explorerUrl)"
                title="View on explorer"
              >
                🔍
              </button>
              
              <button 
                class="action-btn close-btn"
                @click.stop="dismissNotification(notification.id)"
                title="Dismiss"
              >
                ✕
              </button>
            </div>
          </div>
          
          <div 
            class="notification-progress" 
            :class="{ 'progress-active': isActiveStatus(notification.status) }"
          ></div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';

export default {
  name: 'TransactionNotification',
  props: {
    maxNotifications: {
      type: Number,
      default: 5
    },
    autoHideDuration: {
      type: Number,
      default: 5000 // 5 seconds
    },
    position: {
      type: String,
      default: 'top-right',
      validator: value => ['top-right', 'top-left', 'bottom-right', 'bottom-left'].includes(value)
    },
    showOnlyImportant: {
      type: Boolean,
      default: false
    }
  },
  setup(props) {
    const statusStore = useTransactionStatusStore();
    
    // Local state
    const notifications = ref(new Map());
    const dismissedNotifications = ref(new Set());
    const autoHideTimers = ref(new Map());
    
    // Track last seen transaction update
    const lastSeenUpdate = ref(null);
    
    // Computed
    const visibleNotifications = computed(() => {
      const allNotifications = Array.from(notifications.value.values());
      
      // Filter out dismissed notifications
      const activeNotifications = allNotifications.filter(notification => 
        !dismissedNotifications.value.has(notification.id)
      );
      
      // Sort by timestamp (newest first)
      const sortedNotifications = activeNotifications.sort((a, b) => 
        new Date(b.timestamp) - new Date(a.timestamp)
      );
      
      // Limit number of notifications
      return sortedNotifications.slice(0, props.maxNotifications);
    });
    
    // Methods
    const addNotification = (transaction) => {
      const notification = {
        id: `notif_${transaction.id}_${Date.now()}`,
        transactionId: transaction.id,
        status: transaction.status,
        blockchain: transaction.blockchain,
        amount: transaction.amount,
        txHash: transaction.txHash,
        explorerUrl: transaction.explorerUrl,
        errorMessage: transaction.errorMessage,
        timestamp: new Date().toISOString()
      };
      
      notifications.value.set(notification.id, notification);
      
      // Auto-hide for completed transactions
      if (shouldAutoHide(notification.status)) {
        scheduleAutoHide(notification.id);
      }
      
      console.log(`[TX_NOTIFICATION] Added notification: ${notification.id}`);
    };
    
    const updateNotification = (transactionId, newStatus, additionalData = {}) => {
      // Find existing notification for this transaction
      const existingNotif = Array.from(notifications.value.values())
        .find(notif => notif.transactionId === transactionId);
      
      if (existingNotif) {
        // Update existing notification
        const updatedNotif = {
          ...existingNotif,
          status: newStatus,
          timestamp: new Date().toISOString(),
          ...additionalData
        };
        
        notifications.value.set(existingNotif.id, updatedNotif);
        
        // Schedule auto-hide for completed status
        if (shouldAutoHide(newStatus)) {
          scheduleAutoHide(existingNotif.id);
        }
      }
    };
    
    const dismissNotification = (notificationId) => {
      dismissedNotifications.value.add(notificationId);
      clearAutoHideTimer(notificationId);
      
      // Remove from map after animation
      setTimeout(() => {
        notifications.value.delete(notificationId);
        dismissedNotifications.value.delete(notificationId);
      }, 300);
    };
    
    const scheduleAutoHide = (notificationId) => {
      if (props.autoHideDuration > 0) {
        const timer = setTimeout(() => {
          dismissNotification(notificationId);
        }, props.autoHideDuration);
        
        autoHideTimers.value.set(notificationId, timer);
      }
    };
    
    const clearAutoHideTimer = (notificationId) => {
      const timer = autoHideTimers.value.get(notificationId);
      if (timer) {
        clearTimeout(timer);
        autoHideTimers.value.delete(notificationId);
      }
    };
    
    const shouldAutoHide = (status) => {
      return status === statusStore.TRANSACTION_STATUS.SUCCESS || 
             status === statusStore.TRANSACTION_STATUS.FAILED;
    };
    
    const shouldShowNotification = (status) => {
      if (props.showOnlyImportant) {
        return status === statusStore.TRANSACTION_STATUS.SUCCESS || 
               status === statusStore.TRANSACTION_STATUS.FAILED;
      }
      return true;
    };
    
    const isActiveStatus = (status) => {
      return status === statusStore.TRANSACTION_STATUS.PREPARING ||
             status === statusStore.TRANSACTION_STATUS.PENDING ||
             status === statusStore.TRANSACTION_STATUS.CONFIRMING;
    };
    
    const isAnimatedStatus = (status) => {
      return isActiveStatus(status);
    };
    
    const getNotificationClass = (notification) => {
      return [
        `notification-${notification.status}`,
        `position-${props.position}`,
        {
          'notification-error': notification.status === statusStore.TRANSACTION_STATUS.FAILED,
          'notification-success': notification.status === statusStore.TRANSACTION_STATUS.SUCCESS,
          'notification-active': isActiveStatus(notification.status)
        }
      ];
    };
    
    const getIconClass = (status) => {
      return `icon-${status}`;
    };
    
    const getStatusIcon = (status) => {
      const icons = {
        [statusStore.TRANSACTION_STATUS.PREPARING]: '⚡',
        [statusStore.TRANSACTION_STATUS.PENDING]: '⏳',
        [statusStore.TRANSACTION_STATUS.CONFIRMING]: '🔄',
        [statusStore.TRANSACTION_STATUS.SUCCESS]: '✅',
        [statusStore.TRANSACTION_STATUS.FAILED]: '❌',
        [statusStore.TRANSACTION_STATUS.CANCELLED]: '⏹️'
      };
      return icons[status] || '❓';
    };
    
    const getNotificationTitle = (notification) => {
      const titles = {
        [statusStore.TRANSACTION_STATUS.PREPARING]: 'Preparing Transaction',
        [statusStore.TRANSACTION_STATUS.PENDING]: 'Transaction Submitted',
        [statusStore.TRANSACTION_STATUS.CONFIRMING]: 'Confirming Transaction',
        [statusStore.TRANSACTION_STATUS.SUCCESS]: 'Transaction Successful',
        [statusStore.TRANSACTION_STATUS.FAILED]: 'Transaction Failed',
        [statusStore.TRANSACTION_STATUS.CANCELLED]: 'Transaction Cancelled'
      };
      return titles[notification.status] || 'Transaction Update';
    };
    
    const getNotificationMessage = (notification) => {
      const messages = {
        [statusStore.TRANSACTION_STATUS.PREPARING]: `Preparing ${notification.amount} ${notification.blockchain.toUpperCase()} transfer`,
        [statusStore.TRANSACTION_STATUS.PENDING]: `${notification.amount} ${notification.blockchain.toUpperCase()} transfer pending`,
        [statusStore.TRANSACTION_STATUS.CONFIRMING]: `Confirming ${notification.amount} ${notification.blockchain.toUpperCase()} transfer`,
        [statusStore.TRANSACTION_STATUS.SUCCESS]: `${notification.amount} ${notification.blockchain.toUpperCase()} transferred successfully`,
        [statusStore.TRANSACTION_STATUS.FAILED]: notification.errorMessage || `${notification.amount} ${notification.blockchain.toUpperCase()} transfer failed`,
        [statusStore.TRANSACTION_STATUS.CANCELLED]: `${notification.amount} ${notification.blockchain.toUpperCase()} transfer cancelled`
      };
      return messages[notification.status] || 'Transaction status updated';
    };
    
    const truncateHash = (hash) => {
      if (!hash) return '';
      return `${hash.substring(0, 6)}...${hash.substring(hash.length - 4)}`;
    };
    
    const openExplorer = (url) => {
      window.open(url, '_blank');
    };
    
    const handleNotificationClick = (notification) => {
      // You can emit an event or navigate to transaction details
      console.log('Notification clicked:', notification);
    };
    
    // Watch for transaction updates
    watch(() => statusStore.lastUpdate, () => {
      // Check for new or updated transactions
      const allTransactions = Array.from(statusStore.transactions.values());
      
      allTransactions.forEach(transaction => {
        if (shouldShowNotification(transaction.status)) {
          // Check if this is a new notification or status change
          const existingNotif = Array.from(notifications.value.values())
            .find(notif => notif.transactionId === transaction.id);
          
          if (!existingNotif) {
            // New transaction
            addNotification(transaction);
          } else if (existingNotif.status !== transaction.status) {
            // Status changed
            updateNotification(transaction.id, transaction.status, {
              txHash: transaction.txHash,
              explorerUrl: transaction.explorerUrl,
              errorMessage: transaction.errorMessage
            });
          }
        }
      });
    });
    
    // Cleanup on unmount
    onUnmounted(() => {
      // Clear all auto-hide timers
      autoHideTimers.value.forEach(timer => clearTimeout(timer));
      autoHideTimers.value.clear();
    });
    
    return {
      visibleNotifications,
      getNotificationClass,
      getIconClass,
      getStatusIcon,
      getNotificationTitle,
      getNotificationMessage,
      isAnimatedStatus,
      isActiveStatus,
      truncateHash,
      openExplorer,
      handleNotificationClick,
      dismissNotification
    };
  }
};
</script>

<style scoped>
.transaction-notifications {
  position: fixed;
  z-index: 9999;
  pointer-events: none;
}

.notifications-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 400px;
  padding: 16px;
}

/* Position variants */
.position-top-right .notifications-container {
  top: 0;
  right: 0;
}

.position-top-left .notifications-container {
  top: 0;
  left: 0;
}

.position-bottom-right .notifications-container {
  bottom: 0;
  right: 0;
}

.position-bottom-left .notifications-container {
  bottom: 0;
  left: 0;
}

/* Notification Item */
.notification-item {
  background: var(--bg-primary, #ffffff);
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  border: 1px solid var(--border-color, #e0e0e0);
  overflow: hidden;
  cursor: pointer;
  pointer-events: auto;
  position: relative;
  min-width: 320px;
  transition: all 0.3s ease;
}

.notification-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 25px rgba(0, 0, 0, 0.2);
}

/* Status-based styling */
.notification-preparing {
  border-left: 4px solid #6c757d;
}

.notification-pending {
  border-left: 4px solid #ffc107;
}

.notification-confirming {
  border-left: 4px solid #17a2b8;
}

.notification-success {
  border-left: 4px solid #28a745;
}

.notification-failed {
  border-left: 4px solid #dc3545;
}

.notification-cancelled {
  border-left: 4px solid #6c757d;
}

/* Content */
.notification-content {
  display: flex;
  align-items: flex-start;
  padding: 16px;
  gap: 12px;
}

/* Icon */
.notification-icon {
  flex-shrink: 0;
  position: relative;
}

.icon-wrapper {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  position: relative;
  z-index: 2;
}

.icon-preparing { background: #6c757d; color: white; }
.icon-pending { background: #ffc107; color: #212529; }
.icon-confirming { background: #17a2b8; color: white; }
.icon-success { background: #28a745; color: white; }
.icon-failed { background: #dc3545; color: white; }
.icon-cancelled { background: #6c757d; color: white; }

/* Icon animations */
.icon-animation {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
}

.spinner {
  width: 46px;
  height: 46px;
  border: 3px solid transparent;
  border-top: 3px solid #6c757d;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.ripple {
  width: 50px;
  height: 50px;
  border: 2px solid #ffc107;
  border-radius: 50%;
  animation: ripple 1.5s ease-in-out infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes ripple {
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

/* Body */
.notification-body {
  flex: 1;
  min-width: 0;
}

.notification-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.notification-title {
  font-weight: 600;
  color: var(--text-primary, #212529);
  font-size: 0.9rem;
}

.notification-blockchain {
  background: rgba(0, 123, 255, 0.1);
  color: var(--primary-color, #007bff);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.75rem;
  font-weight: 500;
}

.notification-message {
  color: var(--text-secondary, #6c757d);
  font-size: 0.875rem;
  line-height: 1.4;
  margin-bottom: 4px;
}

.notification-hash {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 0.75rem;
  color: var(--text-muted, #adb5bd);
  background: var(--bg-secondary, #f8f9fa);
  padding: 2px 6px;
  border-radius: 4px;
  display: inline-block;
}

/* Actions */
.notification-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

.action-btn {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.explorer-btn {
  background: var(--primary-color, #007bff);
  color: white;
}

.explorer-btn:hover {
  background: var(--primary-dark, #0056b3);
}

.close-btn {
  background: var(--bg-secondary, #f8f9fa);
  color: var(--text-secondary, #6c757d);
}

.close-btn:hover {
  background: #dc3545;
  color: white;
}

/* Progress bar */
.notification-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  height: 3px;
  background: var(--border-light, #f0f0f0);
  width: 100%;
}

.progress-active {
  background: linear-gradient(45deg, 
    rgba(0, 123, 255, 0.6) 25%, 
    transparent 25%, 
    transparent 50%, 
    rgba(0, 123, 255, 0.6) 50%, 
    rgba(0, 123, 255, 0.6) 75%, 
    transparent 75%, 
    transparent
  );
  background-size: 20px 20px;
  animation: move-progress 1s linear infinite;
}

@keyframes move-progress {
  0% { background-position: 0 0; }
  100% { background-position: 20px 0; }
}

/* Transitions */
.notification-enter-active,
.notification-leave-active {
  transition: all 0.3s ease;
}

.notification-enter-from {
  opacity: 0;
  transform: translateX(100%);
}

.notification-leave-to {
  opacity: 0;
  transform: translateX(100%);
}

.notification-move {
  transition: transform 0.3s ease;
}

/* Responsive */
@media (max-width: 768px) {
  .notifications-container {
    max-width: calc(100vw - 32px);
    padding: 8px;
  }
  
  .notification-item {
    min-width: 280px;
  }
  
  .notification-content {
    padding: 12px;
  }
  
  .icon-wrapper {
    width: 32px;
    height: 32px;
    font-size: 14px;
  }
}
</style>
