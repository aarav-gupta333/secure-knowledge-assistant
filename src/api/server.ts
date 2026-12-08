/** Entry point for the HTTP API. */
import { createApp } from "./app.js";
import { settings } from "../core/config.js";

const app = createApp();
app.listen(settings.port, () => {
  console.log(`Secure Knowledge Assistant listening on http://localhost:${settings.port}`);
});
