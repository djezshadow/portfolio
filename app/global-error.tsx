"use client";

import { SiteErrorRedirect } from "@/components/site-error-redirect";

export default function GlobalError() {
  return <html lang="es">
    <body style={{ margin: 0, background: "#e9e4dc", color: "#17140f", fontFamily: "system-ui, sans-serif" }}>
      <SiteErrorRedirect />
    </body>
  </html>;
}
