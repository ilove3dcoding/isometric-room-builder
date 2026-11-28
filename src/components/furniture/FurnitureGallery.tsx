import { FC, useState } from "react";

const FurnitureGallery: FC = () => {
  const [selectedFurniture, setSelectedFurniture] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all"); // example tab state

  const furnitureItems = [
    {
      id: "armchair",
      name: "Armchair",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "bed",
      name: "Bed",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "book",
      name: "Book",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "chair",
      name: "Chair",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "clock",
      name: "Clock",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "coffee_table",
      name: "Coffee table",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "commode",
      name: "Commode",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "lamp",
      name: "Lamp",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "painting",
      name: "Painting",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "photo_frame",
      name: "Photo frame",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "plant2",
      name: "Plant",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "rug",
      name: "Rug",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "sofa",
      name: "Sofa",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "table_1",
      name: "Table 1",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "table_2",
      name: "Table 2",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "furniture",
    },
    {
      id: "window",
      name: "window",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
    {
      id: "zzplant",
      name: "ZZ plant",
      imageUrl: "/furniture/gallery/armchair.jpg",
      type: "decor",
    },
  ];

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
  };

  const handleFurnitureClick = (item: any) => {
    setSelectedFurniture(item);
  };

  return (
    <div className={`furniture-gallery ${isOpen ? "opened" : ""}`}>
      <button
        className="furniture-toggle"
        onClick={() => setIsOpen(!isOpen)}
      ></button>
      <Tabs activeTab={activeTab} onTabChange={handleTabChange} />
      <ul className="furniture-grid">
        {furnitureItems
          .filter((item) => activeTab === "all" || item.type === activeTab)
          .map((item, key) => (
            <FurnitureTile
              key={key}
              item={item}
              onClick={() => handleFurnitureClick(item)}
            />
          ))}
      </ul>
      {selectedFurniture && <FurnitureRenderer item={selectedFurniture} />}
    </div>
  );
};

const Tabs: FC<{ activeTab: string; onTabChange: (tab: string) => void }> = ({
  activeTab,
  onTabChange,
}) => (
  <div className="tabs">
    <button
      className={activeTab === "all" ? "active" : ""}
      onClick={() => onTabChange("all")}
    >
      All
    </button>
    <button
      className={activeTab === "furniture" ? "active" : ""}
      onClick={() => onTabChange("furniture")}
    >
      Furniture
    </button>
    <button
      className={activeTab === "decor" ? "active" : ""}
      onClick={() => onTabChange("decor")}
    >
      Decorations
    </button>
    {/* Add more tabs as needed */}
  </div>
);

const FurnitureTile: FC<{ item: any; onClick: () => void }> = ({
  item,
  onClick,
}) => (
  <li className="furniture-tile" onClick={onClick}>
    <img src={item.imageUrl} alt={item.name} />
    <h3>{item.name}</h3>
  </li>
);

const FurnitureRenderer: FC<{ item: any }> = ({ item }) => (
  <div className="furniture-renderer">
    {/* Render the selected furniture item here */}
    <h2>Rendering: {item.name}</h2>
    {/* Example of rendering the furniture */}
  </div>
);

export default FurnitureGallery;
