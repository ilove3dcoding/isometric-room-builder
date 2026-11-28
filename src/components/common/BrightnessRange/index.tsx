import React from "react";
import "./index.scss";

interface BrightnessRangeProps {
  brightness: number;
  setBrightness: (value: number) => void;
  onBrightnessChange: (brightness: number) => void;
}

const BrightnessRange: React.FC<BrightnessRangeProps> = ({
  brightness = 1.0,
  setBrightness,
  onBrightnessChange,
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newBrightness = parseFloat(e.target.value);
    setBrightness(newBrightness);
    onBrightnessChange(newBrightness);
  };

  return (
    <div className="color-brightness">
      Brightness: {brightness.toFixed(2)}
      <input
        type="range"
        value={brightness}
        min={0.0}
        max={1.75}
        step={0.01}
        onChange={handleChange}
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
};

export default BrightnessRange;
