import { useLayoutEffect } from "react";
import { selectBackground, useAppSelector } from "../store";

/**
 * Applies the room's background color to the page (CSS variable `--app-background`, used by
 * style.css, the loader veil and the share preview) and to the browser UI (theme-color).
 */
export const useBackground = () => {
  const background = useAppSelector(selectBackground);

  useLayoutEffect(() => {
    document.documentElement.style.setProperty("--app-background", background);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
  }, [background]);
};
