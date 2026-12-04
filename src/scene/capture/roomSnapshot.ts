/**
 * Picture of the room for sharing. The capturer lives inside the R3F canvas (CaptureBridge);
 * UI code only calls `captureRoom()` and gets a PNG blob back.
 */
type Capturer = () => Promise<Blob>;

let capturer: Capturer | null = null;

export const registerCapturer = (next: Capturer | null) => {
  capturer = next;
};

export const captureRoom = (): Promise<Blob> =>
  capturer ? capturer() : Promise.reject(new Error("The scene is not ready yet"));

/** Name of the room group (floor + walls): its bounds frame the picture */
export const ROOM_OBJECT_NAME = "room";
