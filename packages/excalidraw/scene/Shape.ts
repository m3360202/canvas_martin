import type { Drawable, Options } from "roughjs/bin/core";
import type { RoughGenerator } from "roughjs/bin/generator";
import { getDiamondPoints, getArrowheadPoints } from "../element";
import type { ElementShapes } from "./types";
import type {
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
  ExcalidrawSelectionElement,
  ExcalidrawLinearElement,
  Arrowhead,
  PointBinding,
  ExcalidrawBindableElement,
} from "../element/types";
import { isPathALoop, getCornerRadius, getCornerRadiusByNumber } from "../math";
import { generateFreeDrawShape } from "../renderer/renderElement";
import { isTransparent, assertNever } from "../utils";
import { simplify } from "points-on-curve";
import { ROUGHNESS, ROUNDNESS } from "../constants";
import {
  isEmbeddableElement,
  isIframeElement,
  isIframeLikeElement,
  isLinearElement,
} from "../element/typeChecks";
import { canChangeRoundness } from "./comparisons";
import {
  arrowheadSize,
  geThickArrowPoints,
  getBubblePoints,
  getIsoscelesTrianglePoints,
  getParallelogramPoints,
  getPentagramPoints,
} from "../element/bounds";
import { calculateMaxRadius } from "../element/resizeElements";
import Scene from "./Scene";
import { StaticCanvasAppState } from "../types";
import { getFocusPointForConnection } from "../element/binding";

const getDashArrayDashed = (strokeWidth: number) => [8, 8 + strokeWidth];

const getDashArrayDotted = (strokeWidth: number) => [1.5, 6 + strokeWidth];

function adjustRoughness(element: ExcalidrawElement): number {
  const roughness = element.roughness;

  const maxSize = Math.max(element.width, element.height);
  const minSize = Math.min(element.width, element.height);

  // don't reduce roughness if
  if (
    // both sides relatively big
    (minSize >= 20 && maxSize >= 50) ||
    // is round & both sides above 15px
    (minSize >= 15 &&
      !!element.roundness &&
      canChangeRoundness(element.type)) ||
    // relatively long linear element
    (isLinearElement(element) && maxSize >= 50)
  ) {
    return roughness;
  }

  return Math.min(roughness / (maxSize < 10 ? 3 : 2), 2.5);
}

// const _drawToContext = (
//   ctx: CanvasRenderingContext2D,
//   drawing: { ops: any; type: string },
//   fixedDecimals?: number,
//   rule = "nonzero",
// ) => {
//   ctx.beginPath();
//   for (const item of drawing.ops) {
//     const data = item.data;
//     switch (item.op) {
//       case "move":
//         ctx.moveTo(data[0], data[1]);
//         break;
//       case "bcurveTo":
//         ctx.bezierCurveTo(data[0], data[1], data[2], data[3], data[4], data[5]);
//         break;
//       case "lineTo":
//         ctx.lineTo(data[0], data[1]);
//         break;
//     }
//   }
//   ctx.stroke();
//   ctx.closePath();

//   ctx.clip();
// };

// export const drawPathFromRough = ({
//   drawable,
//   context: ctx,
// }: {
//   drawable: Drawable;
//   context: CanvasRenderingContext2D;
// }) => {
//   const o = drawable.options;
//   const precision = drawable.options.fixedDecimalPlaceDigits;
//   const drawing = drawable.sets[0];

//   // ctx.strokeStyle = o.stroke === "none" ? "transparent" : o.stroke;
//   // ctx.lineWidth = o.strokeWidth;
//   // if (o.strokeLineDash) {
//   //   ctx.setLineDash(o.strokeLineDash);
//   // }
//   // if (o.strokeLineDashOffset) {
//   //   ctx.lineDashOffset = o.strokeLineDashOffset;
//   // }
//   _drawToContext(ctx, drawing, precision);
// };

