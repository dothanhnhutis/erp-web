import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { marketLotCodeError } from "#/features/stock-docs/constants";
import { applyServerErrors } from "#/lib/form-errors";

const schema = z.object({
	market_lot_code: z.string().superRefine((v, ctx) => {
		const message = marketLotCodeError(v);
		if (message) ctx.addIssue({ code: "custom", message });
	}),
});

/** Đặt / đổi / bỏ số lô thị trường (của lệnh sản xuất hoặc của một lô tự sản xuất) */
export function MarketLotCodeDialog({
	open,
	onOpenChange,
	title,
	description,
	current,
	onSave,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description?: string;
	current: string | null;
	/** `null` = bỏ số lô thị trường */
	onSave: (code: string | null) => Promise<unknown>;
}) {
	const form = useForm({
		defaultValues: { market_lot_code: current ?? "" },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const code = value.market_lot_code.trim().toUpperCase() || null;
			if (code === current) {
				onOpenChange(false);
				return;
			}
			try {
				await onSave(code);
				toast.add({
					type: "success",
					title: code
						? `Đã đặt số lô thị trường ${code}`
						: "Đã bỏ số lô thị trường",
				});
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={title}
			description={description}
		>
			<form.Field name="market_lot_code">
				{(field) => (
					<TextFormField
						field={field}
						label="Số lô thị trường"
						maxLength={50}
						normalize={(v) => v.toUpperCase()}
						description="Bỏ trống = không có số lô thị trường."
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
