import { useQuery } from "@tanstack/react-query";
import type React from "react";
import type { UserRef } from "#/api/types";
import type { RoleOption, RoleRef } from "#/api/user-api";
import { Badge } from "#/components/ui/badge";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { assignableRolesQueryOptions } from "#/features/users/queries";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, userName } from "#/lib/format";

/** Vai trò đang có; `granted_*` có khi là vai trò của user (không có ở danh sách được gán) */
type CurrentRole = RoleRef & {
	granted_at?: string;
	granted_by?: UserRef | null;
};

function grantedText(role: CurrentRole): string | undefined {
	if (!role.granted_at) return undefined;
	const by = role.granted_by ? userName(role.granted_by) : "hệ thống";
	return `Gán bởi ${by} · ${formatDateTime(role.granted_at)}`;
}

/**
 * Chọn nhiều vai trò trong phạm vi mình gán được (`GET /users/assignable-roles`, cần
 * USER_ROLE_ASSIGN). `assigned`: vai trò đang có — vai trò không còn trong phạm vi (ngưng sử
 * dụng / ngoài phạm vi) vẫn được hiển thị để không bị gỡ mất khi lưu.
 * `exclude`: loại vai trò không được chọn (vd form vai trò: chính nó, vai trò hệ thống).
 */
export function RoleCheckboxList({
	value,
	onChange,
	assigned = [],
	exclude,
	disabled,
}: {
	value: string[];
	onChange: (roleIds: string[]) => void;
	assigned?: CurrentRole[];
	exclude?: (role: RoleOption) => boolean;
	disabled?: boolean;
}) {
	const roles = useQuery(assignableRolesQueryOptions);

	if (roles.isPending) {
		return (
			<div className="space-y-2">
				<Skeleton className="h-10 w-full" />
				<Skeleton className="h-10 w-full" />
			</div>
		);
	}
	if (roles.isError) {
		return (
			<p className="text-sm text-destructive">
				Không tải được danh sách vai trò: {getErrorMessage(roles.error)}
			</p>
		);
	}

	const options = exclude ? roles.data.filter((r) => !exclude(r)) : roles.data;
	const outside = assigned.filter(
		(r) => !options.some((option) => option.id === r.id),
	);
	if (options.length === 0 && outside.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Bạn chưa được phép gán vai trò nào.
			</p>
		);
	}

	const toggle = (id: string, checked: boolean) =>
		onChange(checked ? [...value, id] : value.filter((v) => v !== id));
	const current = (id: string) => assigned.find((r) => r.id === id);

	return (
		<div className="max-h-72 divide-y overflow-y-auto rounded-2xl border">
			{outside.map((role) => (
				<RoleOptionRow
					key={role.id}
					checked={value.includes(role.id)}
					disabled={disabled}
					onCheckedChange={(next) => toggle(role.id, next)}
					name={role.name}
					description={grantedText(role)}
					badge={<Badge variant="secondary">Ngoài phạm vi gán</Badge>}
				/>
			))}
			{options.map((role) => {
				const held = current(role.id);
				const granted = held && grantedText(held);
				return (
					<RoleOptionRow
						key={role.id}
						checked={value.includes(role.id)}
						disabled={disabled}
						onCheckedChange={(next) => toggle(role.id, next)}
						name={role.name}
						description={
							[role.description, granted].filter(Boolean).join("\n") ||
							undefined
						}
						badge={role.code && <Badge variant="outline">Hệ thống</Badge>}
					/>
				);
			})}
		</div>
	);
}

/** Danh sách vai trò chỉ đọc (khi không có quyền gán), kèm ai gán / lúc nào nếu có */
export function AssignedRoleList({
	roles,
	empty = "Chưa có vai trò nào.",
}: {
	roles: CurrentRole[];
	empty?: string;
}) {
	if (roles.length === 0) {
		return <p className="text-sm text-muted-foreground">{empty}</p>;
	}
	return (
		<ul className="divide-y rounded-2xl border">
			{roles.map((role) => {
				const granted = grantedText(role);
				return (
					<li key={role.id} className="p-3">
						<span className="flex items-center gap-2 font-medium">
							{role.name}
							{role.code && <Badge variant="outline">Hệ thống</Badge>}
						</span>
						{granted && (
							<span className="block text-xs text-muted-foreground">
								{granted}
							</span>
						)}
					</li>
				);
			})}
		</ul>
	);
}

function RoleOptionRow({
	checked,
	disabled,
	onCheckedChange,
	name,
	description,
	badge,
}: {
	checked: boolean;
	disabled?: boolean;
	onCheckedChange: (checked: boolean) => void;
	name: string;
	description?: string;
	badge?: React.ReactNode;
}) {
	return (
		// biome-ignore lint/a11y/noLabelWithoutControl: Checkbox của Base UI nằm trong label
		<label className="flex cursor-pointer items-start gap-3 p-3 hover:bg-muted/50 has-disabled:cursor-not-allowed has-disabled:opacity-60">
			<Checkbox
				className="mt-0.5"
				checked={checked}
				disabled={disabled}
				onCheckedChange={onCheckedChange}
			/>
			<span className="min-w-0 flex-1">
				<span className="flex items-center gap-2 font-medium">
					{name}
					{badge}
				</span>
				{description && (
					<span className="block whitespace-pre-line text-xs text-muted-foreground">
						{description}
					</span>
				)}
			</span>
		</label>
	);
}
