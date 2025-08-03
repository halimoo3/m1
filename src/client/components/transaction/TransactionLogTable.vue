<!--
  Transaction Log Table Component
  Displays comprehensive transaction history with filtering and sorting
-->
<template>
  <div class="transaction-log-table">
    <!-- Header with Controls -->
    <div class="log-table-header">
      <div class="header-title">
        <h3>Transaction History</h3>
        <div class="log-stats">
          <span class="stat-item">
            <span class="stat-label">Total:</span>
            <span class="stat-value">{{ logStatistics.total }}</span>
          </span>
          <span class="stat-item success">
            <span class="stat-label">Success:</span>
            <span class="stat-value">{{ logStatistics.successful }}</span>
          </span>
          <span class="stat-item failed">
            <span class="stat-label">Failed:</span>
            <span class="stat-value">{{ logStatistics.failed }}</span>
          </span>
          <span class="stat-item">
            <span class="stat-label">Success Rate:</span>
            <span class="stat-value">{{ logStatistics.successRate }}%</span>
          </span>
        </div>
      </div>
      
      <div class="header-controls">
        <button @click="exportLogs('json')" class="export-btn">
          📥 Export JSON
        </button>
        <button @click="exportLogs('csv')" class="export-btn">
          📊 Export CSV
        </button>
        <button @click="clearLogs" class="clear-btn" :disabled="allTransactionLogs.length === 0">
          🗑️ Clear Logs
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div class="log-filters">
      <div class="filter-group">
        <label for="blockchain-filter">Blockchain:</label>
        <select id="blockchain-filter" v-model="filters.blockchain" @change="applyFilters">
          <option value="">All Blockchains</option>
          <option value="ethereum">Ethereum</option>
          <option value="solana">Solana</option>
          <option value="bitcoin">Bitcoin</option>
          <option value="aptos">Aptos</option>
          <option value="cardano">Cardano</option>
          <option value="sui">Sui</option>
        </select>
      </div>
      
      <div class="filter-group">
        <label for="status-filter">Status:</label>
        <select id="status-filter" v-model="filters.status" @change="applyFilters">
          <option value="">All Statuses</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="pending">Pending</option>
          <option value="confirming">Confirming</option>
          <option value="preparing">Preparing</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
      
      <div class="filter-group">
        <label for="wallet-filter">Wallet:</label>
        <select id="wallet-filter" v-model="filters.walletType" @change="applyFilters">
          <option value="">All Wallets</option>
          <option value="metamask">MetaMask</option>
          <option value="phantom">Phantom</option>
          <option value="coinbase">Coinbase</option>
          <option value="trust">Trust Wallet</option>
          <option value="petra">Petra</option>
          <option value="xverse">Xverse</option>
          <option value="lace">Lace</option>
          <option value="suiet">Suiet</option>
        </select>
      </div>
      
      <div class="filter-group">
        <label for="date-from">From:</label>
        <input id="date-from" type="datetime-local" v-model="filters.dateFrom" @change="applyFilters">
      </div>
      
      <div class="filter-group">
        <label for="date-to">To:</label>
        <input id="date-to" type="datetime-local" v-model="filters.dateTo" @change="applyFilters">
      </div>
      
      <button @click="clearFilters" class="clear-filters-btn">Clear Filters</button>
    </div>

    <!-- Results Count -->
    <div class="results-info">
      <span>Showing {{ filteredLogs.length }} of {{ allTransactionLogs.length }} transactions</span>
      <span v-if="hasActiveFilters" class="filter-indicator">
        (Filtered)
      </span>
    </div>

    <!-- Table -->
    <div class="table-container">
      <table class="transaction-table" v-if="filteredLogs.length > 0">
        <thead>
          <tr>
            <th @click="sortBy('timestamp')" class="sortable">
              Timestamp
              <span class="sort-indicator" :class="getSortClass('timestamp')">↕</span>
            </th>
            <th @click="sortBy('blockchain')" class="sortable">
              Blockchain
              <span class="sort-indicator" :class="getSortClass('blockchain')">↕</span>
            </th>
            <th>Wallet</th>
            <th @click="sortBy('amount')" class="sortable">
              Amount
              <span class="sort-indicator" :class="getSortClass('amount')">↕</span>
            </th>
            <th @click="sortBy('status')" class="sortable">
              Status
              <span class="sort-indicator" :class="getSortClass('status')">↕</span>
            </th>
            <th>Transaction Hash</th>
            <th>Error</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr 
            v-for="log in paginatedLogs" 
            :key="log.logId || log.id"
            :class="['log-row', `status-${log.status}`]"
          >
            <td class="timestamp-cell">
              <div class="timestamp-main">{{ formatTimestamp(log.timestamp) }}</div>
              <div class="timestamp-relative">{{ getRelativeTime(log.timestamp) }}</div>
            </td>
            
            <td class="blockchain-cell">
              <div class="blockchain-info">
                <span class="blockchain-icon">{{ getBlockchainIcon(log.blockchain) }}</span>
                <span class="blockchain-name">{{ formatBlockchainName(log.blockchain) }}</span>
              </div>
            </td>
            
            <td class="wallet-cell">
              <div class="wallet-info">
                <span class="wallet-name">{{ formatWalletName(log.walletType) }}</span>
                <div class="address-snippet" v-if="log.senderAddress">
                  {{ truncateAddress(log.senderAddress) }}
                </div>
              </div>
            </td>
            
            <td class="amount-cell">
              <div class="amount-info">
                <span class="amount-value">{{ formatAmount(log.amount) }}</span>
                <span class="amount-currency">{{ getCurrency(log.blockchain) }}</span>
              </div>
            </td>
            
            <td class="status-cell">
              <div class="status-indicator" :class="`status-${log.status}`">
                <span class="status-icon">{{ getStatusIcon(log.status) }}</span>
                <span class="status-text">{{ formatStatus(log.status) }}</span>
              </div>
            </td>
            
            <td class="hash-cell">
              <div class="hash-info" v-if="log.txHash">
                <span class="hash-value">{{ truncateHash(log.txHash) }}</span>
                <button 
                  @click="copyToClipboard(log.txHash)" 
                  class="copy-btn"
                  title="Copy full hash"
                >
                  📋
                </button>
                <a 
                  :href="getExplorerUrl(log.txHash, log.blockchain)" 
                  target="_blank" 
                  class="explorer-link"
                  title="View on explorer"
                  v-if="getExplorerUrl(log.txHash, log.blockchain)"
                >
                  🔗
                </a>
              </div>
              <span v-else class="no-hash">-</span>
            </td>
            
            <td class="error-cell">
              <div class="error-info" v-if="log.errorMessage">
                <span class="error-text" :title="log.errorMessage">
                  {{ truncateError(log.errorMessage) }}
                </span>
                <button 
                  @click="showFullError(log.errorMessage)" 
                  class="show-error-btn"
                  title="Show full error"
                >
                  ⚠️
                </button>
              </div>
              <span v-else class="no-error">-</span>
            </td>
            
            <td class="actions-cell">
              <div class="action-buttons">
                <button @click="showLogDetails(log)" class="details-btn" title="View details">
                  👁️
                </button>
                <button 
                  @click="retryTransaction(log)" 
                  class="retry-btn" 
                  v-if="log.status === 'failed'"
                  title="Retry transaction"
                >
                  🔄
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      
      <!-- Empty State -->
      <div v-else class="empty-state">
        <div class="empty-icon">📜</div>
        <h4>No Transaction Logs</h4>
        <p v-if="hasActiveFilters">
          No transactions match the current filters.
          <button @click="clearFilters" class="clear-filters-link">Clear filters</button>
        </p>
        <p v-else>
          Transaction logs will appear here after you make transactions.
        </p>
      </div>
    </div>

    <!-- Pagination -->
    <div class="pagination" v-if="totalPages > 1">
      <button 
        @click="goToPage(currentPage - 1)" 
        :disabled="currentPage === 1"
        class="page-btn"
      >
        ← Previous
      </button>
      
      <span class="page-info">
        Page {{ currentPage }} of {{ totalPages }}
      </span>
      
      <button 
        @click="goToPage(currentPage + 1)" 
        :disabled="currentPage === totalPages"
        class="page-btn"
      >
        Next →
      </button>
      
      <div class="page-size-selector">
        <label for="page-size">Show:</label>
        <select id="page-size" v-model="pageSize" @change="currentPage = 1">
          <option value="10">10</option>
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
        <span>per page</span>
      </div>
    </div>

    <!-- Log Details Modal -->
    <div v-if="selectedLog" class="modal-overlay" @click="closeModal">
      <div class="log-details-modal" @click.stop>
        <div class="modal-header">
          <h3>Transaction Details</h3>
          <button @click="closeModal" class="close-btn">✕</button>
        </div>
        <div class="modal-content">
          <div class="detail-group">
            <label>Transaction ID:</label>
            <span class="monospace">{{ selectedLog.id }}</span>
          </div>
          <div class="detail-group">
            <label>Blockchain:</label>
            <span>{{ formatBlockchainName(selectedLog.blockchain) }}</span>
          </div>
          <div class="detail-group">
            <label>Wallet Type:</label>
            <span>{{ formatWalletName(selectedLog.walletType) }}</span>
          </div>
          <div class="detail-group">
            <label>Amount:</label>
            <span>{{ formatAmount(selectedLog.amount) }} {{ getCurrency(selectedLog.blockchain) }}</span>
          </div>
          <div class="detail-group">
            <label>Status:</label>
            <span :class="`status-${selectedLog.status}`">{{ formatStatus(selectedLog.status) }}</span>
          </div>
          <div class="detail-group" v-if="selectedLog.txHash">
            <label>Transaction Hash:</label>
            <span class="monospace">{{ selectedLog.txHash }}</span>
          </div>
          <div class="detail-group" v-if="selectedLog.senderAddress">
            <label>From Address:</label>
            <span class="monospace">{{ selectedLog.senderAddress }}</span>
          </div>
          <div class="detail-group" v-if="selectedLog.recipientAddress">
            <label>To Address:</label>
            <span class="monospace">{{ selectedLog.recipientAddress }}</span>
          </div>
          <div class="detail-group" v-if="selectedLog.errorMessage">
            <label>Error Message:</label>
            <span class="error-message">{{ selectedLog.errorMessage }}</span>
          </div>
          <div class="detail-group">
            <label>Timestamp:</label>
            <span>{{ formatFullTimestamp(selectedLog.timestamp) }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useTransactionStatusStore } from '../../stores/transactionStatus.js';

