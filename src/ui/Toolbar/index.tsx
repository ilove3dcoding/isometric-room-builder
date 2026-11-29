import { FC } from "react";
import { selectCanRedo, selectCanUndo, useAppDispatch, useAppSelector } from "../../store";
import { redo, undo } from "../../store/history";
import { resetRoom } from "../../store/roomSlice";
import { clearSelection, showNotice } from "../../store/interaction";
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
    <div className="toolbar" role="toolbar" aria-label="History">
      <button type="button" onClick={() => dispatch(undo())} disabled={!canUndo} title={`Undo (${mod}Z)`}>
        ↶ Undo
      </button>
      <button
        type="button"
        onClick={() => dispatch(redo())}
        disabled={!canRedo}
        title={`Redo (${mod}${isMac ? "⇧Z" : "Y"})`}
      >
        ↷ Redo
      </button>
      <button type="button" className="danger" onClick={handleReset}>
        Reset room
      </button>
    </div>
  );
};

export default Toolbar;
