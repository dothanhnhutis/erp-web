import { PrinterIcon } from "lucide-react";
import { useState } from "react";
import type { LabelKind } from "#/api/lot-api";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { Spinner } from "#/components/ui/spinner";
import { Switch } from "#/components/ui/switch";
import { cn } from "#/lib/utils";
import {
	isSheet,
	LABEL_LAYOUTS,
	type LabelLayout,
	lastLayout,
	rememberLayout,
} from "../layouts";
import type { PreviewRequest } from "../preview-data";
import { LabelPreview } from "./label-preview";

export type PrintOptions = {
	layout: LabelLayout;
	startAt: number;
	copies: number;
	separators: boolean;
};

export function PrintOptionsDialog({
	open,
	onOpenChange,
	kind,
	preview,
	pending,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	kind: LabelKind;
	preview: PreviewRequest;
	pending?: boolean;
	onConfirm: (options: PrintOptions) => void;
}) {
	const [layout, setLayout] = useState(() => lastLayout(kind));
	const [startAt, setStartAt] = useState(1);
	const [copies, setCopies] = useState("1");
	const [separators, setSeparators] = useState(true);
	const count = preview.ids.length;
	const copiesNum = Math.min(100, Math.max(1, Number(copies) || 1));
	const perPage = layout.cols * layout.rows;
	const total = count * copiesNum;
	const pages = Math.ceil(
		(total + (isSheet(layout) ? startAt - 1 : 0)) / perPage,
	);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg md:max-w-4xl">
				<DialogHeader>
					<DialogTitle>In nhãn</DialogTitle>
					<DialogDescription>
						{count} nhãn × {copiesNum} bản = {total} nhãn · {pages} trang
					</DialogDescription>
				</DialogHeader>

				<div className="grid gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
					<div className="space-y-4">
						<fieldset className="space-y-2">
							<legend className="mb-2 text-sm font-medium">Khổ giấy</legend>
							{LABEL_LAYOUTS.map((l) => (
								<label
									key={l.id}
									className={cn(
										"flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
										l.id === layout.id && "border-primary ring-1 ring-primary",
									)}
								>
									<input
										type="radio"
										name="label-layout"
										className="sr-only"
										checked={l.id === layout.id}
										onChange={() => {
											setLayout(l);
											setStartAt(1);
										}}
									/>
									<span className="min-w-0 flex-1">
										<span className="block text-sm font-medium">{l.label}</span>
										<span className="block text-xs text-muted-foreground">
											{l.description}
										</span>
									</span>
								</label>
							))}
						</fieldset>

						{isSheet(layout) && (
							<div className="space-y-2">
								<div className="text-sm font-medium">
									Bắt đầu từ ô {startAt}
									<span className="ml-1 font-normal text-muted-foreground">
										(bấm ô đầu còn trống trên tờ đã dùng dở)
									</span>
								</div>
								<div
									className="grid w-fit gap-1 rounded-lg border bg-muted/30 p-2"
									style={{
										gridTemplateColumns: `repeat(${layout.cols}, auto)`,
									}}
								>
									{Array.from({ length: perPage }, (_, i) => {
										const n = i + 1;
										return (
											<button
												key={n}
												type="button"
												aria-label={`Ô ${n}`}
												aria-pressed={n === startAt}
												onClick={() => setStartAt(n)}
												className={cn(
													"h-5 w-8 rounded-sm border text-[10px] tabular-nums transition-colors",
													n < startAt
														? "border-dashed bg-transparent text-muted-foreground/50"
														: "bg-background",
													n === startAt &&
														"border-primary bg-primary text-primary-foreground",
												)}
											>
												{n}
											</button>
										);
									})}
								</div>
							</div>
						)}

						{isSheet(layout) && (
							<div className="space-y-1">
								<div className="flex items-center gap-2">
									<Switch
										id="label-separators"
										checked={separators}
										onCheckedChange={setSeparators}
									/>
									<Label htmlFor="label-separators">In đường phân cách</Label>
								</div>
								<p className="text-xs text-muted-foreground">
									Nét đứt giữa các nhãn để cắt. Tắt khi dùng giấy decal đã cắt
									sẵn.
								</p>
							</div>
						)}

						<div className="flex items-center gap-3">
							<Label htmlFor="label-copies">Số bản mỗi nhãn</Label>
							<Input
								id="label-copies"
								type="number"
								min={1}
								max={100}
								inputMode="numeric"
								className="w-24"
								value={copies}
								onChange={(e) => setCopies(e.target.value)}
							/>
						</div>
					</div>

					<LabelPreview
						request={preview}
						layout={layout}
						startAt={isSheet(layout) ? startAt : 1}
						copies={copiesNum}
						separators={separators}
						totalPages={pages}
					/>
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Huỷ
					</Button>
					<Button
						disabled={pending}
						onClick={() => {
							rememberLayout(kind, layout.id);
							onConfirm({ layout, startAt, copies: copiesNum, separators });
						}}
					>
						{pending ? <Spinner /> : <PrinterIcon />}
						In {total} nhãn
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
