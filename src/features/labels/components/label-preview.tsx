import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	ZoomInIcon,
	ZoomOutIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import { renderManyLabelCodes } from "../barcodes";
import type { LabelLayout } from "../layouts";
import { fetchPreviewLabels, type PreviewRequest } from "../preview-data";
import { pageWindow } from "../preview-window";
import { LabelPage, paginateLabels } from "./label-sheet";

const PX_PER_MM = 96 / 25.4;
const MAX_HEIGHT = 440;
const CAPTION = 24;
const GAP = 12;
const VIEWPORT = MAX_HEIGHT + CAPTION;

function PreviewPage({
	request,
	layout,
	cells,
	separators,
}: {
	request: PreviewRequest;
	layout: LabelLayout;
	cells: (string | null)[];
	separators: boolean;
}) {
	const queryClient = useQueryClient();
	const ids = [...new Set(cells.filter((id) => id !== null))];
	const page = useQuery({
		queryKey: ["label-preview", request.kind, ids, request.lotIds ?? []],
		queryFn: async () => {
			const labels = await fetchPreviewLabels(queryClient, { ...request, ids });
			const codes = await renderManyLabelCodes(labels.map((l) => l.barcode));
			return { labels: new Map(labels.map((l) => [l.target_id, l])), codes };
		},
		staleTime: 30_000,
	});

	if (page.isPending) return <Skeleton className="size-full rounded-none" />;
	if (page.isError)
		return (
			<p className="flex size-full items-center justify-center bg-background p-4 text-center text-2xl text-destructive">
				{getErrorMessage(page.error, "Không tải được dữ liệu nhãn")}
			</p>
		);
	return (
		<LabelPage
			layout={layout}
			cells={cells.map((id) => (id && page.data.labels.get(id)) || null)}
			codes={page.data.codes}
			separators={separators}
		/>
	);
}

export function LabelPreview({
	request,
	layout,
	startAt,
	copies,
	separators,
}: {
	request: PreviewRequest;
	layout: LabelLayout;
	startAt: number;
	copies: number;
	separators: boolean;
}) {
	const { ids } = request;
	const pages = useMemo(
		() => paginateLabels({ layout, labels: ids, copies, startAt }),
		[layout, ids, copies, startAt],
	);

	const ref = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const observer = new ResizeObserver(([entry]) =>
			setWidth(entry.contentRect.width),
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	const pageW = layout.page.width * PX_PER_MM;
	const pageH = layout.page.height * PX_PER_MM;
	const fit = width ? Math.min(1, width / pageW, MAX_HEIGHT / pageH) : 0;
	const canZoom = fit > 0 && fit < 0.75;
	const [zoom, setZoom] = useState(false);
	const scale = zoom && canZoom ? 1 : fit;
	const stride = pageH * scale + CAPTION + GAP;

	const [position, setPosition] = useState(0);
	const { current, first, last } = pageWindow(
		position,
		VIEWPORT / stride,
		pages.length,
	);
	const goTo = (page: number) => {
		if (ref.current) ref.current.scrollTop = page * stride;
	};

	// biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi cỡ trang đổi
	useLayoutEffect(() => {
		goTo(position);
	}, [stride]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi các lựa chọn đổi
	useEffect(() => {
		goTo(0);
		setPosition(0);
	}, [layout.id, startAt, copies]);

	return (
		<div className="flex min-w-0 flex-col gap-2">
			<div className="flex min-h-8 items-center justify-between gap-2">
				<span className="text-sm font-medium">Xem trước</span>
				<div className="flex items-center gap-1">
					{canZoom && (
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setZoom((z) => !z)}
						>
							{zoom ? <ZoomOutIcon /> : <ZoomInIcon />}
							{zoom ? "Thu nhỏ" : "Cỡ thật"}
						</Button>
					)}
					{pages.length > 1 && (
						<div className="flex items-center gap-1">
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Trang trước"
								disabled={current === 0}
								onClick={() => goTo(current - 1)}
							>
								<ChevronLeftIcon />
							</Button>
							<span className="min-w-16 text-center text-xs tabular-nums text-muted-foreground">
								Trang {current + 1} / {pages.length}
							</span>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Trang sau"
								disabled={current >= pages.length - 1}
								onClick={() => goTo(current + 1)}
							>
								<ChevronRightIcon />
							</Button>
						</div>
					)}
				</div>
			</div>
			<div
				ref={ref}
				className="overflow-auto rounded-xl bg-muted/60 px-3 [scrollbar-gutter:stable]"
				style={{ maxHeight: VIEWPORT }}
				onScroll={(e) => setPosition(e.currentTarget.scrollTop / stride)}
			>
				<div
					className="relative min-w-full"
					style={{
						width: pageW * scale,
						height:
							pages.length > 1
								? (pages.length - 1) * stride + VIEWPORT
								: stride,
					}}
				>
					{scale > 0 &&
						pages.slice(first, last + 1).map((cells, i) => {
							const index = first + i;
							return (
								<div
									key={index}
									className="absolute inset-x-0"
									style={{ top: index * stride }}
								>
									<div
										className="flex items-center justify-center text-xs tabular-nums text-muted-foreground"
										style={{ height: CAPTION }}
									>
										Trang {index + 1} / {pages.length}
									</div>
									<div
										className="mx-auto overflow-hidden rounded-sm shadow-md ring-1 ring-black/10"
										style={{ width: pageW * scale, height: pageH * scale }}
									>
										<div
											style={{
												width: pageW,
												height: pageH,
												transform: `scale(${scale})`,
												transformOrigin: "top left",
											}}
										>
											<PreviewPage
												request={request}
												layout={layout}
												cells={cells}
												separators={separators}
											/>
										</div>
									</div>
								</div>
							);
						})}
				</div>
			</div>
		</div>
	);
}
