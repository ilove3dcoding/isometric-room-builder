import type { Language } from "../language";

/** Shared by the hint card and the one-line reminder in the inspector */
export const GIZMO_TEXTS = {
  moveHint: {
    en: "Drag an arrow to move the item in one direction, or the square to move it freely",
    uk: "Тягни за стрілку, щоб посунути предмет в одному напрямку, або за квадратик, щоб рухати вільно",
  },
  rotateHint: {
    en: "To rotate, press Rotate and drag the ring. ⟳ 90° turns it by a quarter",
    uk: "Щоб повернути, натисни Rotate і тягни кільце. ⟳ 90° повертає на чверть оберту",
  },
  rotateHintRing: {
    en: "Drag the ring to rotate the item",
    uk: "Тягни кільце, щоб повернути предмет",
  },
  moveLine: {
    en: "Drag the arrows or the square on the item",
    uk: "Тягни стрілки або квадратик на предметі",
  },
  rotateLine: {
    en: "Drag the ring on the item",
    uk: "Тягни кільце на предметі",
  },
  switchKey: {
    en: "R switches mode",
    uk: "R — перемкнути режим",
  },
  gotIt: { en: "Got it", uk: "Зрозуміло" },
  skip: { en: "Skip", uk: "Пропустити" },
} satisfies Record<string, Record<Language, string>>;
