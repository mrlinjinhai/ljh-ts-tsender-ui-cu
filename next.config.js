/** @type {import('next').NextConfig} */
const nextConfig = {
    distDir: "out",
    output: "export",
    images: {
        unoptimized: true,
    },
    basePath: "",
    assetPrefix: "./",
    trailingSlash: true,
    // Disable tracing to avoid Windows permission issues
    experimental: {
        swcTraceProfiling: false,
    },
    typescript: {
        ignoreBuildErrors: false,
    },
}

module.exports = nextConfig
