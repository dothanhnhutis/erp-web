import type { CSSProperties, ReactNode } from "react";

const MAX_FLOOR = 26;

export function nameFloor(name: ReactNode): CSSProperties {
	const length = typeof name === "string" ? name.trim().length : MAX_FLOOR;
	return {
		"--name-floor": `${Math.min(length, MAX_FLOOR)}ch`,
	} as CSSProperties;
}
