import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import viteReact from "@vitejs/plugin-react";
import { type ConfigEnv, defineConfig, loadEnv } from "vite";

// const config = defineConfig({
//   resolve: { tsconfigPaths: true },
//   plugins: [
//     devtools(),
//     tailwindcss(),
//     tanstackRouter({ target: 'react', autoCodeSplitting: true }),
//     viteReact(),
//   ],
// })

// export default config

export default ({ mode }: ConfigEnv) => {
	// Load all environment variables
	const env = loadEnv(mode, process.cwd(), "");

	// Assign to Node.js environment
	Object.assign(process.env, env);

	// Camera (quét mã) chỉ chạy trên HTTPS / localhost: `VITE_DEV_HTTPS=1 pnpm dev` → HTTPS chứng chỉ
	// tự ký + mở cho mạng LAN để thử bằng điện thoại / iPad. Trang HTTPS không gọi được API HTTP
	// (mixed content) → proxy `/api` về API (`VITE_DEV_API_TARGET`, mặc định http://localhost:4000);
	// khi đó đặt `VITE_SERVER_URL=/api/v1`.
	const devHttps = env.VITE_DEV_HTTPS === "1";

	return defineConfig({
		resolve: { tsconfigPaths: true },
		plugins: [
			devtools(),
			tailwindcss(),
			tanstackRouter({ target: "react", autoCodeSplitting: true }),
			viteReact(),
			...(devHttps ? [basicSsl()] : []),
		],
		server: devHttps
			? {
					host: true,
					proxy: {
						"/api": {
							target: env.VITE_DEV_API_TARGET || "http://localhost:4000",
							changeOrigin: true,
						},
					},
				}
			: undefined,
		build: {
			rolldownOptions: {
				output: {
					// Thư viện ít đổi tách chunk riêng: deploy code app không làm mất cache phần vendor
					codeSplitting: {
						groups: [
							{
								name: "vendor-react",
								test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
								priority: 30,
							},
							{
								// Router + query: luôn cần khi khởi động (form / table tải theo trang)
								name: "vendor-tanstack",
								test: /node_modules[\\/]@tanstack[\\/](react-router|router-core|history|react-query|query-core|react-store|store)[\\/]/,
								priority: 20,
							},
						],
					},
				},
			},
		},
	});
};
