import type { DownloadUrl } from "#/api/stock-types";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "./form-errors";

/**
 * Mở link ký sẵn (sống 5 phút) do BE cấp. Mở tab trống TRƯỚC khi gọi API
 * (còn trong sự kiện click) để trình duyệt không chặn popup.
 */
export async function openSignedUrl(
	fetchUrl: () => Promise<{ data: DownloadUrl }>,
) {
	const tab = window.open("", "_blank");
	try {
		const { data } = await fetchUrl();
		if (tab) tab.location.href = data.url;
		else window.location.href = data.url;
	} catch (error) {
		tab?.close();
		toast.add({ type: "error", title: getErrorMessage(error) });
	}
}
