import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { isFetchAPIError } from "#/api/api";
import globalServices from "#/api/global";
import type { LabelKind, PrintLabelsResult } from "#/api/lot-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { type LabelCodes, renderManyLabelCodes } from "./barcodes";
import { LabelSheet } from "./components/label-sheet";
import type { LabelLayout } from "./layouts";

type Request = { kind: LabelKind; ids: string[]; copies?: number };
/** Cách dàn nhãn khi in (không gửi BE) */
type Placement = { layout: LabelLayout; startAt: number };
type Sheet = PrintLabelsResult & Placement & { codes: Map<string, LabelCodes> };

/** BE trả 422 khi có nhãn đã in mà chưa ghi lý do in lại */
function isReprintReasonError(error: unknown) {
	return (
		isFetchAPIError(error) &&
		error.status === 422 &&
		/in lại phải ghi lý do/i.test(getErrorMessage(error))
	);
}

/**
 * In nhãn: gọi `POST /labels/print` (ghi nhật ký in) → vẽ QR + Code128 → mở hộp thoại in.
 * Nhãn đã in trước đó → hỏi lý do in lại rồi gửi lại.
 * Trả `element` để render (dialog lý do + trang in) và `print()` để gọi.
 */
export function usePrintLabels() {
	const [sheet, setSheet] = useState<Sheet | null>(null);
	const [pending, setPending] = useState<{
		request: Request;
		placement: Placement;
		message: string;
	} | null>(null);
	const printedRef = useRef(false);

	const mutation = useMutation({
		mutationFn: async (input: Request & { reason?: string }) => {
			const { data } = await globalServices.packages.printLabels(input);
			const codes = await renderManyLabelCodes(
				data.labels.map((l) => l.barcode),
			);
			return { ...data, codes };
		},
	});

	// Trang in đã render vào DOM → mở hộp thoại in; in xong (hoặc huỷ) thì dọn
	useEffect(() => {
		if (!sheet || printedRef.current) return;
		printedRef.current = true;
		const done = () => setSheet(null);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => window.clearTimeout(timer);
	}, [sheet]);

	const run = async (
		request: Request,
		placement: Placement,
		reason?: string,
	) => {
		try {
			const result = await mutation.mutateAsync({ ...request, reason });
			const reprints = result.labels.filter((l) => l.is_reprint).length;
			toast.add({
				type: "success",
				title: `Đã tạo ${result.labels.length} nhãn`,
				description:
					reprints > 0 ? `${reprints} nhãn in lại (đã ghi lý do).` : undefined,
			});
			printedRef.current = false;
			setSheet({ ...result, ...placement });
		} catch (error) {
			if (!reason && isReprintReasonError(error)) {
				setPending({ request, placement, message: getErrorMessage(error) });
				return;
			}
			toast.add({ type: "error", title: getErrorMessage(error) });
			if (reason) throw error;
		}
	};

	const element = (
		<>
			<ConfirmDialog
				open={!!pending}
				onOpenChange={(open) => !open && setPending(null)}
				title="In lại nhãn"
				description={pending?.message}
				confirmLabel="In lại"
				reason="required"
				reasonLabel="Lý do in lại"
				reasonMaxLength={500}
				onConfirm={async (reason) => {
					if (!pending) return;
					await run(pending.request, pending.placement, reason);
					setPending(null);
				}}
			/>
			{sheet && (
				<LabelSheet
					layout={sheet.layout}
					startAt={sheet.startAt}
					labels={sheet.labels}
					copies={sheet.copies}
					codes={sheet.codes}
				/>
			)}
		</>
	);

	return {
		print: (request: Request, placement: Placement) => run(request, placement),
		isPending: mutation.isPending,
		element,
	};
}
