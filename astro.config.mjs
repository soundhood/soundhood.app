import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://soundhood.app",
  output: "static",
  trailingSlash: "ignore",
  // One folder per page, so /download works as it is written.
  build: {
    format: "directory",
    // The security headers allow no inline styles.
    inlineStylesheets: "never",
  },
  // No script but the one inline in the layout.
  prefetch: false,
  devToolbar: { enabled: false },
  integrations: [sitemap({ filter: (page) => !/\/404\/?$/.test(page) })],
});