// Store
const transactionStore = useTransactionStatusStore();

// Reactive data
const filters = ref({
  blockchain: '',
  status: '',
  walletType: '',
  dateFrom: '',
  dateTo: ''
});

const sortField = ref('timestamp');
const sortDirection = ref('desc');
const currentPage = ref(1);
const pageSize = ref(25);
const selectedLog = ref(null);

// Computed properties
const allTransactionLogs = computed(() => transactionStore.allTransactionLogs);
const logStatistics = computed(() => transactionStore.logStatistics);

const hasActiveFilters = computed(() => {
  return Object.values(filters.value).some(filter => filter !== '');
});

const filteredLogs = computed(() => {
  return transactionStore.getTransactionLogs(filters.value);
});

const sortedLogs = computed(() => {
  const logs = [...filteredLogs.value];
  
  logs.sort((a, b) => {
    let aValue = a[sortField.value];
    let bValue = b[sortField.value];
    
    // Handle different data types
    if (sortField.value === 'timestamp') {
      aValue = new Date(aValue);
      bValue = new Date(bValue);
    } else if (sortField.value === 'amount') {
      aValue = parseFloat(aValue) || 0;
      bValue = parseFloat(bValue) || 0;
    } else {
      aValue = String(aValue).toLowerCase();
      bValue = String(bValue).toLowerCase();
    }
    
    if (sortDirection.value === 'asc') {
      return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
    } else {
      return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
    }
  });
  
  return logs;
});

