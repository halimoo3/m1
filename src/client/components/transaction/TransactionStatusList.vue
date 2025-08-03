<template>
  <div class="transaction-status-list">
    <div class="list-header">
      <h3 class="list-title">
        <span class="title-icon">📋</span>
        Transaction Status
        <span v-if="pendingCount > 0" class="pending-badge">
          {{ pendingCount }} pending
        </span>
      </h3>
      
      <div class="list-controls">
        <button 
          v-if="showFilters"
          class="filter-btn"
          :class="{ active: showFilterPanel }"
          @click="toggleFilterPanel"
        >
          🔍 Filter
        </button>
        
        <button 
          v-if="completedTransactions.length > 0"
          class="clear-btn"
          @click="clearCompleted"
          title="Clear completed transactions"
        >
          🗑️ Clear
        </button>
        
        <button 
          class="refresh-btn"
          @click="refreshList"
          :disabled="isRefreshing"
          title="Refresh transaction status"
        >
          <span class="refresh-icon" :class="{ spinning: isRefreshing }">🔄</span>
        </button>
      </div>
    </div>
    
    <!-- Filter Panel -->
    <div v-if="showFilterPanel" class="filter-panel">
      <div class="filter-row">
        <label class="filter-label">Status:</label>
        <select v-model="selectedStatusFilter" class="filter-select">
          <option value="">All Status</option>
          <option value="preparing">Preparing</option>
          <option value="pending">Pending</option>
          <option value="confirming">Confirming</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      
      <div class="filter-row">
        <label class="filter-label">Blockchain:</label>
        <select v-model="selectedBlockchainFilter" class="filter-select">
          <option value="">All Chains</option>
          <option value="ethereum">Ethereum</option>
          <option value="solana">Solana</option>
          <option value="bitcoin">Bitcoin</option>
          <option value="aptos">Aptos</option>
          <option value="cardano">Cardano</option>
          <option value="sui">Sui</option>
        </select>
      </div>
    </div>
    
    <!-- Connection Status -->
    <div v-if="!isConnected" class="connection-warning">
      ⚠️ Real-time updates not available. Check your connection.
    </div>
    
    <!-- Transaction List -->
    <div class="transaction-list" v-if="filteredTransactions.length > 0">
      <div class="section-divider" v-if="activeTransactions.length > 0">
        <span class="section-title">Active Transactions</span>
      </div>
      
      <TransactionStatusIndicator
        v-for="transaction in filteredActiveTransactions"
        :key="transaction.id"
        :transaction-id="transaction.id"
        :show-details="showDetails"
        :show-timestamp="showTimestamp"
        :size="itemSize"
        class="transaction-item active-item"
      />
      
      <div 
        class="section-divider" 
        v-if="activeTransactions.length > 0 && filteredCompletedTransactions.length > 0"
      >
        <span class="section-title">Completed Transactions</span>
      </div>
      
      <TransactionStatusIndicator
        v-for="transaction in filteredCompletedTransactions"
        :key="transaction.id"
        :transaction-id="transaction.id"
        :show-details="showDetails"
        :show-timestamp="showTimestamp"
        :size="itemSize"
        class="transaction-item completed-item"
      />
    </div>
    
    <!-- Empty State -->
    <div v-else class="empty-state">
      <div class="empty-icon">📭</div>
      <div class="empty-title">No Transactions</div>
      <div class="empty-description">
        Transaction status will appear here once you start making transactions.
      </div>
    </div>
    
    <!-- Load More -->
    <div v-if="canLoadMore" class="load-more">
      <button class="load-more-btn" @click="loadMore" :disabled="isLoading">
        {{ isLoading ? 'Loading...' : 'Load More' }}
      </button>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';
import TransactionStatusIndicator from './TransactionStatusIndicator.vue';

