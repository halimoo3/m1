////////////////////////////////////////////////////////////////////////
// Chain-Specific Error Handler
// Detects, categorizes, and formats blockchain-specific errors
////////////////////////////////////////////////////////////////////////

/**
 * Error Categories
 */
export const ERROR_CATEGORIES = {
  INSUFFICIENT_FUNDS: 'insufficient_funds',
  NETWORK_ERROR: 'network_error',
  VALIDATION_ERROR: 'validation_error',
  WALLET_ERROR: 'wallet_error',
  CONTRACT_ERROR: 'contract_error',
  GAS_ERROR: 'gas_error',
  SIGNATURE_ERROR: 'signature_error',
  TIMEOUT_ERROR: 'timeout_error',
  UNKNOWN_ERROR: 'unknown_error'
};

/**
 * Error Severity Levels
 */
export const ERROR_SEVERITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical'
};

/**
 * Chain-specific error patterns and handlers
 */
const CHAIN_ERROR_PATTERNS = {
  ethereum: {
    patterns: [
      {
        pattern: /insufficient funds/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient ETH balance to complete the transaction',
        actionable: 'Add more ETH to your wallet or reduce the transaction amount',
        code: 'ETH_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /gas price too low|underpriced/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Gas price is too low for network congestion',
        actionable: 'Increase gas price and try again',
        code: 'ETH_LOW_GAS_PRICE'
      },
      {
        pattern: /gas limit too low|intrinsic gas too low/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Gas limit is too low for this transaction',
        actionable: 'Increase gas limit and try again',
        code: 'ETH_LOW_GAS_LIMIT'
      },
      {
        pattern: /nonce too low/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction nonce is outdated',
        actionable: 'Wait for pending transactions to complete or refresh and try again',
        code: 'ETH_NONCE_TOO_LOW'
      },
      {
        pattern: /user rejected|user denied/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in MetaMask to continue',
        code: 'ETH_USER_REJECTED'
      },
      {
        pattern: /network error|failed to fetch/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Network connection issue',
        actionable: 'Check your internet connection and try again',
        code: 'ETH_NETWORK_ERROR'
      },
      {
        pattern: /execution reverted/i,
        category: ERROR_CATEGORIES.CONTRACT_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Smart contract execution failed',
        actionable: 'The contract rejected this transaction. Check contract conditions',
        code: 'ETH_CONTRACT_REVERT'
      }
    ]
  },

  solana: {
    patterns: [
      {
        pattern: /insufficient funds|not enough SOL/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient SOL balance to complete the transaction',
        actionable: 'Add more SOL to your wallet or reduce the transaction amount',
        code: 'SOL_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /0x1.*insufficient funds for rent/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient SOL for account rent',
        actionable: 'You need at least 0.00203928 SOL for account creation',
        code: 'SOL_INSUFFICIENT_RENT'
      },
      {
        pattern: /user rejected|user cancelled/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in Phantom to continue',
        code: 'SOL_USER_REJECTED'
      },
      {
        pattern: /blockhash not found|block height exceeded/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction expired',
        actionable: 'Transaction took too long. Please try again',
        code: 'SOL_BLOCKHASH_EXPIRED'
      },
      {
        pattern: /wallet not connected|wallet is locked/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Wallet is not connected or locked',
        actionable: 'Unlock and connect your Phantom wallet',
        code: 'SOL_WALLET_LOCKED'
      },
      {
        pattern: /network error|rpc error/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Solana network connection issue',
        actionable: 'Network is congested. Try again in a few moments',
        code: 'SOL_NETWORK_ERROR'
      },
      {
        pattern: /transaction simulation failed/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Transaction simulation failed',
        actionable: 'Check recipient address and transaction details',
        code: 'SOL_SIMULATION_FAILED'
      }
    ]
  },

  bitcoin: {
    patterns: [
      {
        pattern: /insufficient funds|not enough bitcoin/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient BTC balance to complete the transaction',
        actionable: 'Add more BTC to your wallet or reduce the transaction amount',
        code: 'BTC_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /fee too low|fee rate too low/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction fee is too low',
        actionable: 'Increase the transaction fee for faster confirmation',
        code: 'BTC_LOW_FEE'
      },
      {
        pattern: /user rejected|user cancelled/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in your Bitcoin wallet',
        code: 'BTC_USER_REJECTED'
      },
      {
        pattern: /invalid address|malformed address/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Invalid Bitcoin address',
        actionable: 'Check the recipient address format',
        code: 'BTC_INVALID_ADDRESS'
      },
      {
        pattern: /network error|connection failed/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Bitcoin network connection issue',
        actionable: 'Check your connection and try again',
        code: 'BTC_NETWORK_ERROR'
      },
      {
        pattern: /transaction already exists|duplicate/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction already submitted',
        actionable: 'This transaction is already in the mempool',
        code: 'BTC_DUPLICATE_TX'
      }
    ]
  },

  aptos: {
    patterns: [
      {
        pattern: /insufficient balance|insufficient funds/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient APT balance to complete the transaction',
        actionable: 'Add more APT to your wallet or reduce the transaction amount',
        code: 'APT_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /sequence number/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction sequence number issue',
        actionable: 'Wait for pending transactions to complete',
        code: 'APT_SEQUENCE_ERROR'
      },
      {
        pattern: /user rejected|user denied/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in Petra wallet',
        code: 'APT_USER_REJECTED'
      },
      {
        pattern: /invalid account|account not found/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Invalid Aptos account',
        actionable: 'Check the recipient address format',
        code: 'APT_INVALID_ACCOUNT'
      },
      {
        pattern: /gas exceeded|out of gas/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction ran out of gas',
        actionable: 'Increase gas limit and try again',
        code: 'APT_OUT_OF_GAS'
      },
      {
        pattern: /network error|node unavailable/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Aptos network connection issue',
        actionable: 'Network is busy. Try again in a moment',
        code: 'APT_NETWORK_ERROR'
      }
    ]
  },

  cardano: {
    patterns: [
      {
        pattern: /utxonotfound|insufficient funds/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient ADA balance to complete the transaction',
        actionable: 'Add more ADA to your wallet or reduce the transaction amount',
        code: 'ADA_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /user rejected|user declined/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in your Cardano wallet',
        code: 'ADA_USER_REJECTED'
      },
      {
        pattern: /invalid address|malformed address/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Invalid Cardano address',
        actionable: 'Check the recipient address format',
        code: 'ADA_INVALID_ADDRESS'
      },
      {
        pattern: /fee too small|minimum fee/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Transaction fee too small',
        actionable: 'Increase transaction fee and try again',
        code: 'ADA_LOW_FEE'
      },
      {
        pattern: /network error|connection timeout/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Cardano network connection issue',
        actionable: 'Check network status and try again',
        code: 'ADA_NETWORK_ERROR'
      },
      {
        pattern: /wallet not found|wallet not connected/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Cardano wallet not connected',
        actionable: 'Connect your Cardano wallet and try again',
        code: 'ADA_WALLET_NOT_CONNECTED'
      }
    ]
  },

  sui: {
    patterns: [
      {
        pattern: /insufficient funds|not enough sui/i,
        category: ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Insufficient SUI balance to complete the transaction',
        actionable: 'Add more SUI to your wallet or reduce the transaction amount',
        code: 'SUI_INSUFFICIENT_FUNDS'
      },
      {
        pattern: /user rejected|user cancelled/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.LOW,
        userMessage: 'Transaction was rejected in your wallet',
        actionable: 'Approve the transaction in Suiet wallet',
        code: 'SUI_USER_REJECTED'
      },
      {
        pattern: /invalid object|object not found/i,
        category: ERROR_CATEGORIES.VALIDATION_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Invalid Sui object reference',
        actionable: 'Check transaction details and try again',
        code: 'SUI_INVALID_OBJECT'
      },
      {
        pattern: /gas budget exceeded|insufficient gas/i,
        category: ERROR_CATEGORIES.GAS_ERROR,
        severity: ERROR_SEVERITY.MEDIUM,
        userMessage: 'Gas budget exceeded',
        actionable: 'Increase gas budget and try again',
        code: 'SUI_GAS_EXCEEDED'
      },
      {
        pattern: /network error|rpc failed/i,
        category: ERROR_CATEGORIES.NETWORK_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Sui network connection issue',
        actionable: 'Network is busy. Try again shortly',
        code: 'SUI_NETWORK_ERROR'
      },
      {
        pattern: /wallet locked|wallet not available/i,
        category: ERROR_CATEGORIES.WALLET_ERROR,
        severity: ERROR_SEVERITY.HIGH,
        userMessage: 'Sui wallet is locked or unavailable',
        actionable: 'Unlock your Sui wallet and try again',
        code: 'SUI_WALLET_LOCKED'
      }
    ]
  }
};

