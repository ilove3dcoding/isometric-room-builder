import React from "react";
import { colorsList } from "../../../helpers/colorsList";
import "./index.scss";

interface ColorPaletteProps {
  onColorSelect: (color: string) => void;
}

const ColorPalette: React.FC<ColorPaletteProps> = ({ onColorSelect }) => {
  return (
    <div className="color-palette">
      {colorsList.map((color) => (
        <div
          key={color}
          className="color-swatch"
          style={{ backgroundColor: color }}
          onClick={() => onColorSelect(color)}
        />
      ))}
    </div>
  );
};

export default ColorPalette;
