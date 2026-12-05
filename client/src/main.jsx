import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";
import { UserProvider } from "./context/UserProvider.jsx";
import { PreferencesProvider } from "./context/PreferencesProvider.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary>
      <UserProvider>
        <PreferencesProvider>
          <App />
        </PreferencesProvider>
      </UserProvider>
    </ErrorBoundary>
  </StrictMode>,
);