export const generateRoughOptions = (
  element: ExcalidrawElement,
  continuousPath = false,
): Options => {
  const options: Options = {
    seed: element.seed,
    strokeLineDash:
      element.strokeStyle === "dashed"
        ? getDashArrayDashed(element.strokeWidth)
        : element.strokeStyle === "dotted"
        ? getDashArrayDotted(element.strokeWidth)
        : undefined,
    // for non-solid strokes, disable multiStroke because it tends to make
    // dashes/dots overlay each other
    disableMultiStroke: element.strokeStyle !== "solid",
    // for non-solid strokes, increase the width a bit to make it visually
    // similar to solid strokes, because we're also disabling multiStroke
    strokeWidth:
      element.strokeStyle !== "solid"
        ? element.strokeWidth + 0.5
        : element.strokeWidth,
    // when increasing strokeWidth, we must explicitly set fillWeight and
    // hachureGap because if not specified, roughjs uses strokeWidth to
    // calculate them (and we don't want the fills to be modified)
    fillWeight: element.strokeWidth / 2,
    hachureGap: element.strokeWidth * 4,
    roughness: adjustRoughness(element),
    stroke: element.strokeColor,
    preserveVertices:
      continuousPath || element.roughness < ROUGHNESS.cartoonist,
  };

  switch (element.type) {
    case "rectangle":
    case "roundedRectangle":
    case "ellipse":
    case "triangle":
    case "diamond":
    case "bubble":
    case "parallelogram":
    case "pentagram":
    case "thickArrow":
    case "iframe":
    case "stickyNotes":
    case "mindmap":
    case "embeddable": {
      options.fillStyle = element.fillStyle;
      options.fill = isTransparent(element.backgroundColor)
        ? undefined
        : element.backgroundColor;
      if (element.type === "ellipse") {
        options.curveFitting = 1;
      }
      return options;
    }
    case "line":
    case "freedraw":
    case "highlighter": {
      if (isPathALoop(element.points)) {
        options.fillStyle = element.fillStyle;
        options.fill =
          element.backgroundColor === "transparent"
            ? undefined
            : element.backgroundColor;
      }
      return options;
    }
    case "arrow":
    case "image":
      return options;
    default: {
      throw new Error(`Unimplemented type ${element.type}`);
    }
  }
};

const modifyIframeLikeForRoughOptions = (
  element: NonDeletedExcalidrawElement,
  isExporting: boolean,
) => {
  if (
    isIframeLikeElement(element) &&
    (isExporting || (isEmbeddableElement(element) && !element.validated)) &&
    isTransparent(element.backgroundColor) &&
    isTransparent(element.strokeColor)
  ) {
    return {
      ...element,
      roughness: 0,
      backgroundColor: "#d3d3d3",
      fillStyle: "solid",
    } as const;
  } else if (isIframeElement(element)) {
    return {
      ...element,
      strokeColor: isTransparent(element.strokeColor)
        ? "#000000"
        : element.strokeColor,
      backgroundColor: isTransparent(element.backgroundColor)
        ? "#f4f4f6"
        : element.backgroundColor,
    };
  }
  return element;
};

