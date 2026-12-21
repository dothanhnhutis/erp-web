import { useForm } from "@tanstack/react-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
	CircleAlertIcon,
	CircleCheckIcon,
	CircleXIcon,
	PackageCheckIcon,
} from "lucide-react";
import * as z from "zod";
import { isFetchAPIError } from "#/api/api";
import type { PublicDelivery } from "#/api/delivery-api";
import globalServices from "#/api/global";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "#/components/ui/field";
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { applyServerErrors, getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/giao-hang/$token")({
	component: DeliveryConfirmPage,
});

const queryKey = (token: string) => ["public-delivery", token] as const;

function DeliveryConfirmPage() {
	const { token } = Route.useParams();
	const delivery = useQuery({
		queryKey: queryKey(token),
		queryFn: async () => (await globalServices.delivery.get(token)).data,
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
	});

	return (
		<div className="min-h-svh bg-muted/40 p-4 md:p-8">
			<div className="mx-auto w-full max-w-xl space-y-4">
				{delivery.isPending ? (
					<div className="space-y-4">
						<Skeleton className="h-28 w-full rounded-2xl" />
						<Skeleton className="h-64 w-full rounded-2xl" />
					</div>
				) : delivery.isError ? (
					<Message
						icon={<CircleXIcon className="size-10 text-destructive" />}
						title={
							isFetchAPIError(delivery.error) && delivery.error.status === 404
								? "Không tìm thấy phiếu giao hàng"
								: "Không tải được phiếu giao hàng"
						}
						description={
							isFetchAPIError(delivery.error) && delivery.error.status === 404
								? "Mã QR không đúng hoặc phiếu đã bị xoá. Vui lòng liên hệ bên giao hàng."
								: getErrorMessage(delivery.error)
						}
						action={
							<Button variant="outline" onClick={() => delivery.refetch()}>
								Thử lại
							</Button>
						}
					/>
				) : (
					<DeliveryView token={token} delivery={delivery.data} />
				)}
			</div>
		</div>
	);
}

function Message({
	icon,
	title,
	description,
	action,
}: {
	icon: React.ReactNode;
	title: string;
	description?: React.ReactNode;
	action?: React.ReactNode;
}) {
	return (
		<Card>
			<CardContent className="flex flex-col items-center gap-3 py-8 text-center">
				{icon}
				<h1 className="text-lg font-semibold">{title}</h1>
				{description && (
					<p className="text-sm text-balance text-muted-foreground">
						{description}
					</p>
				)}
				{action}
			</CardContent>
		</Card>
	);
}

function DeliveryView({
	token,
	delivery,
}: {
	token: string;
	delivery: PublicDelivery;
}) {
	return (
		<>
			<Card>
				<CardHeader className="space-y-1">
					<div className="text-sm text-muted-foreground">
						{delivery.company.name || "Phiếu giao hàng"}
						{delivery.company.phone && ` · ĐT ${delivery.company.phone}`}
					</div>
					<CardTitle className="flex items-center gap-2 text-xl">
						<PackageCheckIcon className="size-5" />
						Phiếu giao hàng {delivery.issue_number}
					</CardTitle>
					<div className="text-sm text-muted-foreground">
						Xuất lúc {formatDateTime(delivery.issued_at)}
					</div>
					{delivery.customer_name && (
						<div className="text-sm">
							Khách hàng:{" "}
							<span className="font-medium">{delivery.customer_name}</span>
						</div>
					)}
					{delivery.ship_address && (
						<div className="text-sm">Giao đến: {delivery.ship_address}</div>
					)}
				</CardHeader>
				<CardContent>
					<ul className="divide-y">
						{delivery.lines.map((l) => (
							<li
								key={l.line_no}
								className="flex items-start justify-between gap-3 py-2"
							>
								<div className="min-w-0">
									<div className="font-medium">{l.item_name}</div>
									<div className="text-xs text-muted-foreground">
										{l.item_code} · Lô {l.market_lot_code ?? l.lot_code}
										{l.expiry_date &&
											` · HSD ${formatPartialDate(l.expiry_date)}`}
									</div>
								</div>
								<div className="shrink-0 text-right font-medium whitespace-nowrap">
									{formatNumber(l.qty)} {l.uom_code}
								</div>
							</li>
						))}
					</ul>
				</CardContent>
			</Card>

			{delivery.cancelled ? (
				<Message
					icon={<CircleXIcon className="size-10 text-destructive" />}
					title="Phiếu xuất kho này đã bị huỷ"
					description="Không cần xác nhận. Vui lòng liên hệ bên giao hàng nếu có thắc mắc."
				/>
			) : delivery.status === "PENDING" ? (
				<ConfirmForm token={token} />
			) : (
				<Message
					icon={
						delivery.status === "RECEIVED" ? (
							<CircleCheckIcon className="size-10 text-green-600" />
						) : (
							<CircleAlertIcon className="size-10 text-amber-600" />
						)
					}
					title={
						delivery.status === "RECEIVED"
							? "Đã xác nhận nhận đủ hàng"
							: "Đã ghi nhận vấn đề khi nhận hàng"
					}
					description={
						<>
							{delivery.receiver_name && (
								<>Người nhận: {delivery.receiver_name}. </>
							)}
							{delivery.confirmed_at &&
								`Lúc ${formatDateTime(delivery.confirmed_at)}.`}
							{delivery.note && (
								<span className="mt-2 block">Nội dung: {delivery.note}</span>
							)}
						</>
					}
				/>
			)}
		</>
	);
}