export default {
  name: 'TransactionStatusList',
  components: {
    TransactionStatusIndicator
  },
  props: {
    maxItems: {
      type: Number,
      default: 20
    },
    showDetails: {
      type: Boolean,
      default: true
    },
    showTimestamp: {
      type: Boolean,
      default: true
    },
    showFilters: {
      type: Boolean,
      default: true
    },
    itemSize: {
      type: String,
      default: 'normal'
    },
    autoRefresh: {
      type: Boolean,
      default: true
    },
    refreshInterval: {
      type: Number,
      default: 30000 // 30 seconds
    }
  },
  setup(props) {
    const statusStore = useTransactionStatusStore();
    
    // Local state
    const showFilterPanel = ref(false);
    const selectedStatusFilter = ref('');
    const selectedBlockchainFilter = ref('');
    const isRefreshing = ref(false);
    const isLoading = ref(false);
    const displayLimit = ref(props.maxItems);
    
    // Auto-refresh timer
    let refreshTimer = null;
    
    // Computed properties
    const isConnected = computed(() => statusStore.isConnected);
    const activeTransactions = computed(() => statusStore.activeTransactions);
    const completedTransactions = computed(() => statusStore.completedTransactions);
    const pendingCount = computed(() => statusStore.pendingCount);
    
    const allTransactions = computed(() => {
      return [...activeTransactions.value, ...completedTransactions.value]
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    });
    
    const filteredTransactions = computed(() => {
      let filtered = allTransactions.value;
      
      // Filter by status
      if (selectedStatusFilter.value) {
        filtered = filtered.filter(tx => tx.status === selectedStatusFilter.value);
      }
      
      // Filter by blockchain
      if (selectedBlockchainFilter.value) {
        filtered = filtered.filter(tx => 
          tx.blockchain.toLowerCase() === selectedBlockchainFilter.value.toLowerCase()
        );
      }
      
      return filtered.slice(0, displayLimit.value);
    });
    
    const filteredActiveTransactions = computed(() => {
      return filteredTransactions.value.filter(tx => 
        activeTransactions.value.some(activeTx => activeTx.id === tx.id)
      );
    });
    
    const filteredCompletedTransactions = computed(() => {
      return filteredTransactions.value.filter(tx => 
        completedTransactions.value.some(completedTx => completedTx.id === tx.id)
      );
    });
    
    const canLoadMore = computed(() => {
      return allTransactions.value.length > displayLimit.value;
    });
    
    // Methods
    const toggleFilterPanel = () => {
      showFilterPanel.value = !showFilterPanel.value;
    };
    
    const clearCompleted = () => {
      if (confirm('Are you sure you want to clear all completed transactions?')) {
        statusStore.clearCompletedTransactions();
      }
    };
    
    const refreshList = async () => {
      isRefreshing.value = true;
      
      try {
        // Simulate refresh delay
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // In a real implementation, you might want to:
        // - Re-fetch transaction status from backend
        // - Validate pending transactions
        // - Update confirmation counts
        
        console.log('[TX_LIST] Refreshed transaction list');
      } catch (error) {
        console.error('[TX_LIST] Failed to refresh:', error);
      } finally {
        isRefreshing.value = false;
      }
    };
    
    const loadMore = () => {
      isLoading.value = true;
      
      setTimeout(() => {
        displayLimit.value += props.maxItems;
        isLoading.value = false;
      }, 500);
    };
    
    const startAutoRefresh = () => {
      if (props.autoRefresh && props.refreshInterval > 0) {
        refreshTimer = setInterval(() => {
          if (!isRefreshing.value) {
            refreshList();
          }
        }, props.refreshInterval);
      }
    };
    
    const stopAutoRefresh = () => {
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    };
    
    // Lifecycle
    onMounted(() => {
      // Initialize WebSocket tracking if not already initialized
      if (!isConnected.value) {
        statusStore.initializeWebSocketTracking();
      }
      
      startAutoRefresh();
    });
    
    onUnmounted(() => {
      stopAutoRefresh();
    });
    
    // Watchers
    watch(() => props.autoRefresh, (newValue) => {
      if (newValue) {
        startAutoRefresh();
      } else {
        stopAutoRefresh();
      }
    });
    
    return {
      // State
      showFilterPanel,
      selectedStatusFilter,
      selectedBlockchainFilter,
      isRefreshing,
      isLoading,
      
      // Computed
      isConnected,
      activeTransactions,
      completedTransactions,
      pendingCount,
      filteredTransactions,
      filteredActiveTransactions,
      filteredCompletedTransactions,
      canLoadMore,
      
      // Methods
      toggleFilterPanel,
      clearCompleted,
      refreshList,
      loadMore
    };
  }
};
</script>

