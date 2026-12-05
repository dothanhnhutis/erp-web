import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ChevronLeftIcon,
	ChevronRightIcon,
	ZoomInIcon,
	ZoomOutIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import { renderManyLabelCodes } from "../barcodes";
import type { LabelLayout } from "../layouts";
import {
	fetchPreviewLabels,
	PREVIEW_LIMIT,
	type PreviewRequest,
} from "../preview-data";
import { LabelPage, paginateLabels } from "./label-sheet";

const PX_PER_MM = 96 / 25.4;
/** Chiều cao tối đa của trang xem trước (px) */
const MAX_HEIGHT = 440;

/** Bề ngang hiện tại của phần tử (theo dõi khi dialog đổi cỡ) */
function useWidth<T extends HTMLElement>() {
	const ref = useRef<T>(null);
	const [width, setWidth] = useState(0);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		setWidth(el.clientWidth);
		const observer = new ResizeObserver(([entry]) =>
			setWidth(entry.contentRect.width),
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);
	return [ref, width] as const;
}

/**
 * Xem trước nhãn đúng khổ / ô bắt đầu / số bản đang chọn, thu nhỏ vừa khung. Dữ liệu lấy từ API
 * chỉ đọc (tối đa `PREVIEW_LIMIT` nhãn đầu) nên không ghi nhật ký in.
 */
export function LabelPreview({
	request,
	layout,
	startAt,
	copies,
	totalPages,
}: {
	request: PreviewRequest;
	layout: LabelLayout;
	startAt: number;
	copies: number;
	/** Tổng số trang khi in thật (mọi nhãn) */
	totalPages: number;
}) {
	const queryClient = useQueryClient();
	const preview = useQuery({
		queryKey: [
			"label-preview",
			request.kind,
			request.ids.slice(0, PREVIEW_LIMIT),
			request.lotIds ?? [],
		],
		queryFn: async () => {
			const labels = await fetchPreviewLabels(queryClient, request);
			const codes = await renderManyLabelCodes(labels.map((l) => l.barcode));
			return { labels, codes };
		},
		staleTime: 30_000,
	});

	const pages = preview.data
		? paginateLabels({ layout, labels: preview.data.labels, copies, startAt })
		: [];
	const [page, setPage] = useState(0);
	// Đổi khổ / ô bắt đầu / số bản → về trang đầu
	// biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi các lựa chọn đổi
	useEffect(() => setPage(0), [layout.id, startAt, copies]);
	const current = Math.min(page, Math.max(0, pages.length - 1));

	const [ref, width] = useWidth<HTMLDivElement>();
	const pageW = layout.page.width * PX_PER_MM;
	const pageH = layout.page.height * PX_PER_MM;
	const fit = width ? Math.min(1, width / pageW, MAX_HEIGHT / pageH) : 0;
	// Tờ decal thu nhỏ nhiều thì chữ khó đọc: cho xem cỡ thật (cuộn trong khung)
	const canZoom = fit > 0 && fit < 0.75;
	const [zoom, setZoom] = useState(false);
	const scale = zoom && canZoom ? 1 : fit;
	// Nhãn đầu có thể chưa lấy hết (chỉ xem trước PREVIEW_LIMIT nhãn): trang cuối có thể thiếu
	const partial = request.ids.length > PREVIEW_LIMIT;

	return (
		<div className="flex min-w-0 flex-col gap-2">
			<div className="flex items-center justify-between gap-2">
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
								onClick={() => setPage(current - 1)}
							>
								<ChevronLeftIcon />
							</Button>
							<span className="min-w-16 text-center text-xs tabular-nums text-muted-foreground">
								Trang {current + 1} / {totalPages}
							</span>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Trang sau"
								disabled={current >= pages.length - 1}
								onClick={() => setPage(current + 1)}
							>
								<ChevronRightIcon />
							</Button>
						</div>
					)}
				</div>
			</div>
			<div
				className="overflow-auto rounded-xl bg-muted/60 p-3"
				style={{ maxHeight: MAX_HEIGHT + 24 }}
			>
				<div
					ref={ref}
					className="flex min-h-40 w-full items-start justify-center-safe"
				>
					{preview.isPending || !scale ? (
						<Skeleton
							className="w-full"
							style={{
								aspectRatio: `${pageW} / ${pageH}`,
								maxHeight: MAX_HEIGHT,
							}}
						/>
					) : preview.isError ? (
						<p className="self-center text-sm text-destructive">
							{getErrorMessage(preview.error, "Không tải được dữ liệu nhãn")}
						</p>
					) : pages.length === 0 ? (
						<p className="self-center text-sm text-muted-foreground">
							Không có nhãn để xem trước
						</p>
					) : (
						<div
							className="shrink-0 overflow-hidden rounded-sm shadow-md ring-1 ring-black/10"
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
								<LabelPage
									layout={layout}
									cells={pages[current]}
									codes={preview.data.codes}
									outline
								/>
							</div>
						</div>
					)}
				</div>
			</div>
			<p className="text-xs text-muted-foreground">
				Khung đứt chỉ để xem ranh giới ô, không in ra.
				{partial &&
					` Chỉ xem trước ${PREVIEW_LIMIT} nhãn đầu; khi in sẽ đủ ${request.ids.length} nhãn.`}
			</p>
		</div>
	);
}
