import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
// Flutter's retired service worker must not keep serving the old app shell.
if ("serviceWorker" in navigator)
  void navigator.serviceWorker
    .getRegistrations()
    .then((registrations) =>
      Promise.all(
        registrations
          .filter((r) => r.active?.scriptURL.includes("flutter_service_worker"))
          .map((r) => r.unregister()),
      ),
    )
    .catch(() => {});
createRoot(document.getElementById("root")!).render(<App />);
