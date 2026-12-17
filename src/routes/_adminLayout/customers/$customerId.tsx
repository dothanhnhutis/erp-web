import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ReceiptTextIcon } from "lucide-react";
import type { Customer } from "#/api/customer-api";
import { CardForm } from "#/components/common/card-form";
import { DeleteAction } from "#/components/common/delete-action";
import { PageHeader } from "#/components/common/page-header";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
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
import { AddressesCard } from "#/features/customers/components/addresses-card";
import {
	CustomerFormFields,
	useCustomerForm,
} from "#/features/customers/components/customer-form";
import { useDeleteCustomer } from "#/features/customers/hooks";
import { customerQueryOptions } from "#/features/customers/queries";
import { formatDateTime } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/customers/$customerId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			customerQueryOptions(params.customerId),
		),
	component: CustomerDetailPage,
});

function CustomerDetailPage() {
	const { customerId } = Route.useParams();
	const navigate = useNavigate();
	const { data: customer } = useSuspenseQuery(customerQueryOptions(customerId));
	const canDelete = usePermission("CUSTOMER_DELETE");
	const canViewOrders = usePermission("SALES_ORDER_VIEW");
	const remove = useDeleteCustomer();

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={customer.code}
				back={{ to: "/customers", label: "Khách hàng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{customer.name}
						<ActiveBadge active={customer.is_active} />
					</span>
				}
				description={
					<span className="font-mono">
						{customer.code}
						{customer.tax_code && ` · MST ${customer.tax_code}`}
					</span>
				}
				actions={
					<>
						{canViewOrders && (
							<Link
								to="/sales-orders"
								search={{ customer_id: customer.id }}
								className={buttonVariants({ variant: "outline" })}
							>
								<ReceiptTextIcon />
								Đơn bán
							</Link>
						)}
						{canDelete && (
							<DeleteAction
								variant="outline"
								label="Xoá khách hàng"
								title={`Xoá khách hàng ${customer.code}?`}
								description="Xoá kèm các địa chỉ giao. Khách đã có chứng từ không xoá được; hãy tắt thay vì xoá."
								successMessage="Đã xoá khách hàng"
								onDelete={() => remove.mutateAsync(customer.id)}
								onDeleted={() => navigate({ to: "/customers", replace: true })}
							/>
						)}
					</>
				}
			/>

			<CustomerInfoCard key={customer.updated_at} customer={customer} />
			<AddressesCard customerId={customer.id} />
			<p className="text-xs text-muted-foreground">
				Tạo lúc {formatDateTime(customer.created_at)} · Cập nhật lúc{" "}
				{formatDateTime(customer.updated_at)}
			</p>
		</div>
	);
}

function CustomerInfoCard({ customer }: { customer: Customer }) {
	const canEdit = usePermission("CUSTOMER_UPDATE");
	const form = useCustomerForm({ customer });

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<CustomerFormFields form={form} disabled={!canEdit} showStatus />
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
