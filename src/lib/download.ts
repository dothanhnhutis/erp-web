import type { DownloadUrl } from "#/api/stock-types";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "./form-errors";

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
