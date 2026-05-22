# T-Sender Complete Testing & Troubleshooting Guide

## 🚀 Quick Start (5 Minutes)

### Prerequisites
- Node.js + pnpm installed
- Foundry (for contract deployment)
- MetaMask browser extension

---

### Step 1: Start Anvil (Local Blockchain)

```bash
pnpm anvil
```

✅ Keep this terminal running!  
📍 Blockchain URL: `http://localhost:8545`  
💰 Each test account starts with **1000 ETH**

---

### Step 2: Deploy Test ERC20 Token

In a **new terminal**:

```bash
pnpm deploy:test-token
```

📋 **Copy the deployed address** from output:
```
TestToken deployed to: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0
```

---

### Step 3: Start Development Server

```bash
pnpm dev
```

🌐 Open: http://localhost:3000

---

### Step 4: Configure MetaMask

1. **Add Anvil Network:**
   - Network Name: `Anvil Local`
   - RPC URL: `http://localhost:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`

2. **Import Test Account:**
   - Private Key: `0xac0974bec39a87e084cd99f453c09b3eafbe4a1e1e1e1e1e1e1e1e1e1e1e1e1e`
   - This is Account #0: `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`
   - Balance: ~1000 ETH + 1,000,000 TEST tokens

3. **Switch to "Anvil Local" network**

---

### Step 5: Test Airdrop

Enter this data in the form:

**Token Address:**
```
0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0
```
(Use YOUR deployed address from Step 2)

**Recipients:**
```
0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266,
0x70997970C51812dc3A010C7d01b50e0d17dc79C8,
0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
```

**Amounts (in wei, 18 decimals):**
```
1000000000000000000,
2000000000000000000,
1500000000000000000
```
Equals: **1, 2, 1.5 TEST tokens** respectively

---

### Step 6: Execute Transaction

1. Click **"Send Tokens"**
2. MetaMask prompts for **Approval transaction** → Confirm
3. Wait for approval confirmation
4. MetaMask prompts for **Airdrop transaction** → Confirm
5. ✅ Success! Button shows "Transaction confirmed."

---

## 🔍 Understanding the Flow

### Two-Step Transaction Process

```
User clicks "Send Tokens"
        ↓
Step 1: Check Balance (Do you OWN tokens?)
   balanceOf(user) >= total ?
        ↓ YES
Step 2: Check Allowance (Can T-Sender SPEND tokens?)
   allowance(user, tsender) >= total ?
        ↓ NO
Step 3: Approve Transaction
   approve(tsender, total)
   Gas: ~50,000 | Cost: ~0.00005 ETH
        ↓ Confirmed
Step 4: Airdrop Transaction
   airdropERC20(token, recipients[], amounts[], total)
   Gas: ~200k-500k | Cost: ~0.0002-0.0005 ETH
        ↓ Confirmed
✅ Complete!
```

---

## ⚠️ Common Issues & Solutions

### Issue 0: "Cannot mix BigInt and other types"

**Error:**
```
TypeError: Cannot mix BigInt and other types, use explicit conversions
```

**Cause:** Mixing `bigint` and `number` types in operations or function calls

**Solution (Already Fixed):**
The codebase now properly handles both types:
- `total` is defined as `bigint` from the start
- `formatTokenAmount()` accepts both `bigint | number`
- No redundant `BigInt()` conversions

If you see this error elsewhere, ensure:
1. All token amounts are consistently `bigint`
2. Use `Number(bigintValue)` when converting to number for display
3. Never call `BigInt()` on an already-bigint value

### Issue 1: "Insufficient funds for gas"

**Error:**
```
CallExecutionError: The total cost (gas * gas fee + value) 
exceeds the balance of the account.
```

**Cause:** Not enough ETH to pay for gas fees

**Solution:**
```bash
# Restart Anvil (resets all accounts to 1000 ETH)
# Terminal 1: Ctrl+C to stop
# Terminal 1: pnpm anvil to restart

# Redeploy token
pnpm deploy:test-token
```

**Verify ETH Balance:**
```bash
cast balance 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --rpc-url http://localhost:8545
# Expected: ~1000 ETH
```

---

### Issue 2: "allowance reverted" / Invalid ERC20

**Error:**
```
ContractFunctionExecutionError: The contract function "allowance" reverted
```

**Cause:** Token address is not a valid ERC20 contract

