import type { NextConfig } from "next";

// `firebase emulators:exec` mengisi FIREBASE_AUTH_EMULATOR_HOST sendiri.
const authEmulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const authEmulatorUrl = authEmulator ? `http://${authEmulator}` : "";
const firestoreEmulator = process.env.FIRESTORE_EMULATOR_HOST ?? "";
const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  [
    "connect-src 'self'",
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://firestore.googleapis.com",
    authEmulatorUrl,
    firestoreEmulator && `http://${firestoreEmulator}`,
    isDev ? "ws:" : "",
  ]
    .filter(Boolean)
    .join(" "),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Bawaannya 1 MB, terlalu kecil buat Excel sekolah yang ada logonya.
    // Batas Vercel sendiri 4,5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  env: {
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_URL: authEmulatorUrl,
    NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST: firestoreEmulator,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
