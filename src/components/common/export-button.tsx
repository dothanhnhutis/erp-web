import { useMutation } from "@tanstack/react-query";
import { DownloadIcon, type LucideIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { type FileResponse, saveFile } from "#/lib/file-export";
import { getErrorMessage } from "#/lib/form-errors";

export function ExportButton({
	fetchFile,
	label = "Xuất Excel",
	icon: Icon = DownloadIcon,
	variant = "outline",
	fallbackName = "bao-cao.xlsx",
	errorMessage = "Không tạo được file Excel",
	disabled,
	title,
}: {
	fetchFile: () => Promise<FileResponse>;
	label?: string;
	icon?: LucideIcon;
	variant?: "default" | "outline";
	fallbackName?: string;
	errorMessage?: string;
	disabled?: boolean;
	title?: string;
}) {
	const download = useMutation({
		mutationFn: fetchFile,
		onSuccess: (file) => saveFile(file, fallbackName),
		onError: (error) =>
			toast.add({
				type: "error",
				title: getErrorMessage(error, errorMessage),
			}),
	});
	return (
		<Button
			variant={variant}
			disabled={disabled || download.isPending}
			title={title}
			onClick={() => download.mutate()}
		>
			{download.isPending ? <Spinner /> : <Icon />}
			{download.isPending ? "Đang tạo file..." : label}
		</Button>
	);
}
