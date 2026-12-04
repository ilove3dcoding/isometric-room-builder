import { FC } from "react";
import { SWATCHES } from "../../catalog/palette";
import "./index.scss";

interface ColorPaletteProps {
  value?: string;
  onColorSelect: (color: string) => void;
  /** Defaults to the interior palette */
  swatches?: readonly string[];
}

const ColorPalette: FC<ColorPaletteProps> = ({ value, onColorSelect, swatches = SWATCHES }) => (
  <div className="color-palette">
    {swatches.map((color) => (
      <button
        type="button"
        key={color}
        className={`color-swatch${value?.toLowerCase() === color.toLowerCase() ? " active" : ""}`}
        style={{ backgroundColor: color }}
        title={color}
        onClick={() => onColorSelect(color)}
      />
    ))}
  </div>
);

export default ColorPalette;
