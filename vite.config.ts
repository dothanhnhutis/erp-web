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
	});
};
