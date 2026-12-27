import type { AnyFieldApi } from "@tanstack/react-form";
import { FileUpIcon } from "lucide-react";
import { Field, FieldError, FieldLabel } from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import { toFieldErrors } from "#/lib/form-errors";
import { formatFileSize } from "#/lib/format";

const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const ACCEPT_EXT = /\.(pdf|jpe?g|png|webp)$/i;

export function EvidenceFileField({
	field,
	label,
	hint,
}: {
	field: AnyFieldApi;
	label: string;
	hint: string;
}) {
	const file = field.state.value as File | null;
	return (
		<Field data-invalid={field.state.meta.errors.length > 0}>
			<FieldLabel htmlFor={field.name}>
				{label}
				<span className="text-destructive">*</span>
			</FieldLabel>
			<label
				htmlFor={field.name}
				className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed p-4 text-sm transition-colors hover:bg-muted/50"
			>
				<FileUpIcon className="size-5 shrink-0 text-muted-foreground" />
				{file ? (
					<span className="min-w-0">
						<span className="block truncate font-medium">{file.name}</span>
						<span className="text-xs text-muted-foreground">
							{formatFileSize(file.size)}
						</span>
					</span>
				) : (
					<span className="text-muted-foreground">
						{hint} — PDF hoặc ảnh, tối đa 20 MB
					</span>
				)}
			</label>
			<input
				id={field.name}
				type="file"
				accept={[...ACCEPT, ".pdf", ".jpg", ".jpeg", ".png", ".webp"].join(",")}
				className="sr-only"
				onChange={(e) => {
					const picked = e.target.files?.[0] ?? null;
					e.target.value = "";
					if (!picked) return;
					if (!ACCEPT.includes(picked.type) && !ACCEPT_EXT.test(picked.name)) {
						toast.add({ type: "error", title: "Chỉ nhận PDF hoặc ảnh" });
						return;
					}
					if (picked.size > MAX_BYTES) {
						toast.add({ type: "error", title: "File tối đa 20 MB" });
						return;
					}
					field.handleChange(picked);
				}}
			/>
			<FieldError errors={toFieldErrors(field.state.meta.errors)} />
		</Field>
	);
}
