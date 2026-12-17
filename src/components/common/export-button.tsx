import { useMutation } from "@tanstack/react-query";
import { DownloadIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { type ExcelResponse, saveExcel } from "#/lib/excel-export";
import { getErrorMessage } from "#/lib/form-errors";

export function ExportButton({
	fetchFile,
	disabled,
	title,
}: {
	fetchFile: () => Promise<ExcelResponse>;
	disabled?: boolean;
	title?: string;
}) {
	const download = useMutation({
		mutationFn: fetchFile,
		onSuccess: saveExcel,
		onError: (error) =>
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Không tạo được file Excel"),
			}),
	});
	return (
		<Button
			variant="outline"
			disabled={disabled || download.isPending}
			title={title}
			onClick={() => download.mutate()}
		>
			{download.isPending ? <Spinner /> : <DownloadIcon />}
			{download.isPending ? "Đang tạo file..." : "Xuất Excel"}
		</Button>
	);
}