/**
 * Chain-specific Error Handler Class
 */
export class ChainErrorHandler {
  
  /**
   * Analyze error and return structured error information
   * @param {string} blockchain - The blockchain name
   * @param {Error|string} error - The error object or message
   * @param {Object} transactionData - Additional transaction context
   * @returns {Object} Structured error information
   */
  static analyzeError(blockchain, error, transactionData = {}) {
    const errorMessage = typeof error === 'string' ? error : error?.message || 'Unknown error';
    const chainPatterns = CHAIN_ERROR_PATTERNS[blockchain.toLowerCase()];
    
    console.log(`[CHAIN_ERROR] Analyzing ${blockchain} error:`, errorMessage);
    
    if (!chainPatterns) {
      return this.createGenericError(blockchain, errorMessage, transactionData);
    }
    
    // Find matching pattern
    for (const patternConfig of chainPatterns.patterns) {
      if (patternConfig.pattern.test(errorMessage)) {
        console.log(`[CHAIN_ERROR] Matched pattern: ${patternConfig.code}`);
        
        return {
          blockchain,
          originalError: errorMessage,
          category: patternConfig.category,
          severity: patternConfig.severity,
          userMessage: patternConfig.userMessage,
          actionableAdvice: patternConfig.actionable,
          errorCode: patternConfig.code,
          timestamp: new Date().toISOString(),
          transactionData,
          isKnownError: true,
          retryable: this.isRetryable(patternConfig.category),
          userFriendly: true
        };
      }
    }
    
    // No pattern matched, create generic error
    return this.createGenericError(blockchain, errorMessage, transactionData);
  }
  
