"use client";

import { useEffect } from "react";

export function ForceLightTheme() {
  useEffect(() => {
    const html = document.documentElement;
    const prevDataTheme = html.dataset.theme;
    const prevClasses = { dark: html.classList.contains("dark"), light: html.classList.contains("light") };

    html.dataset.theme = "light";
    html.classList.remove("dark");
    html.classList.add("light");

    return () => {
      if (prevDataTheme !== undefined) {
        html.dataset.theme = prevDataTheme;
      } else {
        delete html.dataset.theme;
      }
      html.classList.toggle("dark", prevClasses.dark);
      html.classList.toggle("light", prevClasses.light);
    };
  }, []);

  return null;
}
