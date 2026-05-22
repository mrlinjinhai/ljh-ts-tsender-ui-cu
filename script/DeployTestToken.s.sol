// SPDX-License-Identifier: MIT
pragma solidity ^0.8.13;

import "forge-std/Script.sol";
import "../contracts/TestToken.sol";

/**
 * @dev Deploy TestToken contract for local testing
 * Run with: forge script script/DeployTestToken.s.sol --rpc-url http://localhost:8545 --broadcast
 */
contract DeployTestToken is Script {
    function run() external {
        // Get deployer private key from environment or use Anvil's default
        uint256 deployerPrivateKey = vm.envOr("PRIVATE_KEY", uint256(0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80));
        
        vm.startBroadcast(deployerPrivateKey);
        
        // Deploy TestToken with:
        // - Name: "Test Token"
        // - Symbol: "TEST"
        // - Decimals: 18
        // - Initial Supply: 1,000,000 tokens (with 18 decimals)
        TestToken token = new TestToken(
            "Test Token",
            "TEST",
            18,
            1_000_000 * 10**18
        );
        
        vm.stopBroadcast();
        
        console.log("TestToken deployed to:", address(token));
        console.log("Initial supply:", token.totalSupply());
        console.log("Deployer balance:", token.balanceOf(vm.addr(deployerPrivateKey)));
    }
}
