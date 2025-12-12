import { isIframeElement } from "../element/typeChecks";
import {
  ExcalidrawIframeElement,
  NonDeletedExcalidrawElement,
} from "../element/types";
import { ElementOrToolType } from "../types";

export const hasBackground = (type: ElementOrToolType) => {
  if (type === "stickyNotes") {
    return false;
  }
  return (
    type === "rectangle" ||
    type === "roundedRectangle" ||
    type === "ellipse" ||
    type === "triangle" ||
    type === "diamond" ||
    type === "bubble" ||
    type === "parallelogram" ||
    type === "pentagram" ||
    type === "thickArrow" ||
    type === "iframe" ||
    type === "embeddable" ||
    type === "line" ||
    type === "freedraw" ||
    type === "highlighter" ||
    type === "frame"
  );
};

export const hasTextColor = (type: ElementOrToolType) => type === "stickyNotes";

export const hasTextSize = (type: ElementOrToolType) => type === "stickyNotes";
export const hasTextFont = (type: ElementOrToolType) => type === "stickyNotes";

export const hasStrokeColor = (type: ElementOrToolType) =>
  type !== "image" &&
  type !== "frame" &&
  type !== "magicframe" &&
  type !== "stickyNotes" &&
  type !== "mindmap";

export const hasStrokeWidth = (type: ElementOrToolType) =>
  type === "rectangle" ||
  type === "roundedRectangle" ||
  type === "ellipse" ||
  type === "triangle" ||
  type === "diamond" ||
  type === "bubble" ||
  type === "parallelogram" ||
  type === "pentagram" ||
  type === "thickArrow" ||
  type === "iframe" ||
  type === "embeddable" ||
  type === "freedraw" ||
  // type === "highlighter" ||
  type === "arrow" ||
  type === "line";
// type === "image";

export const hasStrokeStyle = (type: ElementOrToolType) =>
  type === "rectangle" ||
  type === "roundedRectangle" ||
  type === "ellipse" ||
  type === "triangle" ||
  type === "diamond" ||
  type === "bubble" ||
  type === "parallelogram" ||
  type === "pentagram" ||
  type === "thickArrow" ||
  type === "iframe" ||
  type === "embeddable" ||
  type === "arrow" ||
  type === "line" ||
  type === "image";

// 边能否变平滑
export const canChangeRoundness = (type: ElementOrToolType) =>
  // type === "rectangle" ||
  // type === "roundedRectangle" ||
  // type === "ellipse" ||
  type === "triangle" ||
  type === "diamond" ||
  // type === "bubble" ||
  // type === "parallelogram" ||
  // type === "pentagram" ||
  // type === "thickArrow" ||
  type === "iframe" ||
  type === "embeddable";
// type === "arrow" ||
// type === "line";

export const canChangeLineType = (type: ElementOrToolType) =>
  type === "arrow" || type === "line";

/**
 * 判断指定类型是否可以通过数值改变圆角大小。
 * @param type 元素或工具的类型，是一个字符串。
 * @returns 返回一个布尔值，如果类型是可以改变圆角大小的矩形（矩形或圆角矩形）或图片，则为true；否则为false。
 */
export const canChangeRoundnessByNumber = (type: ElementOrToolType) =>
  type === "rectangle" || type === "roundedRectangle" || type === "image";

export const canHaveArrowheads = (type: ElementOrToolType) => type === "arrow";

export const getElementAtPosition = (
  elements: readonly NonDeletedExcalidrawElement[],
  isAtPositionFn: (element: NonDeletedExcalidrawElement) => boolean,
) => {
  let hitElement = null;
  // We need to to hit testing from front (end of the array) to back (beginning of the array)
  // because array is ordered from lower z-index to highest and we want element z-index
  // with higher z-index
  for (let index = elements.length - 1; index >= 0; --index) {
    const element = elements[index];
    if (element.isDeleted) {
      continue;
    }
    if (isAtPositionFn(element)) {
      hitElement = element;
      break;
    }
  }

  return hitElement;
};

export const getElementsAtPosition = (
  elements: readonly NonDeletedExcalidrawElement[],
  isAtPositionFn: (element: NonDeletedExcalidrawElement) => boolean,
) => {
  const iframeLikes: ExcalidrawIframeElement[] = [];
  // The parameter elements comes ordered from lower z-index to higher.
  // We want to preserve that order on the returned array.
  // Exception being embeddables which should be on top of everything else in
  // terms of hit testing.
  const elsAtPos = elements.filter((element) => {
    const hit = !element.isDeleted && isAtPositionFn(element);
    if (hit) {
      if (isIframeElement(element)) {
        iframeLikes.push(element);
        return false;
      }
      return true;
    }
    return false;
  });
  return elsAtPos.concat(iframeLikes);
};
