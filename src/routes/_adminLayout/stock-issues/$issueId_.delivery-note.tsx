import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLinkIcon, PrinterIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import * as z from "zod";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { Button, buttonVariants } from "#/components/ui/button";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { renderQr } from "#/features/labels/barcodes";
import {
	DELIVERY_COPIES,
	DeliveryNoteCopy,
	DeliveryNoteSheets,
} from "#/features/stock-issues/components/delivery-note-sheet";
import { deliveryLink } from "#/features/stock-issues/components/delivery-status-card";
import { deliveryNoteQueryOptions } from "#/features/stock-issues/queries";
import { getPrintRoot } from "#/lib/print-root";

export const Route = createFileRoute(
	"/_adminLayout/stock-issues/$issueId_/delivery-note",
)({
	validateSearch: z.object({
		prices: z.boolean().optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_VIEW"),
	loader: ({ context, params }) => {
		void context.queryClient.prefetchQuery(
			deliveryNoteQueryOptions(params.issueId),
		);
	},
	component: DeliveryNotePage,
});

function DeliveryNotePage() {
	const { issueId } = Route.useParams();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const showPrices = search.prices === true;
	const note = useQuery(deliveryNoteQueryOptions(issueId));
	const data = note.data;
	const link = data?.confirmation ? deliveryLink(data.confirmation) : null;
	const qr = useQuery({
		queryKey: ["qr", link],
		queryFn: () => renderQr(link ?? ""),
		enabled: !!link,
		staleTime: Number.POSITIVE_INFINITY,
	});
	const [printing, setPrinting] = useState(false);

	useEffect(() => {
		if (!printing) return;
		const done = () => setPrinting(false);
		window.addEventListener("afterprint", done, { once: true });
		const timer = window.setTimeout(() => window.print(), 50);
		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("afterprint", done);
		};
	}, [printing]);

	const qrSvg = qr.data ?? null;
	const ready = !!data && (!link || !!qrSvg);

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb="Phiếu giao hàng"
				back={{
					to: "/stock-issues/$issueId",
					params: { issueId },
					label: data?.issue_number ?? "Phiếu xuất kho",
				}}
				title="In phiếu xuất kho giao khách"
				description={`In ${DELIVERY_COPIES.length} liên trên khổ A4: ${DELIVERY_COPIES.join(", ")}.`}
				actions={
					<>
						{link && (
							<a
								href={link}
								target="_blank"
								rel="noreferrer"
								className={buttonVariants({ variant: "outline" })}
							>
								<ExternalLinkIcon />
								Trang xác nhận
							</a>
						)}
						<Button disabled={!ready} onClick={() => setPrinting(true)}>
							<PrinterIcon />
							In phiếu
						</Button>
					</>
				}
			/>

			<div className="flex items-center gap-2">
				<Checkbox
					id="delivery-show-prices"
					checked={showPrices}
					onCheckedChange={(checked) =>
						navigate({
							search: { prices: checked ? true : undefined },
							replace: true,
						})
					}
				/>
				<Label htmlFor="delivery-show-prices" className="font-normal">
					Hiện đơn giá và thành tiền
				</Label>
			</div>

			{note.isPending ? (
				<Skeleton className="h-[60vh] w-full rounded-2xl" />
			) : !data ? (
				<LoadError
					error={note.error}
					fallback="Không tải được phiếu giao hàng"
					onRetry={() => note.refetch()}
				/>
			) : (
				<div className="overflow-x-auto rounded-2xl border bg-muted/40 p-4">
					<div className="mx-auto w-[210mm] min-w-[210mm] bg-white px-[12mm] py-[10mm] shadow-sm">
						<DeliveryNoteCopy
							note={data}
							copy={DELIVERY_COPIES[0]}
							showPrices={showPrices}
							qr={qrSvg}
						/>
					</div>
				</div>
			)}

			{printing &&
				data &&
				createPortal(
					<>
						<style>
							{"@page { size: A4 portrait; margin: 10mm 10mm 12mm; }"}
						</style>
						<DeliveryNoteSheets
							note={data}
							showPrices={showPrices}
							qr={qrSvg}
						/>
					</>,
					getPrintRoot(),
				)}
		</div>
	);
}
