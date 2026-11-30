"use client";

import { useEffect } from "react";

export function SiteErrorRedirect() {
  useEffect(() => {
    const path = window.location.pathname;
    if (path === "/admin" || path.startsWith("/admin/")) return;
    const destination = path === "/en" || path.startsWith("/en/") ? "/error-del-sitio?locale=en" : "/error-del-sitio";
    window.location.replace(destination);
  }, []);
  return <div style={{ maxWidth: "34rem", margin: "12vh auto", padding: "1.5rem", textAlign: "center" }}>
    <h1>La escena se interrumpió / This scene was interrupted</h1>
    <p><a href="/error-del-sitio">Ver página de error / View error page</a></p>
  </div>;
}
