import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import viteReact from "@vitejs/plugin-react";
import { type ConfigEnv, defineConfig, loadEnv } from "vite";

export default ({ mode }: ConfigEnv) => {
	const env = loadEnv(mode, process.cwd(), "");

	Object.assign(process.env, env);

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
					codeSplitting: {
						groups: [
							{
								name: "vendor-react",
								test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
								priority: 30,
							},
							{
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
