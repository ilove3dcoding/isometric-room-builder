import { FC } from "react";
import "./index.scss";

interface BrightnessRangeProps {
  value: number;
  onChange: (value: number) => void;
}

const BrightnessRange: FC<BrightnessRangeProps> = ({ value, onChange }) => (
  <label className="color-brightness">
    Brightness: {value.toFixed(2)}
    <input
      type="range"
      value={value}
      min={0}
      max={1.75}
      step={0.01}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </label>
);

export default BrightnessRange;
