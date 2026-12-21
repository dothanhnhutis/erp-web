import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CopyIcon, PrinterIcon } from "lucide-react";
import { LoadError } from "#/components/common/load-error";
import { StatusBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { toast } from "#/components/ui/toast";
import { formatDateTime } from "#/lib/format";
import { deliveryStatusMap } from "../delivery";
import { deliveryNoteQueryOptions } from "../queries";

export function deliveryLink(confirmation: {
	token: string;
	url: string | null;
}) {
	return (
		confirmation.url ??
		`${window.location.origin}/giao-hang/${confirmation.token}`
	);
}

export function DeliveryStatusCard({ issueId }: { issueId: string }) {
	const note = useQuery(deliveryNoteQueryOptions(issueId));
	const c = note.data?.confirmation;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Giao hàng</CardTitle>
				<CardDescription>
					Khách quét mã QR trên phiếu để xác nhận đã nhận hàng.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3 text-sm">
				{note.isPending ? (
					<Skeleton className="h-16 w-full" />
				) : note.isError ? (
					<LoadError
						error={note.error}
						fallback="Không tải được trạng thái giao hàng"
						onRetry={() => note.refetch()}
					/>
				) : c ? (
					<>
						<StatusBadge status={c.status} map={deliveryStatusMap} />
						{c.receiver_name && (
							<div>
								Người nhận:{" "}
								<span className="font-medium">{c.receiver_name}</span>
								{c.receiver_phone && ` · ${c.receiver_phone}`}
							</div>
						)}
						{c.confirmed_at && (
							<div className="text-muted-foreground">
								Lúc {formatDateTime(c.confirmed_at)}
							</div>
						)}
						{c.note && (
							<div
								className={
									c.status === "PROBLEM"
										? "rounded-xl bg-destructive/10 px-3 py-2 text-destructive"
										: "text-muted-foreground"
								}
							>
								{c.note}
							</div>
						)}
						{c.status === "PENDING" && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={async () => {
									await navigator.clipboard.writeText(deliveryLink(c));
									toast.add({
										type: "success",
										title: "Đã chép link xác nhận",
									});
								}}
							>
								<CopyIcon />
								Chép link xác nhận
							</Button>
						)}
					</>
				) : null}
				<Link
					to="/stock-issues/$issueId/delivery-note"
					params={{ issueId }}
					className={buttonVariants({ className: "w-full" })}
				>
					<PrinterIcon />
					In phiếu giao hàng
				</Link>
			</CardContent>
		</Card>
	);
}
