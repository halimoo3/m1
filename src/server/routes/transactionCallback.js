////////////////////////////////////////////////////////////////////////
// Transaction Callback Routes
// Backend endpoints for handling transaction lifecycle callbacks
////////////////////////////////////////////////////////////////////////

const express = require('express');
const jwt = require('jsonwebtoken');
const { promisify } = require('util');
const router = express.Router();

// Import utilities
const { authenticateToken } = require('../scripts/jwt.js');
const { logData, getData } = require('../scripts/data.js');

////////////////////////////////////////////////////////////////////////
// Callback Event Types
////////////////////////////////////////////////////////////////////////

const CALLBACK_EVENTS = {
  TRANSACTION_STARTED: 'transaction_started',
  TRANSACTION_SUBMITTED: 'transaction_submitted',
  TRANSACTION_CONFIRMED: 'transaction_confirmed',
  TRANSACTION_SUCCESS: 'transaction_success',
  TRANSACTION_FAILED: 'transaction_failed',
  TRANSACTION_CANCELLED: 'transaction_cancelled',
  TRANSACTION_TIMEOUT: 'transaction_timeout'
};

////////////////////////////////////////////////////////////////////////
// Callback Data Validation
////////////////////////////////////////////////////////////////////////

function validateCallbackData(data) {
  const required = ['event', 'blockchain', 'status', 'timestamp'];
  const missing = required.filter(field => !data[field]);
  
  if (missing.length > 0) {
    return {
      valid: false,
      error: `Missing required fields: ${missing.join(', ')}`
    };
  }

  const validEvents = Object.values(CALLBACK_EVENTS);
  if (!validEvents.includes(data.event)) {
    return {
      valid: false,
      error: `Invalid event type: ${data.event}`
    };
  }

  const validBlockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
  if (!validBlockchains.includes(data.blockchain.toLowerCase())) {
    return {
      valid: false,
      error: `Unsupported blockchain: ${data.blockchain}`
    };
  }

  return { valid: true };
}

////////////////////////////////////////////////////////////////////////
// Transaction Callback Endpoint
////////////////////////////////////////////////////////////////////////

/**
 * POST /api/transaction/callback
 * Handles transaction lifecycle callbacks from the frontend
 */
