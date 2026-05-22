export function formatTokenAmount(weiAmount: bigint | number, decimals: number): string {
    // Convert to number for calculation (safe for display purposes)
    const weiNumber = typeof weiAmount === 'bigint' ? Number(weiAmount) : weiAmount
    const tokenAmount = weiNumber / Math.pow(10, decimals)
    return tokenAmount.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })
}