const schema = z
	.object({
		status: z.enum(["RECEIVED", "PROBLEM"]),
		receiver_name: z
			.string()
			.trim()
			.min(1, "Vui lòng nhập tên người nhận hàng")
			.max(255, "Tên người nhận tối đa 255 ký tự"),
		receiver_phone: z.string().trim().max(50, "Số điện thoại tối đa 50 ký tự"),
		note: z.string().max(1000, "Nội dung tối đa 1000 ký tự"),
	})
	.refine((v) => v.status !== "PROBLEM" || v.note.trim().length > 0, {
		path: ["note"],
		message: "Vui lòng ghi rõ vấn đề gặp phải",
	});

function ConfirmForm({ token }: { token: string }) {
	const queryClient = useQueryClient();
	const confirm = useMutation({
		mutationFn: (input: z.infer<typeof schema>) =>
			globalServices.delivery.confirm(token, {
				status: input.status,
				receiver_name: input.receiver_name.trim(),
				receiver_phone: input.receiver_phone.trim() || undefined,
				note: input.note.trim() || undefined,
			}),
		onSuccess: (res) => queryClient.setQueryData(queryKey(token), res.data),
		onError: (error) => {
			if (isFetchAPIError(error) && error.status === 409)
				void queryClient.invalidateQueries({ queryKey: queryKey(token) });
		},
	});

	const form = useForm({
		defaultValues: {
			status: "RECEIVED" as "RECEIVED" | "PROBLEM",
			receiver_name: "",
			receiver_phone: "",
			note: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await confirm.mutateAsync(value);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Xác nhận nhận hàng</CardTitle>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						e.stopPropagation();
						form.handleSubmit();
					}}
				>
					<FieldGroup>
						<form.Field name="status">
							{(field) => (
								<Field>
									<FieldLabel>Tình trạng hàng nhận được</FieldLabel>
									<div className="grid grid-cols-2 gap-2">
										{(
											[
												["RECEIVED", "Đã nhận đủ hàng"],
												["PROBLEM", "Có vấn đề"],
											] as const
										).map(([value, label]) => (
											<Button
												key={value}
												type="button"
												variant={
													field.state.value === value ? "default" : "outline"
												}
												className={cn(
													"h-12",
													field.state.value === value &&
														value === "PROBLEM" &&
														"bg-amber-600 hover:bg-amber-600/90",
												)}
												aria-pressed={field.state.value === value}
												onClick={() => field.handleChange(value)}
											>
												{label}
											</Button>
										))}
									</div>
								</Field>
							)}
						</form.Field>
						<form.Field name="receiver_name">
							{(field) => (
								<TextFormField
									field={field}
									label="Họ tên người nhận"
									required
									autoComplete="name"
									maxLength={255}
								/>
							)}
						</form.Field>
						<form.Field name="receiver_phone">
							{(field) => (
								<TextFormField
									field={field}
									label="Số điện thoại"
									inputMode="tel"
									autoComplete="tel"
									maxLength={50}
								/>
							)}
						</form.Field>
						<form.Subscribe selector={(s) => s.values.status}>
							{(status) => (
								<form.Field name="note">
									{(field) => (
										<TextareaFormField
											field={field}
											label={
												status === "PROBLEM"
													? "Vấn đề gặp phải (thiếu, hư hỏng, sai hàng...)"
													: "Ghi chú"
											}
											required={status === "PROBLEM"}
											rows={3}
											maxLength={1000}
										/>
									)}
								</form.Field>
							)}
						</form.Subscribe>
						<form.Subscribe selector={(s) => s.isSubmitting}>
							{(isSubmitting) => (
								<Button type="submit" className="h-11" disabled={isSubmitting}>
									{isSubmitting && <Spinner />}
									Gửi xác nhận
								</Button>
							)}
						</form.Subscribe>
						<p className="text-center text-xs text-muted-foreground">
							Mỗi phiếu chỉ xác nhận được một lần.
						</p>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}
