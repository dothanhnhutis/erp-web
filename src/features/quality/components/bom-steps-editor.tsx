import { useForm, useStore } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ListPlusIcon } from "lucide-react";
import { useState } from "react";
import type { BomDetail } from "#/api/bom-api";
import type { StepPlan } from "#/api/quality-api";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { bomDetailQueryOptions } from "#/features/boms/queries";
import { applyServerErrors } from "#/lib/form-errors";
import { useReplaceBomSteps } from "../hooks";
import { bomStepsQueryOptions } from "../queries";
import {
	emptyStep,
	MAX_STEPS,
	type StepValues,
	stepsFormSchema,
	suggestedSteps,
	toStepInput,
	toStepValues,
} from "../step-form";
import { CriteriaFields } from "./criteria-fields";
import { useDirtyGuard } from "./use-doc-form";

export function BomStepsEditor({
	bom,
	steps,
}: {
	bom: BomDetail;
	steps: StepPlan[];
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const replace = useReplaceBomSteps(bom.id);
	const [base, setBase] = useState(() => ({
		revision: bom.revision,
		values: { criteria: steps.map(toStepValues) },
	}));
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: stepsFormSchema },
		onSubmit: async ({ value, formApi }) => {
			try {
				await replace.mutateAsync({
					revision: base.revision,
					steps: value.criteria.map(toStepInput),
				});
				formApi.reset(value);
				toast.add({ type: "success", title: "Đã lưu các bước hồ sơ lô" });
				await navigate({ to: "/boms/$bomId", params: { bomId: bom.id } });
			} catch (error) {
				void queryClient.invalidateQueries({
					queryKey: bomDetailQueryOptions(bom.id).queryKey,
				});
				applyServerErrors(form, error);
			}
		},
	});
	const isDirty = useDirtyGuard(form);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const isEmpty = useStore(form.store, (s) => s.values.criteria.length === 0);
	const outdated = !isSubmitting && bom.revision > base.revision;

	const loadLatest = async () => {
		const latest = await queryClient.fetchQuery({
			...bomStepsQueryOptions(bom.id),
			staleTime: 0,
		});
		const values = { criteria: latest.map(toStepValues) };
		setBase({ revision: bom.revision, values });
		form.reset(values);
	};

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			{outdated && (
				<OutdatedNotice
					updatedAt={bom.updated_at}
					onLoadLatest={() => void loadLatest()}
				/>
			)}
			<Card>
				<CardHeader>
					<CardTitle>Các bước</CardTitle>
					<CardDescription>
						Mỗi lệnh sản xuất dùng công thức này sẽ có sẵn các bước dưới đây để
						ghi. Kiểu "Đo được": nhập số, hệ thống tự kết luận theo giới hạn.
						Kiểu "Quan sát": người làm tự kết luận.
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					{isEmpty && (
						<Button
							type="button"
							variant="outline"
							onClick={() =>
								form.setFieldValue(
									"criteria",
									suggestedSteps(bom.phases.map((p) => p.code)),
								)
							}
						>
							<ListPlusIcon />
							Lấy các bước gợi ý
						</Button>
					)}
					<CriteriaFields<StepValues>
						form={form}
						noun="bước"
						max={MAX_STEPS}
						empty="Chưa có bước nào. Để trống thì hồ sơ lô dùng các bước chung: kiểm tra trước khi sản xuất và từng pha."
						withSection
						newRow={(last) => emptyStep(last?.section)}
					/>
				</CardContent>
			</Card>
			<div className="flex justify-end">
				<Button type="submit" disabled={isSubmitting || !isDirty}>
					{isSubmitting && <Spinner />}
					Lưu các bước
				</Button>
			</div>
		</form>
	);
}
