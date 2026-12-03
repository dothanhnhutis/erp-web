import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { LockIcon } from "lucide-react";
import * as z from "zod";
import type { RoleDetail, RoleStatus, UpdateRoleInput } from "#/api/role-api";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { roleStatusOptions } from "../constants";
import { useCreateRole, useUpdateRole } from "../hooks";
import { PermissionMatrix } from "./permission-matrix";

const roleSchema = z.object({
	name: z
		.string()
		.trim()
		.min(1, "Vui lòng nhập tên vai trò")
		.max(255, "Tên vai trò tối đa 255 ký tự"),
	description: z.string().max(1000, "Mô tả tối đa 1000 ký tự"),
	status: z.enum(["ACTIVE", "DEACTIVATED"]),
	permission_codes: z.array(z.string()),
});

function sameSet(a: string[], b: string[]) {
	return a.length === b.length && a.every((code) => b.includes(code));
}

/** Form tạo (`role` vắng mặt) hoặc sửa vai trò */
export function RoleForm({ role }: { role?: RoleDetail }) {
	const navigate = useNavigate();
	const isEdit = !!role;
	const canSave = usePermission(isEdit ? "ROLE_UPDATE" : "ROLE_CREATE");
	// Vai trò hệ thống: chỉ sửa được tên và mô tả
	const isSystem = role?.is_system ?? false;
	const readOnly = !canSave;

	const create = useCreateRole();
	const update = useUpdateRole(role?.id ?? "");

	const form = useForm({
		defaultValues: {
			name: role?.name ?? "",
			description: role?.description ?? "",
			status: (role?.status ?? "ACTIVE") as RoleStatus,
			permission_codes: role?.permission_codes ?? [],
		},
		validators: { onSubmit: roleSchema },
		onSubmit: async ({ value }) => {
			const name = value.name.trim();
			const description = value.description.trim();
			try {
				if (!role) {
					const { data } = await create.mutateAsync({
						name,
						description: description || undefined,
						permission_codes: value.permission_codes,
					});
					toast.add({ type: "success", title: "Đã tạo vai trò" });
					await navigate({
						to: "/roles/$roleId",
						params: { roleId: data.id },
						replace: true,
					});
					return;
				}

				// Chỉ gửi trường đã đổi
				const input: UpdateRoleInput = {};
				if (name !== role.name) input.name = name;
				if (description !== role.description) input.description = description;
				if (!isSystem && value.status !== role.status)
					input.status = value.status;
				if (
					!isSystem &&
					!sameSet(value.permission_codes, role.permission_codes)
				)
					input.permission_codes = value.permission_codes;
				if (Object.keys(input).length === 0) return;

				await update.mutateAsync(input);
				toast.add({ type: "success", title: "Đã cập nhật vai trò" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			<Card>
				<CardHeader>
					<CardTitle>Thông tin chung</CardTitle>
				</CardHeader>
				<CardContent>
					<FieldGroup>
						<form.Field name="name">
							{(field) => (
								<TextFormField
									field={field}
									label="Tên vai trò"
									required
									maxLength={255}
									disabled={readOnly}
								/>
							)}
						</form.Field>
						<form.Field name="description">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Mô tả"
									maxLength={1000}
									placeholder="Vai trò này dành cho ai, được làm gì..."
									disabled={readOnly}
								/>
							)}
						</form.Field>
						{isEdit && (
							<form.Field name="status">
								{(field) => (
									<Field>
										<FieldLabel>Trạng thái</FieldLabel>
										<Select<RoleStatus>
											value={field.state.value}
											onValueChange={(next) => next && field.handleChange(next)}
											items={roleStatusOptions}
											disabled={readOnly || isSystem}
										>
											<SelectTrigger className="w-56">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{roleStatusOptions.map((option) => (
													<SelectItem key={option.value} value={option.value}>
														{option.label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FieldDescription>
											Vai trò ngưng sử dụng không thể gán cho người dùng mới.
										</FieldDescription>
									</Field>
								)}
							</form.Field>
						)}
					</FieldGroup>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Quyền</CardTitle>
					<CardDescription>
						{isSystem ? (
							<span className="flex items-center gap-2">
								<LockIcon className="size-4" />
								Vai trò hệ thống luôn có toàn bộ quyền, không chỉnh sửa được.
							</span>
						) : (
							"Người dùng được gán vai trò này sẽ có các quyền dưới đây."
						)}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form.Field name="permission_codes">
						{(field) => (
							<>
								<PermissionMatrix
									value={field.state.value}
									onChange={field.handleChange}
									disabled={readOnly || isSystem}
								/>
								<FieldError errors={toFieldErrors(field.state.meta.errors)} />
							</>
						)}
					</form.Field>
				</CardContent>
			</Card>

			{!readOnly && (
				<form.Subscribe
					selector={(state) => [state.isDirty, state.isSubmitting] as const}
				>
					{([isDirty, isSubmitting]) => (
						<div className="sticky bottom-0 flex justify-end gap-2 border-t bg-background/80 py-3 backdrop-blur">
							{isEdit && (
								<Button
									type="button"
									variant="ghost"
									disabled={!isDirty || isSubmitting}
									onClick={() => form.reset()}
								>
									Hoàn tác
								</Button>
							)}
							<Button
								type="submit"
								disabled={(isEdit && !isDirty) || isSubmitting}
							>
								{isSubmitting && <Spinner />}
								{isEdit ? "Lưu thay đổi" : "Tạo vai trò"}
							</Button>
						</div>
					)}
				</form.Subscribe>
			)}
		</form>
	);
}
