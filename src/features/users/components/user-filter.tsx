import { useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { UserRef } from "#/api/types";
import { EntityCombobox } from "#/components/common/entity-combobox";
import { userName } from "#/lib/format";
import { userDetailQueryOptions, userKeys } from "../queries";

export function UserFilter({
	value,
	onChange,
	placeholder = "Tất cả người dùng",
	className = "w-60",
}: {
	value: string | undefined;
	onChange: (id: string | undefined) => void;
	placeholder?: string;
	className?: string;
}) {
	const { data } = useQuery({
		...userDetailQueryOptions(value ?? ""),
		enabled: !!value,
	});
	return (
		<EntityCombobox<UserRef>
			value={value && data?.id === value ? data : null}
			onChange={(user) => onChange(user?.id)}
			placeholder={placeholder}
			clearable
			className={className}
			queryKey={[...userKeys.all, "picker"]}
			queryFn={async (q) =>
				(await globalServices.user.list({ q: q || undefined, page_size: 20 }))
					.data.items
			}
			getId={(u) => u.id}
			getLabel={userName}
			renderItem={(u) => (
				<span className="min-w-0">
					<span className="block truncate">{userName(u)}</span>
					{u.username && (
						<span className="block truncate text-xs text-muted-foreground">
							{u.email}
						</span>
					)}
				</span>
			)}
		/>
	);
}