const totalPages = computed(() => {
  return Math.ceil(sortedLogs.value.length / pageSize.value);
});

const paginatedLogs = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return sortedLogs.value.slice(start, end);
});

// Methods
function applyFilters() {
  currentPage.value = 1;
}

function clearFilters() {
  filters.value = {
    blockchain: '',
    status: '',
    walletType: '',
    dateFrom: '',
    dateTo: ''
  };
  currentPage.value = 1;
}

function sortBy(field) {
  if (sortField.value === field) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortField.value = field;
    sortDirection.value = 'desc';
  }
}

function getSortClass(field) {
  if (sortField.value !== field) return '';
  return sortDirection.value === 'asc' ? 'sort-asc' : 'sort-desc';
}

function goToPage(page) {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page;
  }
}

function showLogDetails(log) {
  selectedLog.value = log;
}

function closeModal() {
  selectedLog.value = null;
}

function retryTransaction(log) {
  // This would trigger a retry of the failed transaction
  console.log('Retry transaction:', log.id);
  // Implementation would depend on the transaction retry mechanism
}

function exportLogs(format) {
  const data = transactionStore.exportTransactionLogs(format);
  const blob = new Blob([data], { 
    type: format === 'json' ? 'application/json' : 'text/csv' 
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transaction-logs-${new Date().toISOString().split('T')[0]}.${format}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function clearLogs() {
  if (confirm('Are you sure you want to clear all transaction logs? This action cannot be undone.')) {
    transactionStore.clearTransactionLogs();
  }
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    console.log('Copied to clipboard:', text);
  });
}

function showFullError(errorMessage) {
  alert(errorMessage);
}

// Formatting functions
function formatTimestamp(timestamp) {
  return new Date(timestamp).toLocaleString();
}

function formatFullTimestamp(timestamp) {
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

function getRelativeTime(timestamp) {
  const now = new Date();
  const time = new Date(timestamp);
  const diffMs = now - time;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

function formatBlockchainName(blockchain) {
  const names = {
    ethereum: 'Ethereum',
    solana: 'Solana',
    bitcoin: 'Bitcoin',
    aptos: 'Aptos',
    cardano: 'Cardano',
    sui: 'Sui'
  };
  return names[blockchain.toLowerCase()] || blockchain;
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
    suiet: 'Suiet',
    eternl: 'Eternl',
    yoroi: 'Yoroi'
  };
  return names[walletType?.toLowerCase()] || walletType;
}

function formatStatus(status) {
  const statuses = {
    preparing: 'Preparing',
    pending: 'Pending',
    confirming: 'Confirming',
    success: 'Success',
    failed: 'Failed',
    cancelled: 'Cancelled'
  };
  return statuses[status] || status;
}

function formatAmount(amount) {
  if (!amount) return '0';
  const num = parseFloat(amount);
  if (num >= 1) {
    return num.toFixed(6);
  } else {
    return num.toFixed(8);
  }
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

function getBlockchainIcon(blockchain) {
  const icons = {
    ethereum: '⟠',
    solana: '◎',
    bitcoin: '₿',
    aptos: '🔺',
    cardano: '₳',
    sui: '🌊'
  };
  return icons[blockchain.toLowerCase()] || '🔗';
}

function getStatusIcon(status) {
  const icons = {
    preparing: '⏳',
    pending: '🔄',
    confirming: '⏱️',
    success: '✅',
    failed: '❌',
    cancelled: '🚫'
  };
  return icons[status] || '❓';
}

function truncateAddress(address) {
  if (!address) return '';
  return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
}

function truncateHash(hash) {
  if (!hash) return '';
  return `${hash.substring(0, 10)}...${hash.substring(hash.length - 6)}`;
}

function truncateError(error) {
  if (!error) return '';
  return error.length > 50 ? `${error.substring(0, 50)}...` : error;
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

// Lifecycle
onMounted(() => {
  console.log('[TX_LOG_TABLE] Transaction log table mounted');
});
</script>

<style scoped>
.transaction-log-table {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  padding: 20px;
  margin: 20px 0;
}

.log-table-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 15px;
}

.header-title h3 {
  margin: 0 0 10px 0;
  color: #333;
  font-size: 1.5rem;
}

.log-stats {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}

.stat-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.stat-label {
  font-size: 0.8rem;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-value {
  font-size: 1.2rem;
  font-weight: bold;
  color: #333;
}

.stat-item.success .stat-value {
  color: #22c55e;
}

.stat-item.failed .stat-value {
  color: #ef4444;
}

.header-controls {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.export-btn, .clear-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.export-btn {
  background: #3b82f6;
  color: white;
}

.export-btn:hover {
  background: #2563eb;
}

.clear-btn {
  background: #ef4444;
  color: white;
}

.clear-btn:hover:not(:disabled) {
  background: #dc2626;
}

.clear-btn:disabled {
  background: #d1d5db;
  cursor: not-allowed;
}

.log-filters {
  display: flex;
  gap: 15px;
  flex-wrap: wrap;
  background: #f8fafc;
  padding: 15px;
  border-radius: 8px;
  margin-bottom: 20px;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 120px;
}

.filter-group label {
  font-size: 0.8rem;
  color: #666;
  font-weight: 500;
}

.filter-group select,
.filter-group input {
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  font-size: 0.9rem;
}

.clear-filters-btn {
  align-self: flex-end;
  padding: 6px 12px;
  background: #6b7280;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9rem;
}

.results-info {
  margin-bottom: 15px;
  color: #666;
  font-size: 0.9rem;
}

.filter-indicator {
  color: #3b82f6;
  font-weight: 500;
}

.table-container {
  overflow-x: auto;
}

.transaction-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

.transaction-table th {
  background: #f8fafc;
  padding: 12px 8px;
  text-align: left;
  font-weight: 600;
  color: #374151;
  border-bottom: 2px solid #e5e7eb;
  white-space: nowrap;
}

.transaction-table th.sortable {
  cursor: pointer;
  user-select: none;
  position: relative;
}

.transaction-table th.sortable:hover {
  background: #f1f5f9;
}

.sort-indicator {
  margin-left: 5px;
  color: #9ca3af;
}

.sort-indicator.sort-asc {
  color: #3b82f6;
}

.sort-indicator.sort-desc {
  color: #3b82f6;
  transform: rotate(180deg);
  display: inline-block;
}

.transaction-table td {
  padding: 12px 8px;
  border-bottom: 1px solid #e5e7eb;
  vertical-align: top;
}

.log-row.status-success {
  background: rgba(34, 197, 94, 0.05);
}

.log-row.status-failed {
  background: rgba(239, 68, 68, 0.05);
}

.log-row.status-pending,
.log-row.status-confirming {
  background: rgba(59, 130, 246, 0.05);
}

.timestamp-cell {
  min-width: 140px;
}

.timestamp-main {
  font-weight: 500;
  color: #374151;
}

.timestamp-relative {
  font-size: 0.8rem;
  color: #9ca3af;
}

.blockchain-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.blockchain-icon {
  font-size: 1.2rem;
}

.wallet-info {
  min-width: 100px;
}

.wallet-name {
  font-weight: 500;
  color: #374151;
}

.address-snippet {
  font-size: 0.8rem;
  color: #9ca3af;
  font-family: monospace;
}

.amount-info {
  text-align: right;
}

.amount-value {
  font-weight: 600;
  color: #374151;
}

.amount-currency {
  font-size: 0.8rem;
  color: #9ca3af;
  margin-left: 4px;
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 500;
}

.status-indicator.status-success {
  background: rgba(34, 197, 94, 0.1);
  color: #166534;
}

.status-indicator.status-failed {
  background: rgba(239, 68, 68, 0.1);
  color: #991b1b;
}

.status-indicator.status-pending,
.status-indicator.status-confirming {
  background: rgba(59, 130, 246, 0.1);
  color: #1e40af;
}

.status-indicator.status-preparing {
  background: rgba(156, 163, 175, 0.1);
  color: #374151;
}

.hash-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.hash-value {
  font-family: monospace;
  font-size: 0.8rem;
  color: #374151;
}

.copy-btn, .explorer-link, .show-error-btn {
  background: none;
  border: none;
  cursor: pointer;
  padding: 2px;
  border-radius: 3px;
  font-size: 0.8rem;
}

.copy-btn:hover, .explorer-link:hover, .show-error-btn:hover {
  background: #f3f4f6;
}

.error-info {
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 200px;
}

.error-text {
  color: #ef4444;
  font-size: 0.8rem;
}

.action-buttons {
  display: flex;
  gap: 6px;
}

.details-btn, .retry-btn {
  background: none;
  border: 1px solid #d1d5db;
  border-radius: 4px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 0.8rem;
}

.details-btn:hover {
  background: #f3f4f6;
}

.retry-btn {
  background: #fbbf24;
  color: white;
  border-color: #f59e0b;
}

.retry-btn:hover {
  background: #f59e0b;
}

.no-hash, .no-error {
  color: #9ca3af;
  font-style: italic;
}

.empty-state {
  text-align: center;
  padding: 60px 20px;
  color: #9ca3af;
}

.empty-icon {
  font-size: 3rem;
  margin-bottom: 15px;
}

.empty-state h4 {
  margin: 0 0 10px 0;
  color: #374151;
}

.clear-filters-link {
  background: none;
  border: none;
  color: #3b82f6;
  cursor: pointer;
  text-decoration: underline;
}

.pagination {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid #e5e7eb;
}

.page-btn {
  padding: 8px 16px;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.page-btn:hover:not(:disabled) {
  background: #2563eb;
}

.page-btn:disabled {
  background: #d1d5db;
  cursor: not-allowed;
}

.page-info {
  font-weight: 500;
  color: #374151;
}

.page-size-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.page-size-selector select {
  padding: 4px 8px;
  border: 1px solid #d1d5db;
  border-radius: 4px;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.log-details-modal {
  background: white;
  border-radius: 12px;
  padding: 20px;
  max-width: 600px;
  width: 90%;
  max-height: 80vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid #e5e7eb;
}

.modal-header h3 {
  margin: 0;
  color: #374151;
}

.close-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  cursor: pointer;
  color: #9ca3af;
}

.close-btn:hover {
  color: #374151;
}

.detail-group {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 10px;
  margin-bottom: 15px;
  align-items: start;
}

.detail-group label {
  font-weight: 500;
  color: #374151;
}

.monospace {
  font-family: monospace;
  font-size: 0.9rem;
  background: #f8fafc;
  padding: 4px 8px;
  border-radius: 4px;
  word-break: break-all;
}

.error-message {
  color: #ef4444;
  background: #fef2f2;
  padding: 8px;
  border-radius: 4px;
  font-size: 0.9rem;
}

@media (max-width: 768px) {
  .log-table-header {
    flex-direction: column;
    align-items: stretch;
  }
  
  .log-stats {
    justify-content: space-between;
  }
  
  .log-filters {
    flex-direction: column;
  }
  
  .filter-group {
    min-width: auto;
  }
  
  .pagination {
    flex-direction: column;
    gap: 15px;
  }
  
  .detail-group {
    grid-template-columns: 1fr;
    gap: 5px;
  }
  
  .table-container {
    font-size: 0.8rem;
  }
  
  .transaction-table th,
  .transaction-table td {
    padding: 8px 4px;
  }
}
</style>
