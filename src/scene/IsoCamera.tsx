import { FC } from "react";
import { useThree } from "@react-three/fiber";
import { OrthographicCamera } from "@react-three/drei";
import { FRUSTUM_SIZE } from "./constants";

/**
 * Orthographic camera with an asymmetric vertical frustum (room sits low in the frame).
 * Re-renders on canvas resize via `size`; drei updates the projection matrix.
 */
const IsoCamera: FC = () => {
  const size = useThree((state) => state.size);
  const aspect = size.width / size.height;

  return (
    <OrthographicCamera
      makeDefault
      position={[10, 5, 10]}
      left={(-FRUSTUM_SIZE * aspect) / 20}
      right={(FRUSTUM_SIZE * aspect) / 20}
      top={FRUSTUM_SIZE / 15}
      bottom={-FRUSTUM_SIZE / 35}
      near={0.1}
      far={1000}
    />
  );
};

export default IsoCamera;
