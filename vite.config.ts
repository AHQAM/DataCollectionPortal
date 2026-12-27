import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command, mode }) => {
  if (command === "build") {
    const env = loadEnv(mode, process.cwd(), "");
    const requiredFirebaseConfig = [
      "VITE_FIREBASE_API_KEY",
      "VITE_FIREBASE_AUTH_DOMAIN",
      "VITE_FIREBASE_PROJECT_ID",
      "VITE_FIREBASE_STORAGE_BUCKET",
      "VITE_FIREBASE_MESSAGING_SENDER_ID",
      "VITE_FIREBASE_APP_ID",
    ];
    const missingConfig = requiredFirebaseConfig.filter((key) => !env[key]);

    const recaptchaProvider = env.VITE_RECAPTCHA_PROVIDER || "v3";
    if (recaptchaProvider !== "enterprise" && recaptchaProvider !== "v3") {
      throw new Error(
        "VITE_RECAPTCHA_PROVIDER must be either enterprise or v3.",
      );
    }

    const recaptchaSiteKey =
      recaptchaProvider === "enterprise"
        ? "VITE_RECAPTCHA_ENTERPRISE_SITE_KEY"
        : "VITE_RECAPTCHA_V3_SITE_KEY";
    if (!env[recaptchaSiteKey]) {
      missingConfig.push(recaptchaSiteKey);
    }

    if (missingConfig.length > 0) {
      throw new Error(
        `Missing required Firebase configuration: ${missingConfig.join(", ")}`,
      );
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.ico", "apple-touch-icon.png", "icon.svg"],
        manifest: {
          id: "/",
          name: "بوابة الأعمال والعمليات الداخلية | Company Operations & BI Portal",
          short_name: "بوابة الأعمال",
          description:
            "منصة الشركة الموحدة للإجراءات الداخلية، سلاسل الاعتماد، التعميمات والسياسات، وذكاء الأعمال",
          theme_color: "#4f46e5",
          background_color: "#f7f8fa",
          display: "standalone",
          orientation: "portrait",
          start_url: "/",
          scope: "/",
          lang: "ar",
          dir: "rtl",
          categories: ["business", "productivity"],
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-maskable-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
        },
        workbox: {
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "gstatic-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: "module",
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
    build: {
      outDir: "firebase/public",
      emptyOutDir: true,
      modulePreload: false,
      chunkSizeWarningLimit: 550, // Accommodates Firestore SDK (~512KB minified) without suppressing warnings for large application chunks
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (
              id.includes("firebase/firestore") ||
              id.includes("@firebase/firestore")
            ) {
              return "vendor-firestore";
            }
            if (id.includes("firebase") || id.includes("@firebase")) {
              return "vendor-firebase";
            }
            if (id.includes("@sentry")) {
              return "vendor-sentry";
            }
            if (id.includes("motion") || id.includes("framer-motion")) {
              return "vendor-motion";
            }
            if (id.includes("i18next")) {
              return "vendor-i18n";
            }
            if (id.includes("lucide-react")) {
              return "vendor-icons";
            }
            if (id.includes("xlsx")) {
              return "vendor-xlsx";
            }
            if (
              id.includes("react-dom") ||
              id.includes("/react/") ||
              id.includes("scheduler")
            ) {
              return "vendor-react";
            }
            if (
              id.includes("zustand") ||
              id.includes("@tanstack/react-query") ||
              id.includes("zod")
            ) {
              return "vendor-utils";
            }
          },
        },
      },
    },
  };
});
