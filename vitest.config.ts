import { defineConfig } from "vitest/config";

// Unit test cho hàm thuần (lib, chuyển đổi form...): không cần plugin router / devtools của app
export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		include: ["src/**/*.test.ts"],
		environment: "node",
	},
});