const getArrowheadShapes = (
  element: ExcalidrawLinearElement,
  shape: Drawable[],
  position: "start" | "end",
  arrowhead: Arrowhead,
  generator: RoughGenerator,
  options: Options,
  canvasBackgroundColor: string,
) => {
  const arrowheadPoints = getArrowheadPoints(
    element,
    shape,
    position,
    arrowhead,
  );

  if (arrowheadPoints === null) {
    return [];
  }

  switch (arrowhead) {
    case "dot":
    case "circle":
    case "circle_outline": {
      const [x, y, diameter] = arrowheadPoints;

      // always use solid stroke for arrowhead
      delete options.strokeLineDash;

      return [
        generator.circle(x, y, diameter, {
          ...options,
          fill:
            arrowhead === "circle_outline"
              ? canvasBackgroundColor
              : element.strokeColor,

          fillStyle: "solid",
          stroke: element.strokeColor,
          roughness: Math.min(0.5, options.roughness || 0),
        }),
      ];
    }
    case "triangle":
    case "triangle_outline": {
      const [x, y, x2, y2, x3, y3] = arrowheadPoints;

      // always use solid stroke for arrowhead
      delete options.strokeLineDash;

      return [
        generator.polygon(
          [
            [x, y],
            [x2, y2],
            [x3, y3],
            [x, y],
          ],
          {
            ...options,
            fill:
              arrowhead === "triangle_outline"
                ? canvasBackgroundColor
                : element.strokeColor,
            fillStyle: "solid",
            roughness: Math.min(1, options.roughness || 0),
          },
        ),
      ];
    }
    case "diamond":
    case "diamond_outline": {
      const [x, y, x2, y2, x3, y3, x4, y4] = arrowheadPoints;

      // always use solid stroke for arrowhead
      delete options.strokeLineDash;

      return [
        generator.polygon(
          [
            [x, y],
            [x2, y2],
            [x3, y3],
            [x4, y4],
            [x, y],
          ],
          {
            ...options,
            fill:
              arrowhead === "diamond_outline"
                ? canvasBackgroundColor
                : element.strokeColor,
            fillStyle: "solid",
            roughness: Math.min(1, options.roughness || 0),
          },
        ),
      ];
    }
    case "rectangle":
    case "rectangle_outline": {
      const [rx1, ry1, rx2, ry2, rx3, ry3, rx4, ry4] = arrowheadPoints;

      // always use solid stroke for arrowhead
      delete options.strokeLineDash;

      return [
        generator.polygon(
          [
            [rx1, ry1],
            [rx2, ry2],
            [rx3, ry3],
            [rx4, ry4],
            [rx1, ry1],
          ],
          {
            ...options,
            fill:
              arrowhead === "rectangle_outline"
                ? canvasBackgroundColor
                : element.strokeColor,
            fillStyle: "solid",
            roughness: Math.min(1, options.roughness || 0),
          },
        ),
      ];
    }
    case "bar":
    case "arrow":
    default: {
      const [x2, y2, x3, y3, x4, y4] = arrowheadPoints;

      if (element.strokeStyle === "dotted") {
        // for dotted arrows caps, reduce gap to make it more legible
        const dash = getDashArrayDotted(element.strokeWidth - 1);
        options.strokeLineDash = [dash[0], dash[1] - 1];
      } else {
        // for solid/dashed, keep solid arrow cap
        delete options.strokeLineDash;
      }
      options.roughness = Math.min(1, options.roughness || 0);
      return [
        generator.line(x3, y3, x2, y2, options),
        generator.line(x4, y4, x2, y2, options),
      ];
    }
  }
};

function getConnectionPosition(
  binding: PointBinding | null,
  element: ExcalidrawElement,
  connectionDirection: "startConnectionDirection" | "endConnectionDirection",
) {
  if (binding) {
    const bindingElement = Scene.getScene(element)!.getElement(
      binding.elementId,
    );
    return bindingElement?.[connectionDirection]?.[element.id] || "";
  }
  return "";
}

/**
 * Generates the roughjs shape for given element.
 *
 * Low-level. Use `ShapeCache.generateElementShape` instead.
 *
 * @private
 */
