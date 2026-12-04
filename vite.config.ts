import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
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

	return defineConfig({
		resolve: { tsconfigPaths: true },
		plugins: [
			devtools(),
			tailwindcss(),
			tanstackRouter({ target: "react", autoCodeSplitting: true }),
			viteReact(),
		],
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