<style scoped>
.transaction-status-list {
  background: var(--bg-primary, #ffffff);
  border-radius: 12px;
  border: 1px solid var(--border-color, #e0e0e0);
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

/* Header */
.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 20px;
  background: var(--bg-secondary, #f8f9fa);
  border-bottom: 1px solid var(--border-color, #e0e0e0);
}

.list-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--text-primary, #212529);
}

.title-icon {
  font-size: 1.25rem;
}

.pending-badge {
  background: #ffc107;
  color: #212529;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.75rem;
  font-weight: 500;
  animation: pulse-badge 2s ease-in-out infinite;
}

@keyframes pulse-badge {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.list-controls {
  display: flex;
  gap: 8px;
}

.list-controls button {
  padding: 6px 12px;
  border: 1px solid var(--border-color, #dee2e6);
  background: var(--bg-primary, #ffffff);
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.list-controls button:hover {
  background: var(--bg-hover, #e9ecef);
}

.filter-btn.active {
  background: var(--primary-color, #007bff);
  color: white;
  border-color: var(--primary-color, #007bff);
}

.clear-btn:hover {
  background: #f8d7da;
  border-color: #dc3545;
  color: #dc3545;
}

.refresh-icon.spinning {
  animation: spin 1s linear infinite;
}

/* Filter Panel */
.filter-panel {
  padding: 16px 20px;
  background: var(--bg-tertiary, #fafafa);
  border-bottom: 1px solid var(--border-color, #e0e0e0);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.filter-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-weight: 500;
  color: var(--text-secondary, #6c757d);
  min-width: 80px;
}

.filter-select {
  flex: 1;
  padding: 6px 10px;
  border: 1px solid var(--border-color, #dee2e6);
  border-radius: 4px;
  background: var(--bg-primary, #ffffff);
  font-size: 0.875rem;
}

/* Connection Warning */
.connection-warning {
  padding: 12px 20px;
  background: #fff3cd;
  border-bottom: 1px solid #ffeaa7;
  color: #856404;
  font-size: 0.875rem;
  text-align: center;
}

/* Transaction List */
.transaction-list {
  max-height: 600px;
  overflow-y: auto;
}

.transaction-item {
  margin: 8px 12px;
  transition: all 0.3s ease;
}

.transaction-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.active-item {
  position: relative;
}

.active-item::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 50%;
  transform: translateY(-50%);
  width: 4px;
  height: 60%;
  background: var(--primary-color, #007bff);
  border-radius: 2px;
  animation: pulse-line 2s ease-in-out infinite;
}

@keyframes pulse-line {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.completed-item {
  opacity: 0.8;
}

/* Section Dividers */
.section-divider {
  margin: 16px 20px 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-light, #f0f0f0);
}

.section-title {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-secondary, #6c757d);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* Empty State */
.empty-state {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-muted, #adb5bd);
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 16px;
}

.empty-title {
  font-size: 1.25rem;
  font-weight: 600;
  margin-bottom: 8px;
  color: var(--text-secondary, #6c757d);
}

.empty-description {
  font-size: 0.875rem;
  max-width: 300px;
  margin: 0 auto;
  line-height: 1.5;
}

/* Load More */
.load-more {
  padding: 16px;
  text-align: center;
  border-top: 1px solid var(--border-light, #f0f0f0);
}

.load-more-btn {
  padding: 8px 20px;
  background: var(--primary-color, #007bff);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 0.875rem;
  cursor: pointer;
  transition: background 0.2s ease;
}

.load-more-btn:hover:not(:disabled) {
  background: var(--primary-dark, #0056b3);
}

.load-more-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Responsive */
@media (max-width: 768px) {
  .list-header {
    flex-direction: column;
    gap: 12px;
    align-items: stretch;
  }
  
  .list-title {
    justify-content: center;
  }
  
  .list-controls {
    justify-content: center;
  }
  
  .filter-panel {
    grid-template-columns: 1fr;
  }
  
  .transaction-item {
    margin: 6px 8px;
  }
}
</style>
