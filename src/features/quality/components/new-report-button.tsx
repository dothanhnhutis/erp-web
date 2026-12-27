import { useForm } from "@tanstack/react-form";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import { FormDialog } from "#/components/common/form-dialog";
import { FormField } from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { Can } from "#/features/auth/permissions";
import {
	LotCombobox,
	type LotOption,
} from "#/features/lots/components/lot-combobox";
import { useDialogState } from "#/hooks/use-dialog-state";
import { applyServerErrors } from "#/lib/form-errors";
import { useCreateReport } from "../hooks";

export function NewReportButton({
	onCreated,
}: {
	onCreated: (id: string) => void;
}) {
	const dialog = useDialogState<never>();
	return (
		<Can perm="LOT_QC">
			<Button onClick={dialog.openCreate}>
				<PlusIcon />
				Lập phiếu
			</Button>
			<NewReportDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				onCreated={onCreated}
			/>
		</Can>
	);
}

const schema = z.object({
	lot: z.custom<LotOption | null>().refine((v) => !!v, "Vui lòng chọn lô"),
});

function NewReportDialog({
	open,
	onOpenChange,
	onCreated,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated: (id: string) => void;
}) {
	const create = useCreateReport();
	const form = useForm({
		defaultValues: { lot: null as LotOption | null },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await create.mutateAsync(value.lot?.id ?? "");
				onOpenChange(false);
				onCreated(data.id);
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
			title="Lập phiếu kiểm nghiệm"
			description="Phiếu lấy sẵn các chỉ tiêu của tiêu chuẩn đang dùng. Hàng chưa có tiêu chuẩn thì lập tiêu chuẩn trước."
			submitLabel="Lập phiếu"
		>
			<form.Field name="lot">
				{(field) => (
					<FormField field={field} label="Lô hàng" required>
						<LotCombobox
							id={field.name}
							value={field.state.value}
							onChange={field.handleChange}
							allowedStatuses={["QUARANTINE", "RELEASED", "RETEST"]}
							invalid={field.state.meta.errors.length > 0}
						/>
					</FormField>
				)}
			</form.Field>
		</FormDialog>
	);
}
