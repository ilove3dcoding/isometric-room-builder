import { FC } from "react";
import { useSnapshot } from "valtio";
import { interaction } from "../../store/interaction";
import { completeHint, HintStep } from "../../store/gizmoHint";
import { setLanguage, useLanguage } from "../language";
import { GIZMO_TEXTS as T } from "./texts";
// Card look shared with the tour, plus the hint card / phone banner styles
import "../Tour/index.scss";
import "./index.scss";

/** Language switch, text and buttons: used by the floating card and the phone banner */
const HintContent: FC<{ step: HintStep }> = ({ step }) => {
  const language = useLanguage();
  const { mode } = useSnapshot(interaction);
  const text = step === "move" ? T.moveHint : mode === "rotate" ? T.rotateHintRing : T.rotateHint;

  const skipAll = () => {
    completeHint("move");
    completeHint("rotate");
  };

  return (
    <>
      <div className="tour-top">
        <span className="tour-count">{step === "move" ? "↔" : "⟳"}</span>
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
      <p lang={language}>{text[language]}</p>
      <div className="tour-actions">
        <button type="button" className="tour-skip" onClick={skipAll}>
          {T.skip[language]}
        </button>
        <button type="button" className="primary" onClick={() => completeHint(step)}>
          {T.gotIt[language]}
        </button>
      </div>
    </>
  );
};

export default HintContent;
