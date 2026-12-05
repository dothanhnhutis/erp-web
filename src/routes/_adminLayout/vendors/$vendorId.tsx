import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { Vendor } from "#/api/vendor-api";
import { CardForm } from "#/components/common/card-form";
import { DeleteAction } from "#/components/common/delete-action";
import { PageHeader } from "#/components/common/page-header";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import {
	useVendorForm,
	VendorFormFields,
} from "#/features/vendors/components/vendor-form";
import { VendorItemsCard } from "#/features/vendors/components/vendor-items-card";
import { useDeleteVendor } from "#/features/vendors/hooks";
import { vendorQueryOptions } from "#/features/vendors/queries";
import { formatDateTime } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/vendors/$vendorId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(vendorQueryOptions(params.vendorId)),
	component: VendorDetailPage,
});

function VendorDetailPage() {
	const { vendorId } = Route.useParams();
	const navigate = useNavigate();
	const { data: vendor } = useSuspenseQuery(vendorQueryOptions(vendorId));
	const canDelete = usePermission("VENDOR_DELETE");
	const remove = useDeleteVendor();

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={vendor.code}
				back={{ to: "/vendors", label: "Nhà cung cấp" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{vendor.name}
						<ActiveBadge active={vendor.is_active} />
					</span>
				}
				description={
					<span className="font-mono">
						{vendor.code}
						{vendor.tax_code && ` · MST ${vendor.tax_code}`}
					</span>
				}
				actions={
					canDelete && (
						<DeleteAction
							variant="outline"
							label="Xoá NCC"
							title={`Xoá nhà cung cấp ${vendor.code}?`}
							description="Xoá kèm danh sách hàng cung cấp. NCC đã có phiếu mua hàng không xoá được; hãy tắt thay vì xoá."
							successMessage="Đã xoá nhà cung cấp"
							onDelete={() => remove.mutateAsync(vendor.id)}
							onDeleted={() => navigate({ to: "/vendors", replace: true })}
						/>
					)
				}
			/>

			{/* key: nạp lại form sau khi lưu */}
			<VendorInfoCard key={vendor.updated_at} vendor={vendor} />
			<VendorItemsCard vendorId={vendor.id} />
			<p className="text-xs text-muted-foreground">
				Tạo lúc {formatDateTime(vendor.created_at)} · Cập nhật lúc{" "}
				{formatDateTime(vendor.updated_at)}
			</p>
		</div>
	);
}

function VendorInfoCard({ vendor }: { vendor: Vendor }) {
	const canEdit = usePermission("VENDOR_UPDATE");
	const form = useVendorForm({ vendor });

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<VendorFormFields form={form} disabled={!canEdit} showStatus />
					</FieldGroup>
				</CardContent>
				{canEdit && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									<Button
										variant="outline"
										disabled={!isDirty || isSubmitting}
										onClick={() => form.reset()}
									>
										Hoàn tác
									</Button>
									<Button type="submit" disabled={!isDirty || isSubmitting}>
										{isSubmitting && <Spinner />}
										Lưu thay đổi
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</CardForm>
		</Card>
	);
}
