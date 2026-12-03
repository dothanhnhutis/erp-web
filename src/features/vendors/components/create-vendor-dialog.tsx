import { useNavigate } from "@tanstack/react-router";
import { FormDialog } from "#/components/common/form-dialog";
import { useVendorForm, VendorFormFields } from "./vendor-form";

/** Tạo NCC xong → mở trang chi tiết để khai báo hàng cung cấp */
export function CreateVendorDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const navigate = useNavigate();
	const form = useVendorForm({
		onSaved: async (vendor) => {
			onOpenChange(false);
			form.reset();
			await navigate({
				to: "/vendors/$vendorId",
				params: { vendorId: vendor.id },
			});
		},
	});
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Thêm nhà cung cấp"
			submitLabel="Tạo nhà cung cấp"
			className="sm:max-w-2xl"
		>
			<VendorFormFields form={form} />
		</FormDialog>
	);
}
