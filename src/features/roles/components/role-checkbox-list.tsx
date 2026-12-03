import { useQuery } from "@tanstack/react-query";
import type React from "react";
import type { RoleRef } from "#/api/user-api";
import { Badge } from "#/components/ui/badge";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import { activeRolesQueryOptions } from "../queries";

/**
 * Chọn nhiều vai trò để gán cho người dùng (cần quyền ROLE_VIEW để tải danh sách).
 * `assigned`: vai trò user đang giữ — những vai trò đã ngưng sử dụng (không có trong danh sách
 * đang hoạt động) vẫn được hiển thị để không bị gỡ mất khi lưu.
 */
export function RoleCheckboxList({
	value,
	onChange,
	assigned = [],
	disabled,
}: {
	value: string[];
	onChange: (roleIds: string[]) => void;
	assigned?: RoleRef[];
	disabled?: boolean;
}) {
	const roles = useQuery(activeRolesQueryOptions);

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

	const inactiveAssigned = assigned.filter(
		(r) => !roles.data.some((active) => active.id === r.id),
	);
	if (roles.data.length === 0 && inactiveAssigned.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Chưa có vai trò nào đang hoạt động.
			</p>
		);
	}

	const toggle = (id: string, checked: boolean) =>
		onChange(checked ? [...value, id] : value.filter((v) => v !== id));

	return (
		<div className="max-h-72 divide-y overflow-y-auto rounded-2xl border">
			{inactiveAssigned.map((role) => (
				<RoleOption
					key={role.id}
					checked={value.includes(role.id)}
					disabled={disabled}
					onCheckedChange={(next) => toggle(role.id, next)}
					name={role.name}
					badge={<Badge variant="secondary">Ngưng sử dụng</Badge>}
				/>
			))}
			{roles.data.map((role) => (
				<RoleOption
					key={role.id}
					checked={value.includes(role.id)}
					disabled={disabled}
					onCheckedChange={(next) => toggle(role.id, next)}
					name={role.name}
					description={role.description}
					badge={role.is_system && <Badge variant="outline">Hệ thống</Badge>}
					meta={`${role.permission_count} quyền`}
				/>
			))}
		</div>
	);
}

function RoleOption({
	checked,
	disabled,
	onCheckedChange,
	name,
	description,
	badge,
	meta,
}: {
	checked: boolean;
	disabled?: boolean;
	onCheckedChange: (checked: boolean) => void;
	name: string;
	description?: string;
	badge?: React.ReactNode;
	meta?: string;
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
					<span className="block text-xs text-muted-foreground">
						{description}
					</span>
				)}
			</span>
			{meta && (
				<span className="shrink-0 text-xs text-muted-foreground">{meta}</span>
			)}
		</label>
	);
}
