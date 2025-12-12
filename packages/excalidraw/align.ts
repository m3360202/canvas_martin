import { ExcalidrawElement } from "./element/types";
import { newElementWith } from "./element/mutateElement";
import {
  BoundingBox,
  getCommonBoundingBox,
  getCommonBounds,
} from "./element/bounds";
import { getMaximumGroups } from "./groups";
import potpack from "potpack";
import { sortBy } from "lodash";

export interface Alignment {
  position: "start" | "center" | "end" | "horizontal" | "vertical" | "grid";
  axis: "x" | "y" | "arrange";
}

export const alignElements = (
  disorderSelectedElements: ExcalidrawElement[],
  alignment: Alignment,
): ExcalidrawElement[] => {
  let selectedElements = disorderSelectedElements;
  if (alignment.axis === "arrange") {
    const gridAlign = alignment.position === "grid";
    const horizontalAlign = alignment.position === "horizontal";
    const verticalAlign = alignment.position === "vertical";
    if (horizontalAlign) {
      selectedElements = sortBy(disorderSelectedElements, ["x"]);
    } else if (verticalAlign) {
      selectedElements = sortBy(disorderSelectedElements, ["y"]);
    }

    const groups: ExcalidrawElement[][] = getMaximumGroups(selectedElements);
    const groupsBoundingBox = groups.map((group, index) => {
      const boundingBox = getCommonBoundingBox(group);
      return {
        ...boundingBox,
        width: boundingBox.width,
        height: boundingBox.height,
        x: boundingBox.minX,
        y: boundingBox.minY,
        group,
        index,
      };
    });
    const [x1, y1] = getCommonBounds(selectedElements);

    // 栅格布局
    if (gridAlign) {
      const potpackBoxes = groupsBoundingBox.map((boundingBox) => {
        return {
          w: boundingBox.width + 20,
          h: boundingBox.height + 20,
          index: boundingBox.index,
        };
      });

      potpack(potpackBoxes);

      const firstPotpackGroup = groupsBoundingBox.find(
        (item) => item.index === potpackBoxes[0].index,
      )!;
      const delta = {
        x: firstPotpackGroup.x - x1,
        y: firstPotpackGroup.y - y1,
      };
      const a = potpackBoxes.flatMap((potpackBox) => {
        const box = groupsBoundingBox.find(
          (item) => item.index === potpackBox.index,
        )!;
        const { group } = box;
        return group.map((element) =>
          newElementWith(element, {
            // @ts-ignore
            x: firstPotpackGroup.x + potpackBox.x + element.x - box.x - delta.x,
            // @ts-ignore
            y: firstPotpackGroup.y + potpackBox.y + element.y - box.y - delta.y,
          }),
        );
      });

      return a;
    }

    // 水平or竖直布局
    const baseBox = groupsBoundingBox[0];
    let preBox = { width: 0, height: 0 };
    const delta = {
      x: baseBox.x - x1,
      y: baseBox.y - y1,
    };
    return groupsBoundingBox.flatMap((box, index) => {
      const { group } = box;
      if (!index) {
        return group.map((element) =>
          newElementWith(element, {
            x: element.x - delta.x,
            y: element.y - delta.y,
          }),
        );
      }
      preBox = {
        width: preBox.width + groupsBoundingBox[index - 1].width + 20,
        height: preBox.height + groupsBoundingBox[index - 1].height + 20,
      };

      return group.map((element, index) => {
        const x = horizontalAlign
          ? baseBox.x + preBox.width + element.x - box.x
          : baseBox.x + element.x - box.x;
        const y = horizontalAlign
          ? baseBox.y + element.y - box.y
          : baseBox.y + preBox.height + element.y - box.y;
        return newElementWith(element, {
          x: x - delta.x,
          y: y - delta.y,
        });
      });
    });
  }
  const groups: ExcalidrawElement[][] = getMaximumGroups(selectedElements);

  const selectionBoundingBox = getCommonBoundingBox(selectedElements);
  return groups.flatMap((group) => {
    const translation = calculateTranslation(
      group,
      selectionBoundingBox,
      alignment,
    );
    return group.map((element) =>
      newElementWith(element, {
        x: element.x + translation.x,
        y: element.y + translation.y,
      }),
    );
  });
};

const calculateTranslation = (
  group: ExcalidrawElement[],
  selectionBoundingBox: BoundingBox,
  { axis, position }: Alignment,
): { x: number; y: number } => {
  const groupBoundingBox = getCommonBoundingBox(group);

  const [min, max]: ["minX" | "minY", "maxX" | "maxY"] =
    axis === "x" ? ["minX", "maxX"] : ["minY", "maxY"];

  const noTranslation = { x: 0, y: 0 };
  if (position === "start") {
    return {
      ...noTranslation,
      [axis]: selectionBoundingBox[min] - groupBoundingBox[min],
    };
  } else if (position === "end") {
    return {
      ...noTranslation,
      [axis]: selectionBoundingBox[max] - groupBoundingBox[max],
    };
  } // else if (position === "center") {
  return {
    ...noTranslation,
    [axis]:
      (selectionBoundingBox[min] + selectionBoundingBox[max]) / 2 -
      (groupBoundingBox[min] + groupBoundingBox[max]) / 2,
  };
};
