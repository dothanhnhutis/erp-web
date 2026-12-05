/**
 * Class cho `TabsList` có nhiều tab: màn hình hẹp thì cuộn ngang trong thanh tab (ẩn thanh
 * cuộn, vẫn vuốt được) thay vì tràn trang. Cao hơn mặc định 1 chút + chặn cuộn dọc: nội dung
 * tab cao hơn khung 1px làm hiện thanh cuộn dọc khi bật `overflow-x-auto`.
 */
export const SCROLL_TABS_LIST =
	"h-9 max-w-full justify-start overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
