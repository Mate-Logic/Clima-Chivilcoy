import { defineConfig, envField } from "astro/config";
import vercel from "@astrojs/vercel";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://climachivilcoy.mate-logic.tech",
  adapter: vercel(),
  integrations: [sitemap({ customPages: ["https://climachivilcoy.mate-logic.tech/"] })],
  env: {
    schema: {
      WEBCAM_URL: envField.string({
        context: "server",
        access: "secret",
        optional: true,
        url: true,
      }),
    },
  },
});
