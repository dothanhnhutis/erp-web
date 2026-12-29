import type { DetectedCode } from "./detector";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type CodeKind = "qr" | "barcode";

export type TrackedCode = {
	id: string;
	key: string;
	kind: CodeKind;
	code: string;
	corners: Point[];
	label: Point;
};

export const codeKindLabels: Record<CodeKind, string> = {
	qr: "QR",
	barcode: "Mã vạch",
};

const MIN_THICKNESS = 28;
const LABEL_HEIGHT = 28;

export const codeKind = (format: string): CodeKind =>
	format === "qr_code" ? "qr" : "barcode";

export function toBox(point: Point, video: Size, box: Size): Point {
	const scale = Math.max(box.width / video.width, box.height / video.height);
	return {
		x: point.x * scale + (box.width - video.width * scale) / 2,
		y: point.y * scale + (box.height - video.height * scale) / 2,
	};
}

export function thicken(corners: Point[], min = MIN_THICKNESS): Point[] {
	const [a, b, c, d] = corners;
	if (!a || !b || !c || !d) return corners;
	const length = Math.hypot(b.x - a.x, b.y - a.y);
	const thickness =
		(Math.hypot(d.x - a.x, d.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y)) / 2;
	if (length === 0 || thickness >= min) return corners;
	const add = (min - thickness) / 2;
	const nx = (-(b.y - a.y) / length) * add;
	const ny = ((b.x - a.x) / length) * add;
	const side =
		thickness > 0 && (d.x - a.x) * nx + (d.y - a.y) * ny < 0 ? -1 : 1;
	const move = (p: Point, dir: number) => ({
		x: p.x + nx * side * dir,
		y: p.y + ny * side * dir,
	});
	return [move(a, -1), move(b, -1), move(c, 1), move(d, 1)];
}

export function trackCode(
	detected: DetectedCode,
	code: string,
	index: number,
	video: Size,
	box: Size,
): TrackedCode {
	const kind = codeKind(detected.format);
	const corners = thicken(
		detected.cornerPoints.map((p) => toBox(p, video, box)),
	);
	const top = Math.min(...corners.map((p) => p.y));
	const bottom = Math.max(...corners.map((p) => p.y));
	const left = Math.min(...corners.map((p) => p.x));
	return {
		id: `${kind}:${code}:${index}`,
		key: `${kind}:${code}`,
		kind,
		code,
		corners,
		label: {
			x: Math.min(Math.max(left, 4), box.width * 0.6),
			y:
				top >= LABEL_HEIGHT
					? top - LABEL_HEIGHT
					: Math.min(bottom + 4, box.height - LABEL_HEIGHT),
		},
	};
}