router.post('/callback', authenticateToken, async (req, res) => {
  const startTime = Date.now();
  
  try {
    console.log('[CALLBACK_ENDPOINT] Received transaction callback:', {
      event: req.body.event,
      blockchain: req.body.blockchain,
      status: req.body.status,
      txHash: req.body.txHash?.substring(0, 10) + '...' || 'N/A'
    });

    const callbackData = {
      ...req.body,
      receivedAt: new Date().toISOString(),
      userAddress: req.user?.address || req.body.userAddress || 'unknown',
      userId: req.user?.id || 'anonymous',
      ipAddress: req.ip || req.connection?.remoteAddress,
      userAgent: req.get('User-Agent'),
      requestId: `callback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
    };

    // Validate callback data
    const validation = validateCallbackData(callbackData);
    if (!validation.valid) {
      console.error('[CALLBACK_ENDPOINT] Validation failed:', validation.error);
      return res.status(400).json({
        success: false,
        error: validation.error,
        code: 'VALIDATION_ERROR'
      });
    }

    // Process the callback based on event type
    const processResult = await processTransactionCallback(callbackData);

    // Log the callback to data store
    await logTransactionCallback(callbackData, processResult);

    // Emit WebSocket event if available
    if (req.app.get('io')) {
      emitWebSocketUpdate(req.app.get('io'), callbackData);
    }

    // Update transaction statistics
    await updateTransactionStatistics(callbackData);

    const processingTime = Date.now() - startTime;
    console.log(`[CALLBACK_ENDPOINT] Processed ${callbackData.event} callback in ${processingTime}ms`);

    res.json({
      success: true,
      message: 'Transaction callback processed successfully',
      data: {
        requestId: callbackData.requestId,
        processed: true,
        processingTime,
        event: callbackData.event,
        blockchain: callbackData.blockchain
      }
    });

  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error('[CALLBACK_ENDPOINT] Error processing callback:', error);

    // Log the error
    try {
      await logData('transaction_callback_errors', {
        error: error.message,
        stack: error.stack,
        requestBody: req.body,
        timestamp: new Date().toISOString(),
        processingTime,
        userAddress: req.user?.address
      });
    } catch (logError) {
      console.error('[CALLBACK_ENDPOINT] Failed to log error:', logError);
    }

    res.status(500).json({
      success: false,
      error: 'Internal server error processing callback',
      code: 'PROCESSING_ERROR',
      requestId: req.body.requestId || 'unknown'
    });
  }
});

////////////////////////////////////////////////////////////////////////
// Callback Processing Functions
////////////////////////////////////////////////////////////////////////

/**
 * Process transaction callback based on event type
 */
async function processTransactionCallback(callbackData) {
  const { event, blockchain, status, txHash } = callbackData;
  
  console.log(`[CALLBACK_PROCESSOR] Processing ${event} for ${blockchain}`);

  const result = {
    processed: true,
    actions: [],
    metrics: {},
    notifications: []
  };

  try {
    switch (event) {
      case CALLBACK_EVENTS.TRANSACTION_STARTED:
        result.actions.push(await handleTransactionStarted(callbackData));
        break;

      case CALLBACK_EVENTS.TRANSACTION_SUBMITTED:
        result.actions.push(await handleTransactionSubmitted(callbackData));
        break;

      case CALLBACK_EVENTS.TRANSACTION_SUCCESS:
        result.actions.push(await handleTransactionSuccess(callbackData));
        result.metrics = await calculateSuccessMetrics(callbackData);
        break;

      case CALLBACK_EVENTS.TRANSACTION_FAILED:
        result.actions.push(await handleTransactionFailed(callbackData));
        result.metrics = await calculateFailureMetrics(callbackData);
        break;

      case CALLBACK_EVENTS.TRANSACTION_CANCELLED:
        result.actions.push(await handleTransactionCancelled(callbackData));
        break;

      default:
        console.warn(`[CALLBACK_PROCESSOR] Unknown event type: ${event}`);
        result.processed = false;
    }

    // Common processing for all events
    result.actions.push(await updateUserTransactionHistory(callbackData));
    
    if (txHash) {
      result.actions.push(await trackTransactionHash(callbackData));
    }

  } catch (error) {
    console.error(`[CALLBACK_PROCESSOR] Error processing ${event}:`, error);
    result.processed = false;
    result.error = error.message;
  }

  return result;
}

/**
 * Handle transaction started event
 */
async function handleTransactionStarted(callbackData) {
  console.log('[CALLBACK_HANDLER] Processing transaction started');
  
  // Log transaction initiation
  await logData('transaction_starts', {
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp,
    sessionId: callbackData.sessionId
  });

  return 'transaction_start_logged';
}

/**
 * Handle transaction submitted event
 */
async function handleTransactionSubmitted(callbackData) {
  console.log('[CALLBACK_HANDLER] Processing transaction submitted');
  
  // Log transaction submission
  await logData('transaction_submissions', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp,
    status: 'submitted'
  });

  return 'transaction_submission_logged';
}

/**
 * Handle transaction success event
 */
async function handleTransactionSuccess(callbackData) {
  console.log('[CALLBACK_HANDLER] Processing transaction success');
  
  // Log successful transaction
  await logData('transaction_successes', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    gasUsed: callbackData.gasUsed,
    blockNumber: callbackData.blockNumber,
    confirmations: callbackData.confirmations,
    networkFee: callbackData.networkFee,
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp,
    completedAt: callbackData.completedAt
  });

  // Update user balance if needed
  // await updateUserBalance(callbackData);

  return 'transaction_success_logged';
}

/**
 * Handle transaction failed event
 */
async function handleTransactionFailed(callbackData) {
  console.log('[CALLBACK_HANDLER] Processing transaction failure');
  
  // Log failed transaction with error details
  await logData('transaction_failures', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    error: callbackData.error,
    errorCode: callbackData.errorCode,
    errorCategory: callbackData.errorCategory,
    errorSeverity: callbackData.errorSeverity,
    retryable: callbackData.retryable,
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp,
    failedAt: callbackData.failedAt
  });

  // Check for critical errors that need immediate attention
  if (callbackData.errorSeverity === 'critical') {
    await flagCriticalError(callbackData);
  }

  return 'transaction_failure_logged';
}

/**
 * Handle transaction cancelled event
 */
async function handleTransactionCancelled(callbackData) {
  console.log('[CALLBACK_HANDLER] Processing transaction cancellation');
  
  // Log cancelled transaction
  await logData('transaction_cancellations', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    walletType: callbackData.walletType,
    amount: callbackData.amount,
    reason: callbackData.reason || 'User cancelled',
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp
  });

  return 'transaction_cancellation_logged';
}

/**
 * Update user transaction history
 */
async function updateUserTransactionHistory(callbackData) {
  const historyEntry = {
    event: callbackData.event,
    blockchain: callbackData.blockchain,
    txHash: callbackData.txHash,
    amount: callbackData.amount,
    status: callbackData.status,
    timestamp: callbackData.timestamp,
    userAddress: callbackData.userAddress
  };

  await logData(`user_history_${callbackData.userAddress}`, historyEntry);
  return 'user_history_updated';
}

/**
 * Track transaction hash for monitoring
 */
async function trackTransactionHash(callbackData) {
  await logData('transaction_hashes', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    status: callbackData.status,
    timestamp: callbackData.timestamp,
    userAddress: callbackData.userAddress
  });

  return 'transaction_hash_tracked';
}

/**
 * Flag critical errors for immediate attention
 */
async function flagCriticalError(callbackData) {
  await logData('critical_errors', {
    txHash: callbackData.txHash,
    blockchain: callbackData.blockchain,
    error: callbackData.error,
    errorCode: callbackData.errorCode,
    userAddress: callbackData.userAddress,
    timestamp: callbackData.timestamp,
    flaggedAt: new Date().toISOString()
  });

  console.error('[CRITICAL_ERROR] Flagged critical transaction error:', {
    blockchain: callbackData.blockchain,
    error: callbackData.error,
    txHash: callbackData.txHash
  });
}

////////////////////////////////////////////////////////////////////////
// Metrics and Statistics
////////////////////////////////////////////////////////////////////////

/**
 * Calculate success metrics
 */
async function calculateSuccessMetrics(callbackData) {
  const metrics = {
    blockchain: callbackData.blockchain,
    completionTime: callbackData.completedAt ? 
      new Date(callbackData.completedAt) - new Date(callbackData.timestamp) : null,
    gasEfficiency: callbackData.gasUsed && callbackData.gasLimit ? 
      (callbackData.gasUsed / callbackData.gasLimit * 100).toFixed(2) : null,
    networkFee: callbackData.networkFee,
    confirmations: callbackData.confirmations
  };

  // Log metrics
  await logData('success_metrics', {
    ...metrics,
    timestamp: new Date().toISOString(),
    userAddress: callbackData.userAddress
  });

  return metrics;
}

/**
 * Calculate failure metrics
 */
async function calculateFailureMetrics(callbackData) {
  const metrics = {
    blockchain: callbackData.blockchain,
    errorCategory: callbackData.errorCategory,
    errorSeverity: callbackData.errorSeverity,
    retryable: callbackData.retryable,
    failureTime: callbackData.failedAt ? 
      new Date(callbackData.failedAt) - new Date(callbackData.timestamp) : null
  };

  // Log metrics
  await logData('failure_metrics', {
    ...metrics,
    timestamp: new Date().toISOString(),
    userAddress: callbackData.userAddress
  });

  return metrics;
}

/**
 * Update overall transaction statistics
 */
async function updateTransactionStatistics(callbackData) {
  const statsKey = `stats_${callbackData.blockchain}_${new Date().toISOString().split('T')[0]}`;
  
  try {
    // Get existing stats
    let stats = await getData(statsKey) || {
      blockchain: callbackData.blockchain,
      date: new Date().toISOString().split('T')[0],
      started: 0,
      submitted: 0,
      successful: 0,
      failed: 0,
      cancelled: 0
    };

    // Update based on event
    switch (callbackData.event) {
      case CALLBACK_EVENTS.TRANSACTION_STARTED:
        stats.started++;
        break;
      case CALLBACK_EVENTS.TRANSACTION_SUBMITTED:
        stats.submitted++;
        break;
      case CALLBACK_EVENTS.TRANSACTION_SUCCESS:
        stats.successful++;
        break;
      case CALLBACK_EVENTS.TRANSACTION_FAILED:
        stats.failed++;
        break;
      case CALLBACK_EVENTS.TRANSACTION_CANCELLED:
        stats.cancelled++;
        break;
    }

    stats.lastUpdated = new Date().toISOString();
    stats.successRate = stats.submitted > 0 ? 
      ((stats.successful / stats.submitted) * 100).toFixed(2) : 0;

    // Save updated stats
    await logData(statsKey, stats);
    
  } catch (error) {
    console.error('[STATS] Error updating transaction statistics:', error);
  }
}

////////////////////////////////////////////////////////////////////////
// WebSocket Integration
////////////////////////////////////////////////////////////////////////

/**
 * Emit real-time updates via WebSocket
 */
function emitWebSocketUpdate(io, callbackData) {
  try {
    const updateData = {
      event: callbackData.event,
      blockchain: callbackData.blockchain,
      txHash: callbackData.txHash,
      status: callbackData.status,
      timestamp: callbackData.timestamp,
      userAddress: callbackData.userAddress
    };

    // Emit to specific user room
    if (callbackData.userAddress) {
      io.to(`user_${callbackData.userAddress}`).emit('transaction_update', updateData);
    }

    // Emit to blockchain-specific room
    io.to(`blockchain_${callbackData.blockchain}`).emit('blockchain_transaction_update', updateData);

    console.log(`[WEBSOCKET] Emitted transaction update for ${callbackData.event}`);
    
  } catch (error) {
    console.error('[WEBSOCKET] Error emitting transaction update:', error);
  }
}

////////////////////////////////////////////////////////////////////////
// Log Transaction Callback
////////////////////////////////////////////////////////////////////////

/**
 * Log callback data to persistent storage
 */
async function logTransactionCallback(callbackData, processResult) {
  const logEntry = {
    ...callbackData,
    processResult,
    loggedAt: new Date().toISOString()
  };

  await logData('transaction_callbacks', logEntry);
  
  console.log(`[CALLBACK_LOG] Logged ${callbackData.event} callback for ${callbackData.blockchain}`);
}

////////////////////////////////////////////////////////////////////////
// Statistics Endpoint
////////////////////////////////////////////////////////////////////////

/**
 * GET /api/transaction/stats
 * Get transaction statistics
 */
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { blockchain, date, limit = 30 } = req.query;
    const stats = [];

    if (blockchain && date) {
      // Get specific blockchain stats for specific date
      const statsKey = `stats_${blockchain}_${date}`;
      const data = await getData(statsKey);
      if (data) stats.push(data);
    } else if (blockchain) {
      // Get recent stats for specific blockchain
      const today = new Date();
      for (let i = 0; i < limit; i++) {
        const dateStr = new Date(today - i * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const statsKey = `stats_${blockchain}_${dateStr}`;
        const data = await getData(statsKey);
        if (data) stats.push(data);
      }
    } else {
      // Get overall stats
      const blockchains = ['ethereum', 'solana', 'bitcoin', 'aptos', 'cardano', 'sui'];
      const today = new Date().toISOString().split('T')[0];
      
      for (const chain of blockchains) {
        const statsKey = `stats_${chain}_${today}`;
        const data = await getData(statsKey);
        if (data) stats.push(data);
      }
    }

    res.json({
      success: true,
      data: {
        stats: stats.sort((a, b) => new Date(b.date) - new Date(a.date)),
        summary: calculateStatsSummary(stats)
      }
    });

  } catch (error) {
    console.error('[STATS_ENDPOINT] Error fetching stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch transaction statistics'
    });
  }
});

function calculateStatsSummary(stats) {
  if (stats.length === 0) {
    return {
      totalStarted: 0,
      totalSubmitted: 0,
      totalSuccessful: 0,
      totalFailed: 0,
      overallSuccessRate: 0
    };
  }

  const summary = stats.reduce((acc, stat) => {
    acc.totalStarted += stat.started || 0;
    acc.totalSubmitted += stat.submitted || 0;
    acc.totalSuccessful += stat.successful || 0;
    acc.totalFailed += stat.failed || 0;
    return acc;
  }, {
    totalStarted: 0,
    totalSubmitted: 0,
    totalSuccessful: 0,
    totalFailed: 0
  });

  summary.overallSuccessRate = summary.totalSubmitted > 0 ? 
    ((summary.totalSuccessful / summary.totalSubmitted) * 100).toFixed(2) : 0;

  return summary;
}

module.exports = router;
