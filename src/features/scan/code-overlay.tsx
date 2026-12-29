import { BarcodeIcon, CheckIcon, QrCodeIcon } from "lucide-react";
import { cn } from "#/lib/utils";
import { codeKindLabels, type TrackedCode } from "./tracking";

export function CodeOverlay({
	codes,
	accepted,
}: {
	codes: readonly TrackedCode[];
	accepted?: string;
}) {
	return (
		<div className="pointer-events-none absolute inset-0 overflow-hidden">
			<svg aria-hidden className="absolute inset-0 size-full">
				{codes.map((c) => (
					<polygon
						key={c.id}
						data-kind={c.kind}
						points={c.corners.map((p) => `${p.x},${p.y}`).join(" ")}
						strokeWidth={c.key === accepted ? 5 : 3}
						strokeLinejoin="round"
						className={cn(
							c.kind === "qr" ? "stroke-emerald-400" : "stroke-amber-400",
							c.key !== accepted
								? "fill-transparent"
								: c.kind === "qr"
									? "fill-emerald-400/30"
									: "fill-amber-400/30",
						)}
					/>
				))}
			</svg>
			{codes.map((c) => {
				const Icon =
					c.key === accepted
						? CheckIcon
						: c.kind === "qr"
							? QrCodeIcon
							: BarcodeIcon;
				return (
					<span
						key={c.id}
						style={{ left: c.label.x, top: c.label.y }}
						className={cn(
							"absolute flex h-6 max-w-[40%] items-center gap-1 rounded-md px-1.5 text-xs text-black",
							c.kind === "qr" ? "bg-emerald-400" : "bg-amber-400",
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
