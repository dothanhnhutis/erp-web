import "./styles.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import ReactDOM from "react-dom/client";
import { setSessionExpiredHandler } from "./api/global";
import { authQueryKey } from "./features/auth/queries";
import { ThemeProvider } from "./components/context/theme-context";
import { Toaster } from "./components/ui/toast";
import { getRouter, queryClient } from "./router";

const router = getRouter();

setSessionExpiredHandler(() => {
  if (!queryClient.getQueryData(authQueryKey)) return;
  queryClient.setQueryData(authQueryKey, null);
  void router.invalidate();
});

const rootElement = document.getElementById("app")!;

if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RouterProvider router={router} />
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>,
  );
}
