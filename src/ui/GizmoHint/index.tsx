import { FC, useEffect } from "react";
import { useSnapshot } from "valtio";
import { getFurnitureDef } from "../../catalog/catalog";
import { selectItemByUid, useAppSelector } from "../../store";
import { interaction } from "../../store/interaction";
import { gizmoAnchor, gizmoHint, HintStep, hintStepFor, hintView } from "../../store/gizmoHint";
import { canRotate } from "../../scene/placement/rules";
import { useInitialLoad } from "../useInitialLoad";
import { useTourState } from "../Tour/tourState";
import HintContent from "./HintContent";
import { isCompactScreen } from "./layout";

const CARD_WIDTH = 300;
/** Horizontal gap between the item and the card: clear of the gizmo arrows and ring */
const OFFSET = 170;
/** Keep clear of the toolbar */
const TOP_MIN = 72;

/** Card position next to the item, on the side away from the screen edge */
const useCardPosition = () => {
  const anchor = useSnapshot(gizmoAnchor);
  if (!anchor.visible) return null;
  const toRight = anchor.x < window.innerWidth / 2;
  const left = toRight ? anchor.x + OFFSET : anchor.x - OFFSET - CARD_WIDTH;
  return {
    side: toRight ? "right" : "left",
    style: {
      left: Math.min(Math.max(left, 16), window.innerWidth - CARD_WIDTH - 16),
      top: Math.min(Math.max(anchor.y - 80, TOP_MIN), window.innerHeight - 220),
    },
  };
};

const HintCard: FC<{ step: HintStep }> = ({ step }) => {
  const position = useCardPosition();
  // The item's screen position arrives with the next frame: render only once it is known
  if (!position) return null;
  return (
    <div className="gizmo-hint" role="dialog" aria-modal="false" aria-label="How to move and rotate">
      <div
        className={`tour-card gizmo-hint-card anchored side-${position.side}`}
        style={position.style}
      >
        <HintContent step={step} />
      </div>
    </div>
  );
};

/**
 * First-selection hint: how to move (arrows / square), then how to rotate (Rotate + ring).
 * Each part disappears once the user does it, and is remembered. Hidden during the tour.
 */
const GizmoHint: FC = () => {
  const { selectedUid } = useSnapshot(interaction);
  const progress = useSnapshot(gizmoHint);
  const item = useAppSelector(selectItemByUid(selectedUid));
  const def = item ? getFurnitureDef(item.defId) : undefined;
  const { open: tourOpen } = useTourState();
  const ready = useInitialLoad();

  const step =
    def && ready && !tourOpen ? hintStepFor(progress, canRotate(def.placement)) : null;

  // Tell the 3D side which handles to pulse (and to track the item for the card)
  useEffect(() => {
    hintView.step = step;
  }, [step]);
  useEffect(
    () => () => {
      hintView.step = null;
    },
    []
  );

  return step && !isCompactScreen() ? <HintCard step={step} /> : null;
};

export default GizmoHint;
