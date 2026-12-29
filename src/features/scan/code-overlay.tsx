import { BarcodeIcon, CheckIcon, QrCodeIcon, XIcon } from "lucide-react";
import { cn } from "#/lib/utils";
import { codeKindLabels, type TrackedCode } from "./tracking";

export function CodeOverlay({
	codes,
	accepted,
	rejected = false,
}: {
	codes: readonly TrackedCode[];
	accepted?: string;
	rejected?: boolean;
}) {
	return (
		<div className="pointer-events-none absolute inset-0 overflow-hidden">
			<svg aria-hidden className="absolute inset-0 size-full">
				{codes.map((c) => {
					const current = c.key === accepted;
					const refused = current && rejected;
					return (
						<polygon
							key={c.id}
							data-kind={c.kind}
							data-rejected={refused || undefined}
							points={c.corners.map((p) => `${p.x},${p.y}`).join(" ")}
							strokeWidth={current ? 5 : 3}
							strokeLinejoin="round"
							className={cn(
								refused
									? "stroke-red-500"
									: c.kind === "qr"
										? "stroke-emerald-400"
										: "stroke-amber-400",
								!current
									? "fill-transparent"
									: refused
										? "fill-red-500/40"
										: c.kind === "qr"
											? "fill-emerald-400/30"
											: "fill-amber-400/30",
							)}
						/>
					);
				})}
			</svg>
			{codes.map((c) => {
				const current = c.key === accepted;
				const refused = current && rejected;
				const Icon = refused
					? XIcon
					: current
						? CheckIcon
						: c.kind === "qr"
							? QrCodeIcon
							: BarcodeIcon;
				return (
					<span
						key={c.id}
						style={{ left: c.label.x, top: c.label.y }}
						className={cn(
							"absolute flex h-6 max-w-[40%] items-center gap-1 rounded-md px-1.5 text-xs",
							refused
								? "bg-red-600 text-white"
								: c.kind === "qr"
									? "bg-emerald-400 text-black"
									: "bg-amber-400 text-black",
						)}
					>
						<Icon className="size-3.5 shrink-0" />
						<span className="shrink-0 font-semibold">
							{codeKindLabels[c.kind]}
						</span>
						<span className="truncate font-mono">{c.code}</span>
					</span>
				);
			})}
		</div>
	);
}
