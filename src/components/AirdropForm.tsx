"use client"

import { useState, useMemo, useEffect } from "react"
import { RiAlertFill, RiInformationLine } from "react-icons/ri"
import {
    useChainId,
    useWriteContract,
    useAccount,
    useWaitForTransactionReceipt,
    useReadContracts,
    useBalance,
} from "wagmi"
import { chainsToTSender, tsenderAbi, erc20Abi } from "@/constants"
import { readContract } from "@wagmi/core"
import { useConfig } from "wagmi"
import { CgSpinner } from "react-icons/cg"
import { calculateTotal, formatTokenAmount } from "@/utils"
import { InputForm } from "./ui/InputField"
import { Tabs, TabsList, TabsTrigger } from "./ui/Tabs"
import { waitForTransactionReceipt } from "@wagmi/core"

interface AirdropFormProps {
    isUnsafeMode: boolean
    onModeChange: (unsafe: boolean) => void
}

export default function AirdropForm({ isUnsafeMode, onModeChange }: AirdropFormProps) {
    const [tokenAddress, setTokenAddress] = useState("")
    const [recipients, setRecipients] = useState("")
    const [amounts, setAmounts] = useState("")
    const config = useConfig()
    const account = useAccount()
    const chainId = useChainId()
    
    // Check ETH balance for gas fees
    const { data: ethBalance } = useBalance({
        address: account.address,
    })
    const { data: tokenData } = useReadContracts({
        contracts: [
            {
                abi: erc20Abi,
                address: tokenAddress as `0x${string}`,
                functionName: "decimals",
            },
            {
                abi: erc20Abi,
                address: tokenAddress as `0x${string}`,
                functionName: "name",
            },
            {
                abi: erc20Abi,
                address: tokenAddress as `0x${string}`,
                functionName: "balanceOf",
                args: [account.address],
            },
        ],
    })
    const [hasEnoughTokens, setHasEnoughTokens] = useState(true)

    const { data: hash, isPending, error, writeContractAsync } = useWriteContract()
    const { isLoading: isConfirming, isSuccess: isConfirmed, isError } = useWaitForTransactionReceipt({
        confirmations: 1,
        hash,
    })

    const total: bigint = useMemo(() => BigInt(calculateTotal(amounts)), [amounts])

    async function handleSubmit() {
        console.log("Submitting...")
        console.log("Token Address:", tokenAddress)
        console.log("Recipients:", recipients)
        console.log("Amounts:", amounts)

        const tSenderAddress = chainsToTSender[chainId]?.tsender
        console.log("Current Chain ID:", chainId);
        console.log("TSender Address for this chain:", tSenderAddress);

        if (!account.address) {
            alert("Please connect a wallet.")
            return;
        }

        if (!tSenderAddress) {
            alert("TSender contract not found for the connected network. Please switch networks.")
            return
        }

        if (!tokenAddress || !/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) {
            alert("Please enter a valid ERC20 token address (0x...).");
            return;
        }

        // Validate that total amount is greater than 0
        if (total <= 0n) {
            alert("Total amount must be greater than 0.");
            return;
        }

        console.log("tokenData",tokenData)

        // Check if user has sufficient ETH for gas (estimate ~0.01 ETH needed)
        if (ethBalance && ethBalance.value < BigInt("10000000000000000")) { // 0.01 ETH in wei
            alert(
                `Insufficient ETH for gas fees!\n\n` +
                `Your ETH balance: ${Number(ethBalance.formatted).toFixed(6)} ${ethBalance.symbol}\n` +
                `Estimated gas needed: ~0.01 ETH\n\n` +
                `Please fund your account with more ETH.`
            );
            return;
        }

        // Check if user has sufficient token balance BEFORE proceeding
        if (tokenData?.[2]?.result !== undefined) {
            const userBalance = tokenData[2].result as bigint;
            if (userBalance < total) {
                const decimals = (tokenData[0]?.result as number) || 18;
                const balanceFormatted = Number(userBalance) / Math.pow(10, decimals);
                const requiredFormatted = Number(total) / Math.pow(10, decimals);
                alert(
                    `Insufficient token balance!\n\n` +
                    `Your balance: ${balanceFormatted.toFixed(4)} tokens\n` +
                    `Required: ${requiredFormatted.toFixed(4)} tokens\n\n` +
                    `Please ensure you have enough tokens in your wallet.`
                );
                return;
            }
        }

        try {
            const approvedAmount = await getApprovedAmount(
                tSenderAddress as `0x${string}`,
                tokenAddress as `0x${string}`,
                account.address
            )
            console.log("Approved Amount:", approvedAmount);
            console.log("Required Amount:", total);

            const contractType = isUnsafeMode ? "no_check" : "tsender"
            const finalTsenderAddress = chainsToTSender[chainId][contractType]

            if (!finalTsenderAddress) {
                alert("This chain only has the safer version!")
                return
            }

            if (approvedAmount < total) {
                try {
                    console.log(`Approval needed: Current ${approvedAmount}, Required ${total}`);
                    // 需要授权：当前 ${approvedAmount}，所需 ${total}
                    // Initiate Approve Transaction
                    // 发起授权交易
                    const approvalHash = await writeContractAsync({
                        abi: erc20Abi, // ERC20 token ABI // ERC20 代币 ABI
                        address: tokenAddress as `0x${string}`, // ERC20 token address // ERC20 代币地址
                        functionName: 'approve',
                        args: [tSenderAddress as `0x${string}`, total], // Spender address and total amount
                    });
                    console.log("Approval transaction hash:", approvalHash);
                    // 授权交易哈希值:

                    // Wait for the transaction to be mined
                    // 等待交易被打包
                    console.log("Waiting for approval confirmation...");
                    // 正在等待授权确认...
                    const approvalReceipt = await waitForTransactionReceipt(config,{
                        hash: approvalHash,
                    });

                    console.log("Approval confirmed:", approvalReceipt);
                    // 授权已确认:

                    // Optional: Check receipt status for success
                    // 可选：检查回执状态是否成功

                    if (approvalReceipt.status !== 'success') {
                        console.error("Approval transaction failed:", approvalReceipt);
                        // 授权交易失败:
                        // Handle UI feedback for failed transaction
                        // 处理失败交易的 UI 反馈
                    }
                    await executeAirdrop()

                } catch (err) {
                    console.error("Approval failed:", err);
                    // 授权失败:
                    // Handle UI feedback for error
                    // 处理错误的 UI 反馈
                    return; // Stop the process if approval fails // 如果授权失败则停止流程
                }
            }else{
                console.log(`Sufficient allowance: ${approvedAmount}`);
                await executeAirdrop()
            }

        } catch (error) {
            console.error("Error during submission process:", error);
            
            // Provide user-friendly error messages
            let errorMessage = "An error occurred. "
            
            if (error instanceof Error) {
                if (error.message.includes("reverted") || error.message.includes("ContractFunctionExecutionError")) {
                    errorMessage += "The token contract may not be a valid ERC20 token or the transaction was rejected."
                } else if (error.message.includes("user rejected")) {
                    errorMessage += "Transaction was rejected by user."
                } else {
                    errorMessage += "Check the console for details."
                }
            }
            
            alert(errorMessage);
        }
    }

    // Define the airdrop function call logic (can be placed in a helper function or directly)
    // 定义空投函数调用逻辑（可以放在辅助函数中或直接放置）

    const executeAirdrop = async () => {
        try {
            console.log("Executing airdropERC20...");
            const tSenderAddress = chainsToTSender[chainId]?.tsender
            // 正在执行 airdropERC20...
            // Prepare arguments - requires parsing user input
            // 准备参数 - 需要解析用户输入
            const recipientAddresses = recipients // Assuming 'recipients' is a string like "addr1, addr2\naddr3"
                // 假设 'recipients' 是一个像 "addr1, addr2\naddr3" 这样的字符串
                .split(/[, \n]+/) // Split by comma, space, or newline
                // 用逗号、空格或换行符分割
                .map((addr) => addr.trim()) // Remove whitespace
                // 去除空格
                .filter(addr => addr !== '') // Remove empty entries
                // 去除空条目
                .map(addr => addr as `0x${string}`); // Cast to address type
            // 转换为地址类型

            const transferAmounts = amounts // Assuming 'amounts' is a string like "10, 20\n30"
                // 假设 'amounts' 是一个像 "10, 20\n30" 这样的字符串
                .split(/[, \n]+/)
                .map((amt) => amt.trim())
                .filter(amt => amt !== '')
                .map(amount => BigInt(amount)); // Convert amounts to BigInt
            // 将金额转换为 BigInt

            if (recipientAddresses.length !== transferAmounts.length) {
                throw new Error("Mismatch between number of recipients and amounts.");
                // 接收者数量和金额数量不匹配。
            }

            // Initiate Airdrop Transaction
            // 发起空投交易
            const airdropHash = await writeContractAsync({
                abi: tsenderAbi,
                address: tSenderAddress as `0x${string}`,
                functionName: "airdropERC20",
                args: [
                    tokenAddress,
                    recipientAddresses,
                    transferAmounts,
                    total,
                ],
            })
            console.log("Airdrop transaction hash:", airdropHash);
            // 空投交易哈希值:

            // Optional: Wait for airdrop confirmation if needed for further UI updates
            // 可选：如果需要进一步更新 UI，则等待空投确认
            console.log("Waiting for airdrop confirmation...");
            // 正在等待空投确认...
            const airdropReceipt = await waitForTransactionReceipt(config, { hash: airdropHash });
            console.log("Airdrop confirmed:", airdropReceipt);
            // 空投已确认:
            // Update UI based on success/failure
            // 根据成功/失败更新 UI

        }catch (err) {
            console.error("Airdrop failed:", err);
            // 空投失败:
            // Handle UI feedback for error
            // 处理错误的 UI 反馈
        }
    };
   async function getApprovedAmount(
       spenderAddress: `0x${string}`,
       erc20TokenAddress: `0x${string}`,
       ownerAddress: `0x${string}`
   ): Promise<bigint> {
       console.log(`Checking allowance for token ${erc20TokenAddress}`);
       console.log(`Owner: ${ownerAddress}`);
       console.log(`Spender: ${spenderAddress}`);
       
       try {
           const allowance = await readContract(config, {
               abi: erc20Abi,
               address: erc20TokenAddress,
               functionName: "allowance",
               args: [ownerAddress, spenderAddress]
           })

           console.log(`Allowance: ${allowance}`)
           return allowance as bigint
       } catch (error) {
           console.error("Error fetching allowance:", error);
           
           // Provide more specific error information
           if (error instanceof Error) {
               if (error.message.includes("reverted")) {
                   throw new Error(
                       `The address ${erc20TokenAddress} does not appear to be a valid ERC20 token contract. ` +
                       `Please verify the token address is correct.`
                   );
               }
           }
           
           throw new Error("Failed to fetch token allowance. The contract may not be a valid ERC20 token.");
       }
   }

    function getButtonContent() {
        if (isPending)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <CgSpinner className="animate-spin" size={20} />
                    <span>Confirming in wallet...</span>
                </div>
            )
        if (isConfirming)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <CgSpinner className="animate-spin" size={20} />
                    <span>Waiting for transaction to be included...</span>
                </div>
            )
        if (error || isError) {
            console.log(error)
            return (
                <div className="flex items-center justify-center gap-2 w-full">
                    <span>Error, see console.</span>
                </div>
            )
        }
        if (isConfirmed) {
            return "Transaction confirmed."
        }
        return isUnsafeMode ? "Send Tokens (Unsafe)" : "Send Tokens"
    }

    useEffect(() => {
        const savedTokenAddress = localStorage.getItem('tokenAddress')
        const savedRecipients = localStorage.getItem('recipients')
        const savedAmounts = localStorage.getItem('amounts')

        if (savedTokenAddress) setTokenAddress(savedTokenAddress)
        if (savedRecipients) setRecipients(savedRecipients)
        if (savedAmounts) setAmounts(savedAmounts)
    }, [])

    useEffect(() => {
        localStorage.setItem('tokenAddress', tokenAddress)
    }, [tokenAddress])

    useEffect(() => {
        localStorage.setItem('recipients', recipients)
    }, [recipients])

    useEffect(() => {
        localStorage.setItem('amounts', amounts)
    }, [amounts])

    useEffect(() => {
        if (tokenAddress && total > 0n && tokenData?.[2]?.result !== undefined) {
            const userBalance = tokenData[2].result as bigint;
            setHasEnoughTokens(userBalance >= total);
        } else {
            setHasEnoughTokens(true);
        }
    }, [tokenAddress, total, tokenData]);

    return (
        <div
            className={`max-w-2xl min-w-full xl:min-w-lg w-full lg:mx-auto p-6 flex flex-col gap-6 bg-white rounded-xl ring-[4px] border-2 ${isUnsafeMode ? " border-red-500 ring-red-500/25" : " border-blue-500 ring-blue-500/25"}`}
        >
            <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-zinc-900">T-Sender</h2>
                <Tabs defaultValue={"false"}>
                    <TabsList>
                        <TabsTrigger value={"false"} onClick={() => onModeChange(false)}>
                            Safe Mode
                        </TabsTrigger>
                        <TabsTrigger value={"true"} onClick={() => onModeChange(true)}>
                            Unsafe Mode
                        </TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <div className="space-y-6">
                <InputForm
                    label="Token Address"
                    placeholder="0x"
                    value={tokenAddress}
                    onChange={e => setTokenAddress(e.target.value)}
                />

                {/* Token Balance Display */}
                {tokenAddress && tokenData?.[2]?.result !== undefined && (
                    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-zinc-700">Your Balance:</span>
                            </div>
                            <div className="text-right">
                                <div className="font-mono text-lg font-semibold text-blue-600">
                                    {formatTokenAmount(
                                        tokenData[2].result as bigint,
                                        tokenData[0]?.result as number
                                    )}
                                </div>
                                <div className="text-xs text-zinc-500 mt-1">
                                    {tokenData[1]?.result as string || 'Unknown Token'}
                                </div>
                            </div>
                        </div>
                        {!hasEnoughTokens && total > 0n && (
                            <div className="mt-3 pt-3 border-t border-blue-200">
                                <div className="flex items-center gap-2 text-red-600 text-sm">
                                    <RiAlertFill size={16} />
                                    <span>
                                        Insufficient balance! Required: {formatTokenAmount(total, tokenData[0]?.result as number)} tokens
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                )}
                <InputForm
                    label="Recipients (comma or new line separated)"
                    placeholder="0x123..., 0x456..."
                    value={recipients}
                    onChange={e => setRecipients(e.target.value)}
                    large={true}
                />
                <InputForm
                    label="Amounts (wei; comma or new line separated)"
                    placeholder="100, 200, 300..."
                    value={amounts}
                    onChange={e => setAmounts(e.target.value)}
                    large={true}
                />

                <div className="bg-white border border-zinc-300 rounded-lg p-4">
                    <h3 className="text-sm font-medium text-zinc-900 mb-3">Transaction Details</h3>
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-zinc-600">Token Name:</span>
                            <span className="font-mono text-zinc-900">
                                {tokenData?.[1]?.result as string}
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-zinc-600">Amount (wei):</span>
                            <span className="font-mono text-zinc-900">{total}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-sm text-zinc-600">Amount (tokens):</span>
                            <span className="font-mono text-zinc-900">
                                {formatTokenAmount(total, tokenData?.[0]?.result as number)}
                            </span>
                        </div>
                    </div>
                </div>

                {isUnsafeMode && (
                    <div className="mb-4 p-4 bg-red-50 text-red-600 rounded-lg flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <RiAlertFill size={20} />
                            <span>
                                Using{" "}
                                <span className="font-medium underline underline-offset-2 decoration-2 decoration-red-300">
                                    unsafe
                                </span>{" "}
                                super gas optimized mode
                            </span>
                        </div>
                        <div className="relative group">
                            <RiInformationLine className="cursor-help w-5 h-5 opacity-45" />
                            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-zinc-900 text-white text-sm rounded-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all w-64">
                                This mode skips certain safety checks to optimize for gas. Do not
                                use this mode unless you know how to verify the calldata of your
                                transaction.
                                <div className="absolute top-full left-1/2 -translate-x-1/2 -translate-y-1 border-8 border-transparent border-t-zinc-900"></div>
                            </div>
                        </div>
                    </div>
                )}

                <button
                    className={`cursor-pointer flex items-center justify-center w-full py-3 rounded-[9px] text-white transition-colors font-semibold relative border ${isUnsafeMode
                        ? "bg-red-500 hover:bg-red-600 border-red-500"
                        : "bg-blue-500 hover:bg-blue-600 border-blue-500"
                        } ${!hasEnoughTokens && tokenAddress ? "opacity-50 cursor-not-allowed" : ""}`}
                    onClick={handleSubmit}
                    disabled={isPending || (!hasEnoughTokens && tokenAddress !== "")}
                >
                    {/* Gradient */}
                    <div className="absolute w-full inset-0 bg-gradient-to-b from-white/25 via-80% to-transparent mix-blend-overlay z-10 rounded-lg" />
                    {/* Inner shadow */}
                    <div className="absolute w-full inset-0 mix-blend-overlay z-10 inner-shadow rounded-lg" />
                    {/* White inner border */}
                    <div className="absolute w-full inset-0 mix-blend-overlay z-10 border-[1.5px] border-white/20 rounded-lg" />
                    {isPending || error || isConfirming
                        ? getButtonContent()
                        : !hasEnoughTokens && tokenAddress
                            ? "Insufficient token balance"
                            : isUnsafeMode
                                ? "Send Tokens (Unsafe)"
                                : "Send Tokens"}
                </button>
            </div>
        </div>
    )
}
