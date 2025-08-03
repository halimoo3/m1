# Global Configuration Integration for Unified Transactions

## Overview

The unified transaction system now automatically reads blockchain and wallet configuration from `global.js`, eliminating the need for manual wallet/chain selection during transaction execution.

## Key Features

✅ **Automatic Configuration Detection**: Reads `crypto_selected` and `wallet_selected` from global.js  
✅ **No Manual Selection Required**: Everything is preconfigured and loaded automatically  
✅ **Multi-Chain Support**: Works across all supported blockchains (Ethereum, Solana, Bitcoin, Aptos, Cardano, Sui)  
✅ **Wallet Auto-Detection**: Automatically detects wallet provider based on global configuration  
✅ **Seamless Integration**: Works with existing blockchain-specific transaction functions  

## Required Global Configuration

In `src/client/stores/global.js`, ensure these values are properly set:

```javascript
const crypto_selected = ref('ethereum');        // Target blockchain
const wallet_selected = ref('metamask');        // Wallet type
const is_authenticated = ref(true);             // Authentication status
const wallet_connected_address = ref('0x...'); // Connected wallet address
```

### Supported Values

**Blockchains (`crypto_selected`):**
- `'ethereum'` - Ethereum mainnet
- `'solana'` - Solana mainnet
- `'bitcoin'` - Bitcoin mainnet
- `'aptos'` - Aptos mainnet
- `'cardano'` - Cardano mainnet
- `'sui'` - Sui mainnet

**Wallets (`wallet_selected`):**
- **Ethereum**: `'metamask'`, `'coinbase'`, `'trust'`, `'exodus'`, `'enkrypt'`
- **Solana**: `'phantom'`, `'solflare'`, `'mathwallet'`, `'coin98'`, `'exodus'`
- **Bitcoin**: `'xverse'`, `'unisat'`, `'leather'`
- **Aptos**: `'petra'`, `'martian'`, `'pontem'`
- **Cardano**: `'lace'`, `'eternl'`, `'yoroi'`, `'typhon'`
- **Sui**: `'suiet'`, `'nightly'`, `'phantom'`

## Usage Examples

### 1. Basic Transaction (Recommended)

```javascript
import { executeUnifiedTransaction } from './unifiedTransactionClient.js';

// Everything auto-detected from global.js
const result = await executeUnifiedTransaction({
  amount: 0.01,
  transactionData: { txHash: 'your_transaction_hash_from_wallet' }
});
```

### 2. With Signed Transaction Data

```javascript
import { executeWithSignedTransaction } from './unifiedTransactionClient.js';

const result = await executeWithSignedTransaction(
  0.01, 
  'signed_transaction_hex_data'
);
```

### 3. With Transaction Hash/ID

```javascript
import { executeWithTransactionHash } from './unifiedTransactionClient.js';

const result = await executeWithTransactionHash(
  0.01, 
  'transaction_hash_or_id_from_wallet'
);
```

### 4. Integrated with Existing Chain Functions

```javascript
import { executeTransactionWithGlobalConfig } from './globalTransactionIntegrator.js';

// Automatically executes chain-specific transaction then processes through unified handler
const result = await executeTransactionWithGlobalConfig(0.01);
```

## Validation and Debugging

### Check Configuration Status

```javascript
import { getGlobalConfiguration, validateGlobalConfiguration } from './unifiedTransactionClient.js';

// Get current configuration
const config = getGlobalConfiguration();
console.log('Current config:', config);

// Validate configuration
const validation = validateGlobalConfiguration();
if (validation.success) {
  console.log('✅ Ready for transactions');
} else {
  console.log('❌ Configuration issue:', validation.error);
}
```

### Check Transaction Readiness

```javascript
import { checkTransactionReadiness } from './globalConfigDemo.js';

const isReady = checkTransactionReadiness();
// Logs detailed status and returns boolean
```

## Backend Integration

The backend automatically receives and validates global configuration data:

```javascript
// Backend automatically processes:
{
  blockchain: "ethereum",        // from global.crypto_selected
  walletType: "metamask",        // from global.wallet_selected  
  senderAddress: "0x...",        // from JWT authentication
  amount: 0.01,
  transactionData: { ... }
}
```

