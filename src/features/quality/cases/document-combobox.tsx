import type { DocumentRef } from "#/api/case-api";
import globalServices from "#/api/global";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { documentName } from "./fields";
import { documentKind } from "./system-kinds";

type Option = DocumentRef & { status?: string; superseded_at?: string | null };

const stateText = (d: Option) =>
	d.superseded_at
		? "đã thay thế"
		: d.status === "APPROVED"
			? "đang dùng"
			: "chưa ban hành";

export function DocumentCombobox(
	props: Pick<
		EntityComboboxProps<Option>,
		"value" | "onChange" | "id" | "invalid" | "clearable"
	>,
) {
	return (
		<EntityCombobox<Option>
			{...props}
			placeholder="Tìm mã, tên tài liệu..."
			queryKey={[...documentKind.keys.all, "picker"]}
			queryFn={async (q) => {
				const { data } = await globalServices.controlledDocument.list({
					q: q || undefined,
					page_size: 50,
				});
				return (data.items as unknown as Option[]).filter(
					(d) => d.status !== "CANCELLED",
				);
			}}
			getId={(d) => d.id}
			getLabel={(d) => `${documentName(d)} — ${d.title}`}
			renderItem={(d) => (
				<span className="flex min-w-0 flex-1 flex-col">
					<span className="line-clamp-2 break-words">{d.title}</span>
					<span className="text-xs text-muted-foreground">
						<span className="font-mono">{documentName(d)}</span> ·{" "}
						{stateText(d)}
					</span>
				</span>
			)}
		/>
	);
}
