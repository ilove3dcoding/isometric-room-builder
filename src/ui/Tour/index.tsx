import { FC, useEffect, useState } from "react";
import { Language, setLanguage, useLanguage } from "../language";
import { useInitialLoad } from "../useInitialLoad";
import { finishTour, useTourState } from "./tourState";
import "./index.scss";

interface Step {
  text: Record<Language, string>;
  /** Elements to point at, in order of preference; none → centered card */
  target?: readonly string[];
}

const STEPS: Step[] = [
  {
    text: {
      en: "Hi! This is your isometric room. Pick any item from the menu on the left",
      uk: "Привіт! Це твоя ізометрична кімната. Обери в меню ліворуч будь-який предмет",
    },
    // The open gallery, or its toggle button when the user has closed it
    target: [".furniture-gallery.opened", ".furniture-toggle"],
  },
  {
    text: {
      en: "You can change the color of any item, move it, rotate it and delete it if needed",
      uk: "Ти можеш змінити для будь-якого предмета колір, перемістити, покрутити і за потреби видалити",
    },
  },
  {
    text: {
      en: "Have fun! Don't forget to show your room to your friends",
      uk: "Розважайся! Не забудь показати свою кімнату друзям",
    },
  },
];

const LABELS: Record<Language, { back: string; next: string; done: string; skip: string }> = {
  en: { back: "Back", next: "Next", done: "Let's go", skip: "Skip" },
  uk: { back: "Назад", next: "Далі", done: "Почати", skip: "Пропустити" },
};

/** First matching element's rectangle; `key` is the selectors joined with "|" */
const measureTarget = (key: string | undefined) => {
  if (!key) return null;
  const element = key
    .split("|")
    .map((selector) => document.querySelector(selector))
    .find(Boolean);
  return element ? element.getBoundingClientRect() : null;
};

/** Rectangle of the step's target, re-measured while the gallery slides in and on resize */
const useTargetRect = (selectors: readonly string[] | undefined) => {
  const key = selectors?.join("|");
  // Measured already for the first render: otherwise the card flashes in its default place
  // (bottom centre) for a frame before it moves next to the target
  const [rect, setRect] = useState<DOMRect | null>(() => measureTarget(key));
  useEffect(() => {
    if (!key) return;
    const measure = () => setRect(measureTarget(key));
    measure();
    const timer = window.setInterval(measure, 250);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("resize", measure);
    };
  }, [key]);
  return key ? rect : null;
};

const TourSteps: FC = () => {
  const language = useLanguage();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const rect = useTargetRect(step.target);

  const labels = LABELS[language];
  const last = index === STEPS.length - 1;
  const compact = window.matchMedia("(max-width: 640px)").matches;
  // Desktop: the card sits to the right of the target; phones: always at the bottom
  const anchored = rect && !compact;
  const style = anchored
    ? { left: Math.min(rect.right + 16, window.innerWidth - 336), top: Math.max(rect.top, 16) }
    : undefined;

  return (
    <div className="tour" role="dialog" aria-modal="false" aria-label="Tour">
      {rect && (
        <div
          className="tour-highlight"
          style={{ left: rect.left - 4, top: rect.top - 4, width: rect.width + 8, height: rect.height + 8 }}
        />
      )}
      <div className={`tour-card${anchored ? " anchored" : ""}`} style={style}>
        <div className="tour-top">
          <span className="tour-count">
            {index + 1} / {STEPS.length}
          </span>
          <div className="tour-language" role="group" aria-label="Language">
            {(["en", "uk"] as const).map((code) => (
              <button
                type="button"
                key={code}
                className={language === code ? "active" : ""}
                aria-pressed={language === code}
                onClick={() => setLanguage(code)}
              >
                {code === "en" ? "EN" : "УКР"}
              </button>
            ))}
          </div>
        </div>
        <p lang={language}>{step.text[language]}</p>
        <div className="tour-actions">
          {!last && (
            <button type="button" className="tour-skip" onClick={finishTour}>
              {labels.skip}
            </button>
          )}
          {index > 0 && (
            <button type="button" onClick={() => setIndex(index - 1)}>
              {labels.back}
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => (last ? finishTour() : setIndex(index + 1))}
          >
            {last ? labels.done : labels.next}
          </button>
        </div>
      </div>
    </div>
  );
};

/** Three-step onboarding shown on the first visit (English by default, Ukrainian on demand) */
const Tour: FC = () => {
  const { open, run } = useTourState();
  const ready = useInitialLoad();
  // A new `run` remounts the steps, so a restart begins with the first one
  return open && ready ? <TourSteps key={run} /> : null;
};

export default Tour;
