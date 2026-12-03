import type { UserStatus } from "#/api/user-api";
import type { FilterOption } from "#/components/common/filter-select";
import type { StatusMap } from "#/components/common/status-badge";

export const userStatusMap: StatusMap<UserStatus> = {
	ACTIVE: { label: "Hoạt động", tone: "success" },
	PENDING_PASSWORD: { label: "Chờ kích hoạt", tone: "warning" },
	DEACTIVATED: { label: "Đã vô hiệu hoá", tone: "neutral" },
};

export const userStatusOptions: FilterOption<UserStatus>[] = (
	Object.keys(userStatusMap) as UserStatus[]
).map((value) => ({ value, label: userStatusMap[value].label }));
