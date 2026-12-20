import { ApiError } from "./api/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { ActionsProvider } from "./components/Actions";
import { Layout } from "./components/layout/Layout";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { NotFound } from "./pages/NotFound";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";
import { useTheme } from "./lib/theme";

const queryClient = new QueryClient({
  defaultOptions: {
    // The server is on this computer, so requests work with no internet connection (R5).
    // By default they would wait, unsaved, until the browser is back online.
    mutations: { networkMode: "always" },
    queries: {
      networkMode: "always",
      staleTime: 5_000,
      refetchOnWindowFocus: true,
      // A record that doesn't exist won't appear on a second try.
      retry: (failures, error) =>
        !(error instanceof ApiError && error.status < 500) && failures < 1,
    },
  },
});

export default function App() {
  const theme = useTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="pipeline" element={<Pipeline />} />
              <Route path="deals" element={<Deals />} />
              <Route path="deals/:id" element={<DealPage />} />
              <Route path="contacts" element={<Contacts />} />
              <Route path="contacts/:id" element={<ContactPage />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:id" element={<OrganizationPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ActionsProvider>
      </BrowserRouter>
      <Toaster
        theme={theme}
        position="bottom-right"
        toastOptions={{
          style: {
            fontFamily: "var(--font-sans)",
            borderRadius: 12,
            border: 0,
            boxShadow: "var(--shadow-raised)",
            color: "var(--ink)",
            background: "var(--raised)",
          },
        }}
      />
    </QueryClientProvider>
  );
}
