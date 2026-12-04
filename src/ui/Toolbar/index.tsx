import { FC } from "react";
import { selectCanRedo, selectCanUndo, useAppDispatch, useAppSelector } from "../../store";
import { redo, undo } from "../../store/history";
import { resetRoom } from "../../store/roomSlice";
import { clearSelection, showNotice } from "../../store/interaction";
import { startTour } from "../Tour/tourState";
import ShareMenu from "../ShareMenu";
import "./index.scss";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl+";

const Toolbar: FC = () => {
  const dispatch = useAppDispatch();
  const canUndo = useAppSelector(selectCanUndo);
  const canRedo = useAppSelector(selectCanRedo);

  const handleReset = () => {
    clearSelection();
    dispatch(resetRoom());
    showNotice(`Room reset — ${mod}Z to undo`);
  };

  return (
    <div className="toolbar" role="toolbar" aria-label="Room actions">
      <button
        type="button"
        onClick={() => dispatch(undo())}
        disabled={!canUndo}
        title={`Undo (${mod}Z)`}
        aria-label="Undo"
      >
        ↶ <span className="toolbar-label">Undo</span>
      </button>
      <button
        type="button"
        onClick={() => dispatch(redo())}
        disabled={!canRedo}
        title={`Redo (${mod}${isMac ? "⇧Z" : "Y"})`}
        aria-label="Redo"
      >
        ↷ <span className="toolbar-label">Redo</span>
      </button>
      <button type="button" className="danger" onClick={handleReset} title="Reset room">
        Reset<span className="toolbar-label"> room</span>
      </button>
      <ShareMenu />
      <button type="button" onClick={startTour} title="Show the tour" aria-label="Show the tour">
        ?
      </button>
    </div>
  );
};

export default Toolbar;