export const _generateElementShape = (
  element: Exclude<NonDeletedExcalidrawElement, ExcalidrawSelectionElement>,
  generator: RoughGenerator,
  {
    isExporting,
    canvasBackgroundColor,
  }: { isExporting: boolean; canvasBackgroundColor: string },
  appState?: StaticCanvasAppState,
): Drawable | Drawable[] | null => {
  switch (element.type) {
    case "rectangle":
    case "roundedRectangle": {
      let shape: ElementShapes[typeof element.type];
      // this is for rendering the stroke/bg of the embeddable, especially
      // when the src url is not set

      if (element.roundness && element.borderRadius) {
        const w = element.width;
        const h = element.height;
        const [topLeft, topRight, bottomRight, bottomLeft] =
          getCornerRadiusByNumber(
            calculateMaxRadius({
              width: element.width,
              height: element.height,
            }),
            element.borderRadius,
          )!;

        shape = generator.path(
          `M ${topLeft} 0 L ${
            w - topRight
          } 0 Q ${w} 0, ${w} ${topRight} L ${w} ${
            h - bottomRight
          } Q ${w} ${h}, ${
            w - bottomRight
          } ${h} L ${bottomLeft} ${h} Q 0 ${h}, 0 ${
            h - bottomLeft
          } L 0 ${topLeft} Q 0 0, ${topLeft} 0`,
          generateRoughOptions(
            modifyIframeLikeForRoughOptions(element, isExporting),
            true,
          ),
        );
      } else {
        shape = generator.rectangle(
          0,
          0,
          element.width,
          element.height,
          generateRoughOptions(
            modifyIframeLikeForRoughOptions(element, isExporting),
            false,
          ),
        );
      }
      return shape;
    }
    case "image": {
      let shape: any;
      // this is for rendering the stroke/bg of the embeddable, especially
      // when the src url is not set

      if (element.roundness && element.borderRadius) {
        const maxRadius = calculateMaxRadius({
          width: element.width,
          height: element.height,
        });
        const [topLeft, topRight, bottomRight, bottomLeft] =
          getCornerRadiusByNumber(maxRadius, element.borderRadius)!;

        shape = [
          { op: "moveTo", data: [topLeft, 0] }, // 1
          { op: "lineTo", data: [element.width - topRight, 0] }, //2
          {
            op: "arcTo", //3
            data: [element.width, 0, element.width, topRight, topRight],
          },
          { op: "lineTo", data: [element.width, element.height - bottomRight] }, // 4
          {
            op: "arcTo", //5
            data: [
              element.width,
              element.height,
              element.width - bottomRight,
              element.height,
              bottomRight,
            ],
          },
          { op: "lineTo", data: [bottomLeft, element.height] }, // 6
          {
            op: "arcTo", //5
            data: [
              0,
              element.height,
              0,
              element.height - bottomLeft,
              bottomLeft,
            ],
          },
          { op: "lineTo", data: [0, topLeft] }, // 6
          {
            op: "arcTo", //5
            data: [0, 0, topLeft, 0, topLeft],
          },
        ];
      } else {
        shape = [
          { op: "moveTo", data: [0, 0] },
          { op: "lineTo", data: [element.width, 0] },
          { op: "lineTo", data: [element.width, element.height] },
          { op: "lineTo", data: [0, element.height] },
          { op: "lineTo", data: [0, 0] },
        ];
      }
      return shape;
    }
    case "stickyNotes": {
      const shape = generator.rectangle(
        0,
        0,
        0,
        0,
        generateRoughOptions(
          modifyIframeLikeForRoughOptions(element, isExporting),
          false,
        ),
      );
      return shape;
    }
    case "iframe":
    case "mindmap":
    case "embeddable": {
      let shape: ElementShapes[typeof element.type];
      // this is for rendering the stroke/bg of the embeddable, especially
      // when the src url is not set

      if (element.roundness) {
        const w = element.width;
        const h = element.height;
        const r = getCornerRadius(Math.min(w, h), element);

        shape = generator.path(
          `M ${r} 0 L ${w - r} 0 Q ${w} 0, ${w} ${r} L ${w} ${
            h - r
          } Q ${w} ${h}, ${w - r} ${h} L ${r} ${h} Q 0 ${h}, 0 ${
            h - r
          } L 0 ${r} Q 0 0, ${r} 0`,
          generateRoughOptions(
            modifyIframeLikeForRoughOptions(element, isExporting),
            true,
          ),
        );
      } else {
        shape = generator.rectangle(
          0,
          0,
          element.width,
          element.height,
          generateRoughOptions(
            modifyIframeLikeForRoughOptions(element, isExporting),
            false,
          ),
        );
      }
      return shape;
    }
    case "diamond": {
      let shape: ElementShapes[typeof element.type];

      const [topX, topY, rightX, rightY, bottomX, bottomY, leftX, leftY] =
        getDiamondPoints(element);
      if (element.roundness) {
        const verticalRadius = getCornerRadius(Math.abs(topX - leftX), element);

        const horizontalRadius = getCornerRadius(
          Math.abs(rightY - topY),
          element,
        );
        shape = generator.path(
          `M ${topX + verticalRadius} ${topY + horizontalRadius} L ${
            rightX - verticalRadius
          } ${rightY - horizontalRadius}
            C ${rightX} ${rightY}, ${rightX} ${rightY}, ${
            rightX - verticalRadius
          } ${rightY + horizontalRadius}
            L ${bottomX + verticalRadius} ${bottomY - horizontalRadius}
            C ${bottomX} ${bottomY}, ${bottomX} ${bottomY}, ${
            bottomX - verticalRadius
          } ${bottomY - horizontalRadius}
            L ${leftX + verticalRadius} ${leftY + horizontalRadius}
            C ${leftX} ${leftY}, ${leftX} ${leftY}, ${leftX + verticalRadius} ${
            leftY - horizontalRadius
          }
            L ${topX - verticalRadius} ${topY + horizontalRadius}
            C ${topX} ${topY}, ${topX} ${topY}, ${topX + verticalRadius} ${
            topY + horizontalRadius
          }`,
          generateRoughOptions(element, true),
        );
      } else {
        shape = generator.polygon(
          [
            [topX, topY],
            [rightX, rightY],
            [bottomX, bottomY],
            [leftX, leftY],
          ],
          generateRoughOptions(element),
        );
      }
      return shape;
    }
    case "triangle": {
      let shape: ElementShapes[typeof element.type];
      const [topX, topY, rightX, rightY, leftX, leftY] =
        getIsoscelesTrianglePoints(element);
      if (element.roundness) {
        const verticalRadius = getCornerRadius(Math.abs(topX - leftX), element);
        const horizontalRadius = getCornerRadius(
          Math.abs(rightY - topY),
          element,
        );
        shape = generator.path(
          `M ${topX + verticalRadius} ${topY + horizontalRadius} L ${
            rightX - verticalRadius
          } ${rightY - horizontalRadius}
            C ${rightX} ${rightY},${rightX} ${rightY}, ${topX} ${rightY}
            L ${topX} ${leftY}
            C ${leftX} ${leftY}, ${leftX} ${leftY}, ${leftX + verticalRadius} ${
            leftY - horizontalRadius
          } L ${topX - verticalRadius} ${topY + horizontalRadius}
            C ${topX} ${topY}, ${topX} ${topY}, ${topX + verticalRadius} ${
            topY + horizontalRadius
          }`,
          generateRoughOptions(element, true),
        );
      } else {
        shape = generator.polygon(
          [
            [topX, topY],
            [rightX, rightY],
            [leftX, leftY],
          ],
          generateRoughOptions(element),
        );
      }
      return shape;
    }
    case "ellipse": {
      const shape: ElementShapes[typeof element.type] = generator.ellipse(
        element.width / 2,
        element.height / 2,
        element.width,
        element.height,
        generateRoughOptions(element),
      );
      return shape;
    }
    case "bubble": {
      let shape: ElementShapes[typeof element.type];
      const [
        leftTopX,
        leftTopY,
        leftBottomX,
        leftBottomY,
        bottomLeftX,
        bottomLeftY,
        cornerX,
        cornerY,
        bottomCenterX,
        bottomCenterY,
        rightBottomX,
        rightBottomY,
        rightTopX,
        rightTopY,
      ] = getBubblePoints(element);

      if (element.roundness) {
        const w = element.width;
        const h = element.height;
        const r = getCornerRadius(Math.min(w, h), element);

        // const path =
        //   `M ${r} 0 L ${w - r} 0 Q ${w} 0, ${w} ${r}` +
        //   ` L ${w} ${rightBottomY - r} Q ${w} ${rightBottomY}, ${
        //     w - r
        //   } ${rightBottomY}` +
        //   `L ${bottomCenterX + r} ${bottomCenterY}` +
        //   `Q ${bottomCenterX} ${bottomCenterY}, ${cornerX} ${cornerY} ` +
        //   ` L ${cornerX} ${cornerY}` +
        //   `Q ${bottomLeftX} ${bottomLeftY}, ${r} ${bottomLeftY}` +
        //   `L ${r} ${leftBottomY} Q ${0} ${leftBottomY}, ${0} ${
        //     leftBottomY - r
        //   }` +
        //   `L ${0} ${leftTopY + r} Q ${0} ${0}, ${r} ${0}`;

        const path =
          `M ${r} 0 L ${w - r} 0 Q ${w} 0, ${w} ${r}` +
          ` L ${w} ${rightBottomY - r} Q ${w} ${rightBottomY}, ${
            w - r
          } ${rightBottomY}` +
          `L ${bottomCenterX} ${bottomCenterY}` +
          ` L ${cornerX} ${cornerY}` +
          `L ${cornerX} ${leftBottomY} Q ${0} ${leftBottomY}, ${0} ${
            leftBottomY - r
          }` +
          `L ${0} ${leftTopY + r} Q ${0} ${0}, ${r} ${0}`;
        shape = generator.path(path, generateRoughOptions(element));
      } else {
        shape = generator.polygon(
          [
            [leftTopX, leftTopY],
            [leftBottomX, leftBottomY],
            [bottomLeftX, bottomLeftY],
            [cornerX, cornerY],
            [bottomCenterX, bottomCenterY],
            [rightBottomX, rightBottomY],
            [rightTopX, rightTopY],
          ],
          generateRoughOptions(element),
        );
      }
      return shape;
    }
    case "parallelogram": {
      // let shape: ElementShapes[typeof element.type];
      const [
        leftTopX,
        leftTopY,
        rightTopX,
        rightTopY,
        rightBottomX,
        rightBottomY,
        leftBottomX,
        leftBottomY,
      ] = getParallelogramPoints(element);

      const shape: ElementShapes[typeof element.type] = generator.polygon(
        [
          [leftTopX, leftTopY],
          [rightTopX, rightTopY],
          [rightBottomX, rightBottomY],
          [leftBottomX, leftBottomY],
        ],
        generateRoughOptions(element),
      );

      return shape;
    }
    case "pentagram": {
      const [
        topX,
        topY,
        innerRightTopX,
        innerRightTopY,
        rightX,
        rightY,
        innerRightBottomX,
        innerRightBottomY,
        rightBottomX,
        rightBottomY,
        innerBottomX,
        innerBottomY,
        leftBottomX,
        leftBottomY,
        innerLeftBottomX,
        innerLeftBottomY,
        leftX,
        leftY,
        innerLeftTopX,
        innerLeftTopY,
      ] = getPentagramPoints(element);

      const shape: ElementShapes[typeof element.type] = generator.polygon(
        [
          [topX, topY],
          [innerRightTopX, innerRightTopY],
          [rightX, rightY],
          [innerRightBottomX, innerRightBottomY],
          [rightBottomX, rightBottomY],
          [innerBottomX, innerBottomY],
          [leftBottomX, leftBottomY],
          [innerLeftBottomX, innerLeftBottomY],
          [leftX, leftY],
          [innerLeftTopX, innerLeftTopY],
        ],
        generateRoughOptions(element),
      );

      return shape;
    }
    case "thickArrow": {
      const [
        leftTopX,
        leftTopY,
        leftBottomX,
        leftBottomY,
        centerBottomX,
        centerBottomY,
        cornerBottomX,
        cornerBottomY,
        rightX,
        rightY,
        cornerTopX,
        cornerTopY,
        centerTopX,
        centerTopY,
      ] = geThickArrowPoints(element);

      const shape: ElementShapes[typeof element.type] = generator.polygon(
        [
          [leftTopX, leftTopY],
          [leftBottomX, leftBottomY],
          [centerBottomX, centerBottomY],
          [cornerBottomX, cornerBottomY],
          [rightX, rightY],
          [cornerTopX, cornerTopY],
          [centerTopX, centerTopY],
        ],
        generateRoughOptions(element),
      );

      return shape;
    }
    case "line":
    case "arrow": {
      const offset = 2;
      const controlOffset = 100;
      let arrowPath = "";
      let shape: ElementShapes[typeof element.type];
      const options = generateRoughOptions(element);

      // points array can be empty in the beginning, so it is important to add
      // initial position to it
      const points = element.points.length ? element.points : [[0, 0]];

      // curve is always the first element
      // this simplifies finding the curve for an element
      if (!element.roundness) {
        if (options.fill) {
          shape = [generator.polygon(points as [number, number][], options)];
        } else {
          shape = [generator.linearPath(points as [number, number][], options)];
        }
      } else if (element.roundness.type === ROUNDNESS.ELBOW) {
        if (points.length === 2) {
          const startBindingPosition = getConnectionPosition(
            element.startBinding,
            element,
            "startConnectionDirection",
          );
          const endBindingPosition = getConnectionPosition(
            element.endBinding,
            element,
            "endConnectionDirection",
          );

          const startPoint = points[0];
          const endPoint = points[1];

          const elbowPoints: [number, number][] = [
            startPoint as [number, number],
          ];

          // Determine start direction
          let startDir = "right"; // default
          if (startBindingPosition) {
            startDir = startBindingPosition;
          } else if (!startBindingPosition && !endBindingPosition) {
            if (Math.abs(endPoint[0] - startPoint[0]) < Math.abs(endPoint[1] - startPoint[1])) {
              startDir = "bottom"; // prefer vertical start if vertical distance is greater
            }
          }

          if (startDir === "left" || startDir === "right") {
            // Horizontal start
            const midX = (startPoint[0] + endPoint[0]) / 2;
            elbowPoints.push([midX, startPoint[1]]);
            elbowPoints.push([midX, endPoint[1]]);
          } else {
            // Vertical start
            const midY = (startPoint[0] + endPoint[0]) / 2;
             // Vertical start -> midY should be y-based? No, midY should be height based.
             // If starting vertically, we go to (startX, midY)
             const midY_ = (startPoint[1] + endPoint[1]) / 2;
             elbowPoints.push([startPoint[0], midY_]);
             elbowPoints.push([endPoint[0], midY_]);
          }

          elbowPoints.push(endPoint as [number, number]);
          shape = [generator.linearPath(elbowPoints, options)];
        } else {
          // Multi-point line: stick to simple orthogonal routing between user points
          const elbowPoints: [number, number][] = [];
          points.forEach((point, i) => {
            elbowPoints.push(point as [number, number]);
            if (i < points.length - 1) {
              const nextPoint = points[i + 1];
              if (point[0] !== nextPoint[0] && point[1] !== nextPoint[1]) {
                elbowPoints.push([nextPoint[0], point[1]]);
              }
            }
          });
          shape = [generator.linearPath(elbowPoints, options)];
        }
      } else if (points.length < 3) {
        const { startBinding, endBinding } = element;
        const startBindingPosition = getConnectionPosition(
          startBinding,
          element,
          "startConnectionDirection",
        );

        let endBindingPosition = getConnectionPosition(
          endBinding,
          element,
          "endConnectionDirection",
        );

        if (!endBindingPosition) {
          const suggestedBindingElement = appState
            ?.suggestedBindings?.[0] as ExcalidrawBindableElement;
          if (suggestedBindingElement) {
            const { currentDirection } = getFocusPointForConnection(
              suggestedBindingElement,
              element,
              "end",
            );
            endBindingPosition = currentDirection;
          }
        }
        let path = "M";
        let leftOrRight = "left";
        if (points[1]) {
          leftOrRight = points[1][0] - points[0][0] > 0 ? "right" : "left";
        }
        points.forEach((point, index) => {
          let [x, y] = point;
          // 起点
          if (index === 0) {
            x -= 1;
            switch (startBindingPosition) {
              case "top":
                path += ` ${x} ${y - offset}`;
                break;
              case "right":
                path += ` ${x + offset} ${y}`;
                break;
              case "bottom":
                path += ` ${x} ${y + offset}`;
                break;
              case "left":
                path += ` ${x - offset} ${y}`;
                break;
              default:
                path += ` ${x} ${y}`;
            }
          }

          const nextPoint = points[index + 1];
          if (nextPoint) {
            const deltaX = Math.abs(nextPoint[0] - x);
            const deltaY = Math.abs(nextPoint[1] - y);

            const startControlPoint = [];
            const endControlPoint = [];

            switch (startBindingPosition) {
              case "top":
                startControlPoint[0] = x;
                startControlPoint[1] = -Math.max(deltaY / 2, controlOffset);
                break;
              case "right":
                startControlPoint[0] = Math.max(deltaX / 2, controlOffset);
                startControlPoint[1] = y;
                break;
              case "bottom":
                startControlPoint[0] = x;
                startControlPoint[1] = Math.max(deltaY / 2, controlOffset);
                break;
              case "left":
                startControlPoint[0] = -Math.max(deltaX / 2, controlOffset);
                startControlPoint[1] = y;
                break;
              default:
                startControlPoint[0] = Math.max(deltaX / 2, controlOffset);
                startControlPoint[1] = y;
            }

            switch (endBindingPosition) {
              case "top":
                endControlPoint[0] = nextPoint[0];
                endControlPoint[1] =
                  nextPoint[1] - Math.max(deltaY / 2, controlOffset);
                break;
              case "right":
                endControlPoint[0] =
                  nextPoint[0] + Math.max(deltaX / 2, controlOffset);
                endControlPoint[1] = nextPoint[1];
                break;
              case "bottom":
                endControlPoint[0] = nextPoint[0];
                endControlPoint[1] =
                  nextPoint[1] + Math.max(deltaY / 2, controlOffset);
                break;
              case "left":
                endControlPoint[0] =
                  nextPoint[0] - Math.max(deltaX / 2, controlOffset);
                endControlPoint[1] = nextPoint[1];
                break;
              default:
                if (startBindingPosition === "left") {
                  endControlPoint[0] =
                    nextPoint[0] + Math.max(deltaX / 2, controlOffset);
                  endControlPoint[1] = nextPoint[1];
                } else if (leftOrRight === "left") {
                  endControlPoint[0] =
                    nextPoint[0] + Math.max(deltaX / 2, controlOffset);
                  endControlPoint[1] = nextPoint[1];
                } else if (leftOrRight === "right") {
                  endControlPoint[0] =
                    nextPoint[0] - Math.max(deltaX / 2, controlOffset);
                  endControlPoint[1] = nextPoint[1];
                }
            }

            // 起始控制点
            path += ` C ${startControlPoint[0]} ${startControlPoint[1]},`;
            // 中止控制点
            path += ` ${endControlPoint[0]} ${endControlPoint[1]},`;
            arrowPath = path;
            switch (endBindingPosition) {
              case "top":
                path += ` ${nextPoint[0]} ${nextPoint[1] - arrowheadSize + 1}`;
                arrowPath += ` ${nextPoint[0]} ${nextPoint[1] - offset * 2}`;
                break;
              case "right":
                path += ` ${nextPoint[0] + arrowheadSize - 1} ${nextPoint[1]}`;
                arrowPath += ` ${nextPoint[0] + offset * 2} ${nextPoint[1]}`;
                break;
              case "bottom":
                path += ` ${nextPoint[0]} ${nextPoint[1] + arrowheadSize - 1}`;
                arrowPath += ` ${nextPoint[0]} ${nextPoint[1] + offset * 2}`;
                break;
              case "left":
                if (startBindingPosition === "right") {
                  path += ` ${nextPoint[0] - arrowheadSize + 1} ${
                    nextPoint[1]
                  }`;
                  arrowPath += ` ${nextPoint[0] - offset * 2} ${nextPoint[1]}`;
                } else {
                  path += ` ${nextPoint[0] - 2 * 2 + 2} ${nextPoint[1]}`;
                  arrowPath += ` ${nextPoint[0] - offset * 2 + 2} ${
                    nextPoint[1]
                  }`;
                }
                break;
              default:
                path += ` ${nextPoint[0]} ${nextPoint[1]}`;
                arrowPath += ` ${nextPoint[0]} ${nextPoint[1]}`;
            }
          }
        });

        shape = [generator.path(path, options)];
      } else {
        shape = [generator.curve(points as [number, number][], options)];
      }

      // add lines only in arrow
      if (element.type === "arrow") {
        const { startArrowhead = null, endArrowhead = "arrow" } = element;

        if (startArrowhead !== null) {
          const shapes = getArrowheadShapes(
            element,
            arrowPath ? [generator.path(arrowPath, options)] : shape,
            "start",
            startArrowhead,
            generator,
            options,
            canvasBackgroundColor,
          );
          shape.push(...shapes);
        }

        if (endArrowhead !== null) {
          if (endArrowhead === undefined) {
            // Hey, we have an old arrow here!
          }

          const shapes = getArrowheadShapes(
            element,
            arrowPath ? [generator.path(arrowPath, options)] : shape,
            "end",
            endArrowhead,
            generator,
            options,
            canvasBackgroundColor,
          );
          shape.push(...shapes);
        }
      }
      return shape;
    }
    case "freedraw":
    case "highlighter": {
      let shape: ElementShapes[typeof element.type];
      generateFreeDrawShape(element);

      if (isPathALoop(element.points)) {
        // generate rough polygon to fill freedraw shape
        const simplifiedPoints = simplify(element.points, 0.75);
        shape = generator.curve(simplifiedPoints as [number, number][], {
          ...generateRoughOptions(element),
          stroke: "none",
        });
      } else {
        shape = null;
      }
      return shape;
    }
    case "frame":
    case "magicframe":
    case "text": {
      const shape: ElementShapes[typeof element.type] = null;
      // we return (and cache) `null` to make sure we don't regenerate
      // `element.canvas` on rerenders
      return shape;
    }
    default: {
      assertNever(
        element,
        `generateElementShape(): Unimplemented type ${(element as any)?.type}`,
      );
      return null;
    }
  }
};
