import { FC, useEffect, useId, useState } from "react";
import {
  catalog,
  FurnitureCategory,
  FurnitureDef,
  thumbnailOf,
} from "../../catalog/catalog";
import { addItem } from "../../store/roomSlice";
import { selectItems, useAppDispatch, useAppSelector } from "../../store";
import { select } from "../../store/interaction";
import "./index.scss";

type Tab = "all" | FurnitureCategory;

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "furniture", label: "Furniture" },
  { id: "decor", label: "Decorations" },
];

const visibleItems = catalog.filter((def) => !def.hidden);

/** On phones the panel covers the room: close it after adding so the new item is visible */
const isCompactScreen = () => window.matchMedia("(max-width: 640px)").matches;

const SofaIcon: FC = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path
      d="M5 10V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2M3 12a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM5 17v2M19 17v2"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const FurnitureGallery: FC = () => {
  const items = useAppSelector(selectItems);
  // An empty room (first visit, or after a reset and reload) starts with the gallery open
  const [isOpen, setIsOpen] = useState(() => items.length === 0);
  const [activeTab, setActiveTab] = useState<Tab>("all");
  const dispatch = useAppDispatch();
  const panelId = useId();

  // Escape closes the panel (the global shortcut then also clears the selection)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const handleAdd = (def: FurnitureDef) => {
    const action = addItem(def.id);
    dispatch(action);
    select(action.payload.uid);
    if (isCompactScreen()) setIsOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className={`furniture-toggle${isOpen ? " active" : ""}`}
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen(!isOpen)}
      >
        <SofaIcon />
        <span className="furniture-toggle-label">Furniture</span>
      </button>

      <section
        id={panelId}
        className={`furniture-gallery${isOpen ? " opened" : ""}`}
        aria-label="Furniture gallery"
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="tabs" role="tablist">
          {TABS.map((tab) => (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              key={tab.id}
              className={activeTab === tab.id ? "active" : ""}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <ul className="furniture-grid">
          {visibleItems
            .filter((def) => activeTab === "all" || def.category === activeTab)
            .map((def) => (
              <FurnitureTile key={def.id} def={def} onClick={() => handleAdd(def)} />
            ))}
        </ul>
      </section>
    </>
  );
};

const FurnitureTile: FC<{ def: FurnitureDef; onClick: () => void }> = ({
  def,
  onClick,
}) => {
  const [broken, setBroken] = useState(false);

  return (
    <li>
      <button type="button" className="furniture-tile" onClick={onClick} title={`Add ${def.label}`}>
        {broken ? (
          <span className="furniture-tile-placeholder">{def.label[0]}</span>
        ) : (
          <img
            src={`${import.meta.env.BASE_URL}${thumbnailOf(def)}`}
            alt=""
            loading="lazy"
            onError={() => setBroken(true)}
          />
        )}
        <span className="furniture-tile-label">{def.label}</span>
      </button>
    </li>
  );
};

export default FurnitureGallery;
