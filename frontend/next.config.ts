import type { NextConfig } from "next";
import path from "node:path";

const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const distDir = process.env.NODE_ENV === "development" ? ".next-dev" : ".next";

const nextConfig: NextConfig = {
	reactStrictMode: true,
	poweredByHeader: false,
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "X-Frame-Options", value: "DENY" },
					{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
					{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
					{
						key: "Content-Security-Policy",
						value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
					},
					...(process.env.NODE_ENV === "production"
						? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
						: []),
				],
			},
		];
	},
	distDir,
	outputFileTracingRoot: path.resolve(__dirname, ".."),
	outputFileTracingIncludes: {
		"/api/*": [
			"../node_modules/@sparticuz/chromium/bin/**/*",
			"../backend/node_modules/@sparticuz/chromium/bin/**/*",
			"./node_modules/@sparticuz/chromium/bin/**/*",
		],
	},
	basePath,
	assetPrefix: basePath || undefined,
	experimental: {
		externalDir: true,
	},
	webpack(config, { isServer }) {
		if (isServer) {
			// RAMU does not install Nest's optional transports; keep serverless
			// bundling from treating their guarded runtime imports as required.
			config.resolve.alias["@nestjs/websockets/socket-module"] = false;
			config.resolve.alias["@nestjs/microservices/microservices-module"] = false;
		}
		return config;
	},
	serverExternalPackages: [
		"@nestjs/common",
		"@nestjs/core",
		"@nestjs/platform-fastify",
		"@fastify/cookie",
		"@fastify/cors",
		"@fastify/multipart",
		"argon2",
		"@sparticuz/chromium",
		"puppeteer-core",
		"pg",
		"sharp",
	],
	trailingSlash: demoMode,
	output: demoMode ? "export" : undefined,
	images: demoMode ? { unoptimized: true } : undefined,
};

export default nextConfig;