**Solution:**
- Make sure you deployed TestToken correctly
- Use the address from `pnpm deploy:test-token` output
- Don't use random addresses from tsender-deployed.json

**Verify Token:**
```bash
# Check if it's a valid ERC20
cast call <TOKEN_ADDRESS> "name()(string)" --rpc-url http://localhost:8545
# Expected: "Test Token"

cast call <TOKEN_ADDRESS> "decimals()(uint8)" --rpc-url http://localhost:8545
# Expected: 18
```

---

### Issue 3: "Insufficient token balance"

**Error:** Alert shows insufficient tokens

**Cause:** Your wallet doesn't have enough TEST tokens

**Solution:**
- Use the deployer account (Account #0) - it has all 1M tokens
- Or mint more tokens using Remix IDE

**Check Token Balance:**
```bash
cast call <TOKEN_ADDRESS> "balanceOf(address)(uint256)" \
  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 \
  --rpc-url http://localhost:8545
# Expected: 1000000000000000000000000 (1M tokens in wei)
```

---

### Issue 4: High Gas Estimate (10M+ gas)

**Symptom:** MetaMask shows 0.01+ ETH gas cost

**Cause:** Wagmi/viem can't accurately estimate complex contract calls

**Solution:**
1. Reduce number of recipients (test with 1-2 first)
2. In MetaMask, click "Edit" on gas fees
3. Set manually:
   - Max Base Fee: `1 gwei`
   - Priority Fee: `1 gwei`
4. Should drop to ~0.0003-0.0005 ETH

---

### Issue 5: "TSender contract not found"

**Cause:** Wrong network selected in MetaMask

**Solution:**
- Ensure MetaMask is on "Anvil Local" (Chain ID 31337)
- Verify Anvil is running (`pnpm anvil`)

---

## 🛠️ Verification Commands

### Check ETH Balance
```bash
cast balance 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --rpc-url http://localhost:8545
```

### Check Token Balance
```bash
cast call <TOKEN_ADDRESS> "balanceOf(address)(uint256)" \
  0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 \
  --rpc-url http://localhost:8545
```

### Check Token Info
```bash
cast call <TOKEN_ADDRESS> "name()(string)" --rpc-url http://localhost:8545
cast call <TOKEN_ADDRESS> "symbol()(string)" --rpc-url http://localhost:8545
cast call <TOKEN_ADDRESS> "decimals()(uint8)" --rpc-url http://localhost:8545
cast call <TOKEN_ADDRESS> "totalSupply()(uint256)" --rpc-url http://localhost:8545
```

### Check Current Nonce
```bash
cast nonce 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 --rpc-url http://localhost:8545
# If > 10, consider restarting Anvil
```

### View Recent Transactions
```bash
# Check Anvil terminal output for transaction logs
```

---

## 📊 Gas Cost Reference

| Operation | Gas Used | ETH Cost (@ 1 gwei) |
|-----------|----------|---------------------|
| ERC20 Approve | ~50,000 | 0.00005 ETH |
| Airdrop (2 recipients) | ~150,000 | 0.00015 ETH |
| Airdrop (5 recipients) | ~300,000 | 0.00030 ETH |
| Airdrop (10 recipients) | ~550,000 | 0.00055 ETH |

**Total for full flow:** ~0.0002-0.0006 ETH

---

## 🧪 Advanced Testing

### Test Different Scenarios

#### Scenario 1: Minimal Test (1 recipient)
```
Recipients: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Amounts: 1000000000000000000
Total: 1 token
Gas: ~100,000
```

#### Scenario 2: Medium Test (5 recipients)
```
Recipients: 0xf39F..., 0x7099..., 0x3C44..., 0x90F7..., 0x15d3...
Amounts: 1e18, 2e18, 1.5e18, 0.5e18, 1e18
Total: 6 tokens
Gas: ~300,000
```

#### Scenario 3: Edge Case - Empty Values
```
Recipients: 0xf39F..., , 0x7099...
Amounts: 1e18, , 2e18
```
Code should filter out empty values automatically.

#### Scenario 4: Newline Separated
```
Recipients:
0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
0x70997970C51812dc3A010C7d01b50e0d17dc79C8

Amounts:
1000000000000000000
2000000000000000000
```
Both comma and newline separators work.

---

### Test Unsafe Mode

1. Click "Unsafe Mode" tab
2. Uses different contract address (no_check variant)
3. Same functionality, optimized for lower gas
4. Warning: Skips some safety checks

---

## 🔄 Reset & Restart

To start fresh:

```bash
# 1. Stop Anvil (Ctrl+C in its terminal)

# 2. Restart Anvil
pnpm anvil

# 3. Redeploy token (in new terminal)
pnpm deploy:test-token
# Copy NEW address!

# 4. Restart dev server (if needed)
pnpm dev

# 5. Clear MetaMask activity (optional)
# Settings → Advanced → Clear Activity Tab Data
```

⚠️ **Important:** Each restart gives NEW contract addresses!

---

## 📁 Project Structure

```
ts-tsender-ui-cu/
├── contracts/
│   └── TestToken.sol          # Test ERC20 token
├── script/
│   └── DeployTestToken.s.sol  # Deployment script
├── src/
│   ├── components/
│   │   └── AirdropForm.tsx    # Main airdrop UI
│   ├── constants.ts           # Contract addresses & ABIs
│   └── ...
├── lib/
│   └── forge-std/             # Foundry standard library
├── foundry.toml               # Foundry configuration
├── package.json               # npm scripts
└── README_COMPLETE.md         # This file
```

---

## 💡 Key Concepts

### Balance vs Allowance

**Balance** (`balanceOf`):
- How many tokens you OWN
- Checked BEFORE any transaction
- Prevents wasted gas if you don't have tokens

**Allowance** (`allowance`):
- How many tokens a contract can SPEND on your behalf
- Set via `approve()` transaction
- Required before T-Sender can transfer your tokens

### Why Two Transactions?

1. **Approve**: Grant permission (one-time per token/spender pair)
2. **Airdrop**: Execute the actual transfer

This is the standard ERC20 pattern for security - contracts can't take your tokens without explicit approval.

---

## 🎯 Testing Checklist

Before reporting issues, verify:

- [ ] Anvil is running (`pnpm anvil`)
- [ ] TestToken is deployed (`pnpm deploy:test-token`)
- [ ] MetaMask connected to Anvil (Chain ID 31337)
- [ ] Using correct token address (from deployment output)
- [ ] ETH balance > 0.01 (run `cast balance`)
- [ ] Token balance > required amount
- [ ] Recipient addresses are valid (start with 0x, 40 hex chars)
- [ ] Amounts are in wei (not token units)
- [ ] Total amount > 0
- [ ] No pending transactions in MetaMask

---

## 🆘 Still Having Issues?

### Debug Steps

1. **Check Browser Console (F12)**
   - Look for error messages
   - Check transaction hashes
   - Verify contract addresses being used

2. **Check Anvil Terminal**
   - Shows all transactions
   - Displays gas usage
   - Logs contract interactions

3. **Verify Contract Addresses**
   ```typescript
   // In browser console
   console.log("Chain ID:", window.ethereum.chainId)
   // Should be: 0x7a69 (31337 in hex)
   ```

4. **Test with Minimal Data**
   - 1 recipient only
   - Small amount (1 token)
   - Isolates the issue

5. **Restart Everything**
   - Most issues resolve with clean restart

---

## 📚 Additional Resources

### Foundry Commands
```bash
# Install dependencies
forge install foundry-rs/forge-std

# Compile contracts
forge build

# Run deployment script
forge script script/DeployTestToken.s.sol --rpc-url http://localhost:8545 --broadcast
```

### Cast Commands (Foundry CLI)
```bash
# Call contract read functions
cast call <ADDRESS> "functionName(params)(returnType)" --rpc-url http://localhost:8545

# Send transactions
cast send <ADDRESS> "functionName(params)" --private-key <KEY> --rpc-url http://localhost:8545

# Get account info
cast balance <ADDRESS> --rpc-url http://localhost:8545
cast nonce <ADDRESS> --rpc-url http://localhost:8545
```

### Useful Links
- [Foundry Book](https://book.getfoundry.sh/)
- [Wagmi Docs](https://wagmi.sh/)
- [Viem Docs](https://viem.sh/)
- [ERC20 Standard](https://eips.ethereum.org/EIPS/eip-20)

---

## ✅ Summary

You now have:
- ✅ Local blockchain (Anvil) running
- ✅ Test ERC20 token deployed
- ✅ T-Sender UI ready to test
- ✅ Complete understanding of approval flow
- ✅ Troubleshooting knowledge for common issues

**Happy testing! 🚀**

---

*Last updated: 2026-05-14*