  /**
   * Create generic error for unknown errors
   */
  static createGenericError(blockchain, errorMessage, transactionData) {
    const chainName = this.getChainDisplayName(blockchain);
    
    return {
      blockchain,
      originalError: errorMessage,
      category: ERROR_CATEGORIES.UNKNOWN_ERROR,
      severity: ERROR_SEVERITY.MEDIUM,
      userMessage: `${chainName} transaction failed`,
      actionableAdvice: 'Please try again or contact support if the issue persists',
      errorCode: `${blockchain.toUpperCase()}_UNKNOWN_ERROR`,
      timestamp: new Date().toISOString(),
      transactionData,
      isKnownError: false,
      retryable: true,
      userFriendly: true
    };
  }
  
  /**
   * Determine if error is retryable
   */
  static isRetryable(category) {
    const nonRetryableCategories = [
      ERROR_CATEGORIES.INSUFFICIENT_FUNDS,
      ERROR_CATEGORIES.VALIDATION_ERROR,
      ERROR_CATEGORIES.WALLET_ERROR
    ];
    
    return !nonRetryableCategories.includes(category);
  }
  
  /**
   * Get user-friendly chain name
   */
  static getChainDisplayName(blockchain) {
    const displayNames = {
      ethereum: 'Ethereum',
      solana: 'Solana',
      bitcoin: 'Bitcoin',
      aptos: 'Aptos',
      cardano: 'Cardano',
      sui: 'Sui'
    };
    
    return displayNames[blockchain.toLowerCase()] || blockchain;
  }
  
  /**
   * Get severity color for UI
   */
  static getSeverityColor(severity) {
    const colors = {
      [ERROR_SEVERITY.LOW]: '#28a745',
      [ERROR_SEVERITY.MEDIUM]: '#ffc107',
      [ERROR_SEVERITY.HIGH]: '#fd7e14',
      [ERROR_SEVERITY.CRITICAL]: '#dc3545'
    };
    
    return colors[severity] || colors[ERROR_SEVERITY.MEDIUM];
  }
  
