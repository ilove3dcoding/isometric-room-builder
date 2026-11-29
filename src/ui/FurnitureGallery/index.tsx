import { FC, useState } from "react";
import { catalog, FurnitureCategory, FurnitureDef } from "../../catalog/catalog";
import { addItem, resetRoom } from "../../store/roomSlice";
import { useAppDispatch } from "../../store";
import { clearSelection, select } from "../../store/interaction";
import "./index.css";

type Tab = "all" | FurnitureCategory;

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "furniture", label: "Furniture" },
  { id: "decor", label: "Decorations" },
];

const visibleItems = catalog.filter((def) => !def.hidden);

const FurnitureGallery: FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const dispatch = useAppDispatch();

  const handleAdd = (def: FurnitureDef) => {
    const action = addItem(def.id);
    dispatch(action);
    select(action.payload.uid);
  };

  const handleReset = () => {
    if (!window.confirm("Reset the room to its default state?")) return;
    clearSelection();
    dispatch(resetRoom());
  };

  return (
    <div className={`furniture-gallery ${isOpen ? "opened" : ""}`}>
      <button
        type="button"
        className="furniture-toggle"
        aria-label="Toggle furniture gallery"
        onClick={() => setIsOpen(!isOpen)}
      />
      <div className="tabs">
        {TABS.map((tab) => (
          <button
            type="button"
            key={tab.id}
            className={activeTab === tab.id ? "active" : ""}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
        <button type="button" className="reset" onClick={handleReset}>
          Reset room
        </button>
      </div>
      <ul className="furniture-grid">
        {visibleItems
          .filter((def) => activeTab === "all" || def.category === activeTab)
          .map((def) => (
            <FurnitureTile key={def.id} def={def} onClick={() => handleAdd(def)} />
          ))}
      </ul>
    </div>
  );
};

const FurnitureTile: FC<{ def: FurnitureDef; onClick: () => void }> = ({
  def,
  onClick,
}) => (
  <li className="furniture-tile" onClick={onClick}>
    {def.thumbnail ? (
      <img src={`${import.meta.env.BASE_URL}${def.thumbnail}`} alt={def.label} />
    ) : (
      <div className="furniture-tile-placeholder">{def.label[0]}</div>
    )}
    <h3>{def.label}</h3>
  </li>
);

export default FurnitureGallery;
