import { useQuery } from "@tanstack/react-query";
import React from "react";
import type { PermissionInfo } from "#/api/role-api";
import { SearchInput } from "#/components/common/search-input";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { hasPermission, type Permission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { getErrorMessage } from "#/lib/form-errors";
import { groupPermissions } from "../constants";
import { permissionsQueryOptions } from "../queries";

/**
 * Chọn tập quyền của vai trò, nhóm theo module.
 * Quyền mà chính người đang thao tác không có thì không chọn được (BE trả 403 nếu cố cấp).
 */
export function PermissionMatrix({
	value,
	onChange,
	disabled,
}: {
	value: string[];
	onChange: (codes: string[]) => void;
	disabled?: boolean;
}) {
	const permissions = useQuery(permissionsQueryOptions);
	const { data: me } = useQuery(authQueryOptions);
	const [filter, setFilter] = React.useState<string | undefined>();

	const groups = React.useMemo(() => {
		const keyword = filter?.toLowerCase();
		const list = (permissions.data ?? []).filter(
			(p) =>
				!keyword ||
				p.code.toLowerCase().includes(keyword) ||
				p.description.toLowerCase().includes(keyword),
		);
		return groupPermissions(list);
	}, [permissions.data, filter]);

	if (permissions.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-24 w-full" />
				<Skeleton className="h-24 w-full" />
			</div>
		);
	}
	if (permissions.isError) {
		return (
			<p className="text-sm text-destructive">
				Không tải được danh sách quyền: {getErrorMessage(permissions.error)}
			</p>
		);
	}

	const selected = new Set(value);
	const grantable = (code: string) =>
		!disabled && hasPermission(me, code as Permission);

	const setMany = (codes: string[], checked: boolean) => {
		const next = new Set(selected);
		for (const code of codes) {
			if (checked) next.add(code);
			else next.delete(code);
		}
		onChange([...next]);
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={filter}
					onChange={setFilter}
					placeholder="Tìm quyền..."
					delay={150}
				/>
				<span className="text-sm text-muted-foreground">
					Đã chọn {value.length} / {permissions.data.length} quyền
				</span>
			</div>

			{groups.length === 0 && (
				<p className="text-sm text-muted-foreground">
					Không có quyền nào khớp.
				</p>
			)}

			{groups.map((group) => (
				<PermissionGroup
					key={group.label}
					label={group.label}
					items={group.items}
					selected={selected}
					grantable={grantable}
					onToggle={setMany}
				/>
			))}
		</div>
	);
}

function PermissionGroup({
	label,
	items,
	selected,
	grantable,
	onToggle,
}: {
	label: string;
	items: PermissionInfo[];
	selected: Set<string>;
	grantable: (code: string) => boolean;
	onToggle: (codes: string[], checked: boolean) => void;
}) {
	const editable = items.filter((p) => grantable(p.code)).map((p) => p.code);
	const checkedCount = items.filter((p) => selected.has(p.code)).length;
	const allEditableChecked =
		editable.length > 0 && editable.every((code) => selected.has(code));

	return (
		<section className="rounded-2xl border">
			{/* biome-ignore lint/a11y/noLabelWithoutControl: Checkbox của Base UI nằm trong label */}
			<label className="flex cursor-pointer items-center gap-3 border-b bg-muted/40 px-4 py-2.5 has-disabled:cursor-default">
				<Checkbox
					checked={allEditableChecked}
					indeterminate={checkedCount > 0 && !allEditableChecked}
					disabled={editable.length === 0}
					onCheckedChange={(checked) => onToggle(editable, checked)}
				/>
				<span className="flex-1 font-medium">{label}</span>
				<span className="text-xs text-muted-foreground">
					{checkedCount}/{items.length}
				</span>
			</label>
			<div className="grid gap-x-6 sm:grid-cols-2">
				{items.map((permission) => {
					const canEdit = grantable(permission.code);
					return (
						// biome-ignore lint/a11y/noLabelWithoutControl: Checkbox của Base UI nằm trong label
						<label
							key={permission.code}
							className="flex cursor-pointer items-start gap-3 px-4 py-2.5 has-disabled:cursor-not-allowed"
							title={
								canEdit
									? undefined
									: "Bạn không có quyền này nên không thể cấp hoặc gỡ"
							}
						>
							<Checkbox
								className="mt-0.5"
								checked={selected.has(permission.code)}
								disabled={!canEdit}
								onCheckedChange={(checked) =>
									onToggle([permission.code], checked)
								}
							/>
							<span className="min-w-0 text-sm">
								<span className="block">{permission.description}</span>
								<span className="block font-mono text-xs text-muted-foreground">
									{permission.code}
								</span>
							</span>
						</label>
					);
				})}
			</div>
		</section>
	);
}