  /**
   * Get category icon for UI
   */
  static getCategoryIcon(category) {
    const icons = {
      [ERROR_CATEGORIES.INSUFFICIENT_FUNDS]: '💳',
      [ERROR_CATEGORIES.NETWORK_ERROR]: '🌐',
      [ERROR_CATEGORIES.VALIDATION_ERROR]: '⚠️',
      [ERROR_CATEGORIES.WALLET_ERROR]: '👛',
      [ERROR_CATEGORIES.CONTRACT_ERROR]: '📄',
      [ERROR_CATEGORIES.GAS_ERROR]: '⛽',
      [ERROR_CATEGORIES.SIGNATURE_ERROR]: '✍️',
      [ERROR_CATEGORIES.TIMEOUT_ERROR]: '⏰',
      [ERROR_CATEGORIES.UNKNOWN_ERROR]: '❓'
    };
    
    return icons[category] || '❓';
  }
  
  /**
   * Create user notification data
   */
  static createNotification(errorInfo) {
    return {
      id: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: 'error',
      title: `${this.getChainDisplayName(errorInfo.blockchain)} Transaction Failed`,
      message: errorInfo.userMessage,
      action: errorInfo.actionableAdvice,
      severity: errorInfo.severity,
      category: errorInfo.category,
      errorCode: errorInfo.errorCode,
      icon: this.getCategoryIcon(errorInfo.category),
      color: this.getSeverityColor(errorInfo.severity),
      retryable: errorInfo.retryable,
      timestamp: errorInfo.timestamp,
      autoHide: errorInfo.severity === ERROR_SEVERITY.LOW,
      duration: this.getNotificationDuration(errorInfo.severity)
    };
  }
  
  /**
   * Get notification display duration based on severity
   */
  static getNotificationDuration(severity) {
    const durations = {
      [ERROR_SEVERITY.LOW]: 3000,
      [ERROR_SEVERITY.MEDIUM]: 5000,
      [ERROR_SEVERITY.HIGH]: 8000,
      [ERROR_SEVERITY.CRITICAL]: 0 // Never auto-hide
    };
    
    return durations[severity] || 5000;
  }
  
  /**
   * Check if error suggests wallet connection issue
   */
  static isWalletConnectionIssue(errorInfo) {
    return [
      ERROR_CATEGORIES.WALLET_ERROR,
      ERROR_CATEGORIES.SIGNATURE_ERROR
    ].includes(errorInfo.category) || 
    errorInfo.errorCode.includes('WALLET') || 
    errorInfo.errorCode.includes('USER_REJECTED');
  }
  
  /**
   * Get recovery suggestions based on error
   */
  static getRecoverySuggestions(errorInfo) {
    const suggestions = {
      [ERROR_CATEGORIES.INSUFFICIENT_FUNDS]: [
        'Add more funds to your wallet',
        'Reduce transaction amount',
        'Check token balance'
      ],
      [ERROR_CATEGORIES.NETWORK_ERROR]: [
        'Check internet connection',
        'Try again in a few minutes',
        'Switch to different RPC endpoint'
      ],
      [ERROR_CATEGORIES.GAS_ERROR]: [
        'Increase gas price/limit',
        'Wait for network congestion to reduce',
        'Try during off-peak hours'
      ],
      [ERROR_CATEGORIES.WALLET_ERROR]: [
        'Unlock your wallet',
        'Reconnect wallet',
        'Approve the transaction'
      ],
      [ERROR_CATEGORIES.VALIDATION_ERROR]: [
        'Check transaction details',
        'Verify recipient address',
        'Wait for pending transactions'
      ]
    };
    
    return suggestions[errorInfo.category] || [
      'Try the transaction again',
      'Contact support if issue persists'
    ];
  }
}

/**
 * Quick error analysis function
 */
export function analyzeChainError(blockchain, error, transactionData = {}) {
  return ChainErrorHandler.analyzeError(blockchain, error, transactionData);
}

/**
 * Create notification from error
 */
export function createErrorNotification(blockchain, error, transactionData = {}) {
  const errorInfo = ChainErrorHandler.analyzeError(blockchain, error, transactionData);
  return ChainErrorHandler.createNotification(errorInfo);
}

export default ChainErrorHandler;