## Error Handling

Common configuration errors and solutions:

### Missing Blockchain Selection
```
Error: "No blockchain selected in global configuration"
Solution: Set crypto_selected in global.js
```

### Missing Wallet Type
```
Error: "No wallet type selected in global configuration"
Solution: Set wallet_selected in global.js
```

### Not Authenticated
```
Error: "User not authenticated in global configuration"
Solution: Ensure is_authenticated is true and wallet is connected
```

### Invalid Blockchain
```
Error: "Unsupported blockchain: xyz"
Solution: Use supported blockchain values (see list above)
```

## Migration from Manual Selection

### Before (Manual Selection)
```javascript
// Old way - required manual parameters
const result = await executeTransaction({
  blockchain: 'ethereum',     // Manual input
  walletType: 'metamask',     // Manual input
  senderAddress: '0x...',     // Manual input
  amount: 0.01,
  transactionData: { ... }
});
```

### After (Global Configuration)
```javascript
// New way - everything automatic
const result = await executeUnifiedTransaction({
  amount: 0.01,               // Only amount and transaction data needed
  transactionData: { ... }
});
```

## Best Practices

1. **Always Validate Configuration First**:
   ```javascript
   const validation = validateGlobalConfiguration();
   if (!validation.success) {
     throw new Error(validation.error);
   }
   ```

2. **Handle Network-Specific Transaction Data**:
   ```javascript
   // Different blockchains expect different field names
   const transactionData = {
     txHash: 'hash',        // Ethereum, Aptos
     signature: 'sig',      // Solana  
     txId: 'id',           // Bitcoin, Cardano
     digest: 'digest'      // Sui
   };
   ```

3. **Use Appropriate Functions**:
   - `executeUnifiedTransaction()` - Basic transactions
   - `executeWithSignedTransaction()` - For pre-signed data
   - `executeWithTransactionHash()` - For transaction verification
   - `executeTransactionWithGlobalConfig()` - Full integration with existing functions

## Testing

Run the demo to verify integration:

```javascript
import { demoGlobalConfigIntegration } from './globalConfigDemo.js';

await demoGlobalConfigIntegration();
// Outputs detailed configuration status and readiness
```

## API Endpoints

### Execute Transaction
```
POST /api/transaction/execute
Headers: Authorization: Bearer <token>
Body: {
  "blockchain": "ethereum",     // Auto-detected from global.js
  "walletType": "metamask",     // Auto-detected from global.js
  "amount": 0.01,
  "transactionData": { ... }
}
```

### Get Supported Networks
```
GET /api/networks/supported
Response: {
  "ethereum": { "name": "Ethereum", "currency": "ETH" },
  "solana": { "name": "Solana", "currency": "SOL" },
  ...
}
```

## File Structure

```
src/client/scripts/
├── unifiedTransactionClient.js     # Main transaction client
├── globalTransactionIntegrator.js  # Integration with existing functions
├── globalConfigDemo.js             # Demo and testing utilities
└── GLOBAL_CONFIG_INTEGRATION.md    # This documentation
```

## Troubleshooting

1. **Configuration not detected**: Check that global.js is properly imported and initialized
2. **Wallet provider not found**: Ensure the wallet extension is installed and enabled
3. **Authentication issues**: Verify JWT token is valid and user is authenticated
4. **Network errors**: Check that the blockchain RPC endpoints are accessible

## Advanced Usage

### Custom Recipient Address
```javascript
const result = await executeUnifiedTransaction({
  amount: 0.01,
  recipientAddress: '0x742d35Cc6548C8532C7B21B23f3D75aC4c9fE13E', // Override default
  transactionData: { txHash: 'hash' }
});
```

### Multiple Transaction Types
```javascript
// For signed transactions (Ethereum, Solana)
await executeWithSignedTransaction(amount, signedTxData);

// For transaction hashes (All chains)
await executeWithTransactionHash(amount, txHashOrId);

// For full integration (calls existing chain functions)
await executeTransactionWithGlobalConfig(amount);
```

This integration provides a seamless, configuration-driven approach to blockchain transactions while maintaining compatibility with existing code.
