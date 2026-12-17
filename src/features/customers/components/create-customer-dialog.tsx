import { useNavigate } from "@tanstack/react-router";
import { FormDialog } from "#/components/common/form-dialog";
import { CustomerFormFields, useCustomerForm } from "./customer-form";

export function CreateCustomerDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const navigate = useNavigate();
	const form = useCustomerForm({
		onSaved: async (customer) => {
			onOpenChange(false);
			form.reset();
			await navigate({
				to: "/customers/$customerId",
				params: { customerId: customer.id },
			});
		},
	});
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Thêm khách hàng"
			submitLabel="Tạo khách hàng"
			className="sm:max-w-2xl"
		>
			<CustomerFormFields form={form} />
		</FormDialog>
	);
}
