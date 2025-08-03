<template>
  <div class="transaction-status-dashboard" :class="{ 'dashboard-minimized': isMinimized }">
    <!-- Header -->
    <div class="dashboard-header" @click="toggleMinimized">
      <div class="header-left">
        <h3 class="dashboard-title">
          <span class="title-icon">⚡</span>
          Transaction Status
        </h3>
        
        <div class="status-summary">
          <span v-if="pendingCount > 0" class="pending-indicator">
            {{ pendingCount }} active
          </span>
          <span v-if="recentSuccessCount > 0" class="success-indicator">
            {{ recentSuccessCount }} completed
          </span>
        </div>
      </div>
      
      <div class="header-right">
        <div v-if="isConnected" class="connection-status connected">
          <span class="status-dot"></span>
          <span class="status-text">Live</span>
        </div>
        <div v-else class="connection-status disconnected">
          <span class="status-dot"></span>
          <span class="status-text">Offline</span>
        </div>
        
        <button class="minimize-btn" :title="isMinimized ? 'Expand' : 'Minimize'">
          <span class="minimize-icon">{{ isMinimized ? '▲' : '▼' }}</span>
        </button>
      </div>
    </div>
    
    <!-- Content -->
    <div v-if="!isMinimized" class="dashboard-content">
      <!-- Quick Stats -->
      <div v-if="showStats" class="stats-bar">
        <div class="stat-item">
          <span class="stat-label">Active</span>
          <span class="stat-value">{{ pendingCount }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Success</span>
          <span class="stat-value success">{{ successCount }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Failed</span>
          <span class="stat-value failed">{{ failedCount }}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Total</span>
          <span class="stat-value">{{ totalCount }}</span>
        </div>
      </div>
      
      <!-- Active Transactions -->
      <div v-if="activeTransactions.length > 0" class="active-section">
        <div class="section-header">
          <h4 class="section-title">Active Transactions</h4>
          <div class="live-indicator">
            <span class="live-dot"></span>
            <span class="live-text">Live</span>
          </div>
        </div>
        
        <div class="transaction-grid">
          <TransactionStatusIndicator
            v-for="transaction in activeTransactions.slice(0, maxActiveDisplay)"
            :key="transaction.id"
            :transaction-id="transaction.id"
            :show-details="false"
            :show-timestamp="false"
            :show-confirmations="true"
            size="small"
            class="grid-item"
          />
        </div>
        
        <div v-if="activeTransactions.length > maxActiveDisplay" class="more-indicator">
          +{{ activeTransactions.length - maxActiveDisplay }} more active
        </div>
      </div>
      
      <!-- Recent Transactions -->
      <div v-if="showRecent && recentTransactions.length > 0" class="recent-section">
        <div class="section-header">
          <h4 class="section-title">Recent</h4>
          <div class="section-controls">
            <button class="view-logs-btn" @click="toggleLogTable">
              {{ showLogTable ? 'Hide Logs' : 'View Logs' }}
            </button>
            <button class="view-all-btn" @click="$emit('view-all')">
              View All
            </button>
          </div>
        </div>
        
        <div class="recent-list">
          <TransactionStatusIndicator
            v-for="transaction in recentTransactions.slice(0, maxRecentDisplay)"
            :key="transaction.id"
            :transaction-id="transaction.id"
            :show-details="false"
            :show-timestamp="true"
            :show-confirmations="false"
            size="small"
            class="recent-item"
          />
        </div>
      </div>
      
      <!-- Transaction Log Table -->
      <div v-if="showLogTable" class="log-table-section">
        <div class="section-header">
          <h4 class="section-title">Transaction History</h4>
          <button class="close-logs-btn" @click="toggleLogTable">
            ✕
          </button>
        </div>
        <TransactionLogTable />
      </div>

      <!-- Empty State -->
      <div v-if="totalCount === 0 && !showLogTable" class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-text">No transactions yet</div>
        <div class="empty-actions">
          <button class="view-logs-btn" @click="toggleLogTable">
            View Transaction Logs
          </button>
        </div>
      </div>
    </div>
    
    <!-- Floating Active Count (when minimized) -->
    <div v-if="isMinimized && pendingCount > 0" class="floating-count">
      {{ pendingCount }}
    </div>
  </div>
  
  <!-- Transaction Notifications -->
  <TransactionNotification
    :max-notifications="5"
    :auto-hide-duration="4000"
    position="top-right"
    :show-only-important="showOnlyImportantNotifications"
  />
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';
import TransactionStatusIndicator from './TransactionStatusIndicator.vue';
import TransactionNotification from './TransactionNotification.vue';
import TransactionLogTable from './TransactionLogTable.vue';

export default {
  name: 'TransactionStatusDashboard',
  components: {
    TransactionStatusIndicator,
    TransactionNotification,
    TransactionLogTable
  },
  props: {
    showStats: {
      type: Boolean,
      default: true
    },
    showRecent: {
      type: Boolean,
      default: true
    },
    maxActiveDisplay: {
      type: Number,
      default: 3
    },
    maxRecentDisplay: {
      type: Number,
      default: 5
    },
    minimizable: {
      type: Boolean,
      default: true
    },
    defaultMinimized: {
      type: Boolean,
      default: false
    },
    showOnlyImportantNotifications: {
      type: Boolean,
      default: false
    },
    showLogTableByDefault: {
      type: Boolean,
      default: false
    }
  },
  emits: ['view-all', 'transaction-click', 'toggle-logs'],
  setup(props, { emit }) {
    const statusStore = useTransactionStatusStore();
    const isMinimized = ref(props.defaultMinimized);
    const showLogTable = ref(props.showLogTableByDefault);
    
    // Computed properties
    const isConnected = computed(() => statusStore.isConnected);
    const activeTransactions = computed(() => statusStore.activeTransactions);
    const recentTransactions = computed(() => statusStore.recentTransactions);
    const pendingCount = computed(() => statusStore.pendingCount);
    
    const successCount = computed(() => {
      return statusStore.getTransactionsByStatus(statusStore.TRANSACTION_STATUS.SUCCESS).length;
    });
    
    const failedCount = computed(() => {
      return statusStore.getTransactionsByStatus(statusStore.TRANSACTION_STATUS.FAILED).length;
    });
    
    const totalCount = computed(() => {
      return Array.from(statusStore.transactions.values()).length;
    });
    
    const recentSuccessCount = computed(() => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      return Array.from(statusStore.transactions.values()).filter(tx => 
        tx.status === statusStore.TRANSACTION_STATUS.SUCCESS && 
        new Date(tx.timestamp) > oneDayAgo
      ).length;
    });
    
    // Methods
    const toggleMinimized = () => {
      if (props.minimizable) {
        isMinimized.value = !isMinimized.value;
      }
    };

    const toggleLogTable = () => {
      showLogTable.value = !showLogTable.value;
      emit('toggle-logs', showLogTable.value);
    };
    
    // Lifecycle
    onMounted(() => {
      // Initialize WebSocket tracking if not already connected
      if (!isConnected.value) {
        statusStore.initializeWebSocketTracking();
      }
    });
    
    return {
      isMinimized,
      showLogTable,
      isConnected,
      activeTransactions,
      recentTransactions,
      pendingCount,
      successCount,
      failedCount,
      totalCount,
      recentSuccessCount,
      toggleMinimized,
      toggleLogTable
    };
  }
};
</script>

<style scoped>
.transaction-status-dashboard {
  background: var(--bg-primary, #ffffff);
  border: 1px solid var(--border-color, #e0e0e0);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
  min-width: 320px;
  max-width: 100%;
}

.dashboard-minimized {
  border-radius: 8px;
}

/* Header */
.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  border-bottom: 1px solid var(--border-color, #e0e0e0);
  cursor: pointer;
  transition: background 0.2s ease;
}

.dashboard-header:hover {
  background: linear-gradient(135deg, #e9ecef 0%, #dee2e6 100%);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.dashboard-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-primary, #212529);
}

.title-icon {
  font-size: 1.125rem;
}

.status-summary {
  display: flex;
  gap: 8px;
  font-size: 0.75rem;
}

.pending-indicator {
  background: #ffc107;
  color: #212529;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: 500;
  animation: pulse-pending 2s ease-in-out infinite;
}

.success-indicator {
  background: #28a745;
  color: white;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: 500;
}

@keyframes pulse-pending {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.connection-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 500;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.connected .status-dot {
  background: #28a745;
  animation: pulse-dot 2s ease-in-out infinite;
}

.disconnected .status-dot {
  background: #dc3545;
}

.connected .status-text {
  color: #28a745;
}

.disconnected .status-text {
  color: #dc3545;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.minimize-btn {
  background: none;
  border: none;
  padding: 4px;
  cursor: pointer;
  color: var(--text-secondary, #6c757d);
  font-size: 0.75rem;
  transition: color 0.2s ease;
}

.minimize-btn:hover {
  color: var(--text-primary, #212529);
}

/* Content */
.dashboard-content {
  padding: 16px;
}

/* Stats Bar */
.stats-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--bg-secondary, #f8f9fa);
  border-radius: 8px;
}

.stat-item {
  text-align: center;
}

.stat-label {
  display: block;
  font-size: 0.75rem;
  color: var(--text-secondary, #6c757d);
  margin-bottom: 2px;
}

.stat-value {
  display: block;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--text-primary, #212529);
}

.stat-value.success {
  color: #28a745;
}

.stat-value.failed {
  color: #dc3545;
}

/* Sections */
.active-section,
.recent-section {
  margin-bottom: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.section-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-primary, #212529);
  margin: 0;
}

.live-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  color: #28a745;
}

.live-dot {
  width: 6px;
  height: 6px;
  background: #28a745;
  border-radius: 50%;
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.live-text {
  font-weight: 500;
}

.section-controls {
  display: flex;
  gap: 8px;
  align-items: center;
}

.view-all-btn,
.view-logs-btn {
  background: none;
  border: 1px solid var(--primary-color, #007bff);
  color: var(--primary-color, #007bff);
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.view-all-btn:hover,
.view-logs-btn:hover {
  background: var(--primary-color, #007bff);
  color: white;
}

.view-logs-btn {
  border-color: #28a745;
  color: #28a745;
}

.view-logs-btn:hover {
  background: #28a745;
  color: white;
}

.close-logs-btn {
  background: none;
  border: none;
  color: #6c757d;
  font-size: 1rem;
  cursor: pointer;
  padding: 4px;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.close-logs-btn:hover {
  background: #f8f9fa;
  color: #495057;
}

/* Transaction Grid */
.transaction-grid {
  display: grid;
  gap: 8px;
}

.grid-item {
  transition: transform 0.2s ease;
}

.grid-item:hover {
  transform: translateX(4px);
}

.more-indicator {
  text-align: center;
  font-size: 0.75rem;
  color: var(--text-muted, #adb5bd);
  margin-top: 8px;
  padding: 4px;
  background: var(--bg-secondary, #f8f9fa);
  border-radius: 4px;
}

/* Recent List */
.recent-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.recent-item {
  opacity: 0.8;
  transition: opacity 0.2s ease;
}

.recent-item:hover {
  opacity: 1;
}

/* Log Table Section */
.log-table-section {
  margin-bottom: 16px;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  overflow: hidden;
}

.log-table-section .section-header {
  background: #f8f9fa;
  padding: 12px 16px;
  border-bottom: 1px solid #e9ecef;
  margin-bottom: 0;
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 24px;
  color: var(--text-muted, #adb5bd);
}

.empty-icon {
  font-size: 2rem;
  margin-bottom: 8px;
}

.empty-text {
  font-size: 0.875rem;
  margin-bottom: 12px;
}

.empty-actions {
  display: flex;
  justify-content: center;
  gap: 8px;
}

.empty-actions .view-logs-btn {
  font-size: 0.8rem;
  padding: 6px 12px;
}

/* Floating Count */
.floating-count {
  position: absolute;
  top: -8px;
  right: -8px;
  background: #dc3545;
  color: white;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 600;
  animation: pulse-count 2s ease-in-out infinite;
}

@keyframes pulse-count {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.1); }
}

/* Responsive */
@media (max-width: 768px) {
  .transaction-status-dashboard {
    min-width: 280px;
  }
  
  .dashboard-header {
    padding: 10px 12px;
  }
  
  .dashboard-content {
    padding: 12px;
  }
  
  .stats-bar {
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  
  .section-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  .section-controls {
    flex-direction: column;
    width: 100%;
    gap: 4px;
  }

  .section-controls .view-all-btn,
  .section-controls .view-logs-btn {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .status-summary {
    flex-direction: column;
    gap: 4px;
  }
  
  .header-left {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
}
</style>
