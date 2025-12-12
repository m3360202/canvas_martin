import {
  ExcalidrawLinearElement,
  ExcalidrawBindableElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
  PointBinding,
  ExcalidrawElement,
} from "./types";
import { getElementAtPosition } from "../scene";
import { AppState } from "../types";
import {
  isBindableElement,
  isBindingElement,
  isLinearElement,
} from "./typeChecks";
import {
  bindingBorderTest,
  distanceToBindableElement,
  maxBindingGap,
  determineFocusDistance,
} from "./collision";
import { mutateElement } from "./mutateElement";
import Scene from "../scene/Scene";
import { LinearElementEditor } from "./linearElementEditor";
import { arrayToMap, tupleToCoors } from "../utils";
import { KEYS } from "../keys";
import { getBoundTextElement, handleBindTextResize } from "./textElement";
import { cloneDeep } from "lodash";
import { ConnectionDirection } from "./transformHandles";
import { rotate } from "../math";

export type SuggestedBinding =
  | NonDeleted<ExcalidrawBindableElement>
  | SuggestedPointBinding;

export type SuggestedPointBinding = [
  NonDeleted<ExcalidrawLinearElement>,
  "start" | "end" | "both",
  NonDeleted<ExcalidrawBindableElement>,
];

export const shouldEnableBindingForPointerEvent = (
  event: React.PointerEvent<HTMLElement>,
) => {
  return !event[KEYS.CTRL_OR_CMD];
};

export const isBindingEnabled = (appState: AppState): boolean => {
  return appState.isBindingEnabled;
};

const getNonDeletedElements = (
  scene: Scene,
  ids: readonly ExcalidrawElement["id"][],
): NonDeleted<ExcalidrawElement>[] => {
  const result: NonDeleted<ExcalidrawElement>[] = [];
  ids.forEach((id) => {
    const element = scene.getNonDeletedElement(id);
    if (element != null) {
      result.push(element);
    }
  });
  return result;
};

export const bindOrUnbindLinearElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startBindingElement: ExcalidrawBindableElement | null | "keep",
  endBindingElement: ExcalidrawBindableElement | null | "keep",
): void => {
  const boundToElementIds: Set<ExcalidrawBindableElement["id"]> = new Set();
  const unboundFromElementIds: Set<ExcalidrawBindableElement["id"]> = new Set();
  bindOrUnbindLinearElementEdge(
    linearElement,
    startBindingElement,
    endBindingElement,
    "start",
    boundToElementIds,
    unboundFromElementIds,
  );
  bindOrUnbindLinearElementEdge(
    linearElement,
    endBindingElement,
    startBindingElement,
    "end",
    boundToElementIds,
    unboundFromElementIds,
  );

  const onlyUnbound = Array.from(unboundFromElementIds).filter(
    (id) => !boundToElementIds.has(id),
  );

  getNonDeletedElements(Scene.getScene(linearElement)!, onlyUnbound).forEach(
    (element) => {
      mutateElement(element, {
        boundElements: element.boundElements?.filter(
          (element) =>
            element.type !== "arrow" || element.id !== linearElement.id,
        ),
      });
    },
  );
};

const bindOrUnbindLinearElementEdge = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  bindableElement: ExcalidrawBindableElement | null | "keep",
  otherEdgeBindableElement: ExcalidrawBindableElement | null | "keep",
  startOrEnd: "start" | "end",
  // Is mutated
  boundToElementIds: Set<ExcalidrawBindableElement["id"]>,
  // Is mutated
  unboundFromElementIds: Set<ExcalidrawBindableElement["id"]>,
): void => {
  if (bindableElement !== "keep") {
    if (bindableElement != null) {
      // Don't bind if we're trying to bind or are already bound to the same
      // element on the other edge already ("start" edge takes precedence).
      if (
        otherEdgeBindableElement == null ||
        (otherEdgeBindableElement === "keep"
          ? !isLinearElementSimpleAndAlreadyBoundOnOppositeEdge(
              linearElement,
              bindableElement,
              startOrEnd,
            )
          : startOrEnd === "start" ||
            otherEdgeBindableElement.id !== bindableElement.id)
      ) {
        bindLinearElement(linearElement, bindableElement, startOrEnd);
        boundToElementIds.add(bindableElement.id);
      }
    } else {
      const unbound = unbindLinearElement(linearElement, startOrEnd);
      if (unbound != null) {
        unboundFromElementIds.add(unbound);
      }
    }
  }
};

export const bindOrUnbindSelectedElements = (
  elements: NonDeleted<ExcalidrawElement>[],
): void => {
  elements.forEach((element) => {
    if (isBindingElement(element)) {
      bindOrUnbindLinearElement(
        element,
        getElligibleElementForBindingElement(element, "start"),
        getElligibleElementForBindingElement(element, "end"),
      );
    } else if (isBindableElement(element)) {
      maybeBindBindableElement(element);
    }
  });
};

const maybeBindBindableElement = (
  bindableElement: NonDeleted<ExcalidrawBindableElement>,
): void => {
  getElligibleElementsForBindableElementAndWhere(bindableElement).forEach(
    ([linearElement, where]) =>
      bindOrUnbindLinearElement(
        linearElement,
        where === "end" ? "keep" : bindableElement,
        where === "start" ? "keep" : bindableElement,
      ),
  );
};

export const maybeBindLinearElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  appState: AppState,
  scene: Scene,
  pointerCoords: { x: number; y: number },
): void => {
  if (appState.startBoundElement != null) {
    bindLinearElement(linearElement, appState.startBoundElement, "start");
  }
  const hoveredElement = getHoveredElementForBinding(pointerCoords, scene);
  if (
    hoveredElement != null &&
    !isLinearElementSimpleAndAlreadyBoundOnOppositeEdge(
      linearElement,
      hoveredElement,
      "end",
    )
  ) {
    bindLinearElement(linearElement, hoveredElement, "end");
  }
};

// 绑定线的元素
export const bindLinearElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  hoveredElement: ExcalidrawBindableElement,
  startOrEnd: "start" | "end",
): void => {
  const { focusPointAbs, connectionDirection } = getFocusPointForConnection(
    hoveredElement,
    linearElement,
    startOrEnd,
  );

  mutateElement(hoveredElement, {
    [startOrEnd === "start"
      ? "startConnectionDirection"
      : "endConnectionDirection"]: connectionDirection,
  });
  const points = cloneDeep(linearElement.points) as [number, number][];
  if (startOrEnd === "end") {
    points[points.length - 1] = [
      focusPointAbs[0] - linearElement.x,
      focusPointAbs[1] - linearElement.y,
    ];

    mutateElement(linearElement, {
      endBinding: {
        elementId: hoveredElement.id,
        ...calculateFocusAndGap(linearElement, hoveredElement, startOrEnd),
      } as PointBinding,
      points,
    });
  } else {
    mutateElement(linearElement, {
      startBinding: {
        elementId: hoveredElement.id,
        ...calculateFocusAndGap(linearElement, hoveredElement, startOrEnd),
      } as PointBinding,
      x: focusPointAbs[0],
      y: focusPointAbs[1],
      // points,
    });
  }

  const boundElementsMap = arrayToMap(hoveredElement.boundElements || []);
  if (!boundElementsMap.has(linearElement.id)) {
    mutateElement(hoveredElement, {
      boundElements: (hoveredElement.boundElements || []).concat({
        id: linearElement.id,
        type: "arrow",
      }),
    });
  }
};

// Don't bind both ends of a simple segment
const isLinearElementSimpleAndAlreadyBoundOnOppositeEdge = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  bindableElement: ExcalidrawBindableElement,
  startOrEnd: "start" | "end",
): boolean => {
  const otherBinding =
    linearElement[startOrEnd === "start" ? "endBinding" : "startBinding"];
  return isLinearElementSimpleAndAlreadyBound(
    linearElement,
    otherBinding?.elementId,
    bindableElement,
  );
};

export const isLinearElementSimpleAndAlreadyBound = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  alreadyBoundToId: ExcalidrawBindableElement["id"] | undefined,
  bindableElement: ExcalidrawBindableElement,
): boolean => {
  return (
    alreadyBoundToId === bindableElement.id && linearElement.points.length < 3
  );
};

export const unbindLinearElements = (
  elements: NonDeleted<ExcalidrawElement>[],
): void => {
  elements.forEach((element) => {
    if (isBindingElement(element)) {
      bindOrUnbindLinearElement(element, null, null);
    }
  });
};

const unbindLinearElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: "start" | "end",
): ExcalidrawBindableElement["id"] | null => {
  const field = startOrEnd === "start" ? "startBinding" : "endBinding";
  const binding = linearElement[field];
  if (binding == null) {
    return null;
  }

  const bindingElement = Scene.getScene(linearElement)?.getElement(
    binding.elementId,
  ) as ExcalidrawBindableElement | null;

  if (bindingElement) {
    const connDirection =
      bindingElement[
        startOrEnd === "start"
          ? "startConnectionDirection"
          : "endConnectionDirection"
      ] || {};

    delete connDirection[linearElement.id];

    const updatedConnectionDirection = {
      [startOrEnd === "start"
        ? "startConnectionDirection"
        : "endConnectionDirection"]: connDirection,
    };
    mutateElement(bindingElement, updatedConnectionDirection);
  }

  mutateElement(linearElement, { [field]: null });
  return binding.elementId;
};

export const getHoveredElementForBinding = (
  pointerCoords: {
    x: number;
    y: number;
  },
  scene: Scene,
): NonDeleted<ExcalidrawBindableElement> | null => {
  const hoveredElement = getElementAtPosition(
    scene.getNonDeletedElements(),
    (element) =>
      isBindableElement(element, false) &&
      bindingBorderTest(element, pointerCoords),
  );
  return hoveredElement as NonDeleted<ExcalidrawBindableElement> | null;
};

const calculateFocusAndGap = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  hoveredElement: ExcalidrawBindableElement,
  startOrEnd: "start" | "end",
): { focus: number; gap: number } => {
  const direction = startOrEnd === "start" ? -1 : 1;
  const edgePointIndex = direction === -1 ? 0 : linearElement.points.length - 1;
  const adjacentPointIndex = edgePointIndex - direction;
  const edgePoint = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    linearElement,
    edgePointIndex,
  );
  const adjacentPoint = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    linearElement,
    adjacentPointIndex,
  );
  return {
    focus: determineFocusDistance(hoveredElement, adjacentPoint, edgePoint),
    gap: Math.max(1, distanceToBindableElement(hoveredElement, edgePoint)),
  };
};

// Supports translating, rotating and scaling `changedElement` with bound
// linear elements.
// Because scaling involves moving the focus points as well, it is
// done before the `changedElement` is updated, and the `newSize` is passed
// in explicitly.
export const updateBoundElements = (
  changedElement: NonDeletedExcalidrawElement,
  options?: {
    simultaneouslyUpdated?: readonly ExcalidrawElement[];
    newSize?: { width: number; height: number };
  },
) => {
  const boundLinearElements = (changedElement.boundElements ?? []).filter(
    (el) => el.type === "arrow",
  );
  if (boundLinearElements.length === 0) {
    return;
  }
  const { newSize, simultaneouslyUpdated } = options ?? {};
  const simultaneouslyUpdatedElementIds = getSimultaneouslyUpdatedElementIds(
    simultaneouslyUpdated,
  );

  getNonDeletedElements(
    Scene.getScene(changedElement)!,
    boundLinearElements.map((el) => el.id),
  ).forEach((element) => {
    if (!isLinearElement(element)) {
      return;
    }

    const bindableElement = changedElement as ExcalidrawBindableElement;
    // In case the boundElements are stale
    if (!doesNeedUpdate(element, bindableElement)) {
      return;
    }
    const startBinding = maybeCalculateNewGapWhenScaling(
      bindableElement,
      element.startBinding,
      newSize,
    );
    const endBinding = maybeCalculateNewGapWhenScaling(
      bindableElement,
      element.endBinding,
      newSize,
    );
    // `linearElement` is being moved/scaled already, just update the binding
    if (simultaneouslyUpdatedElementIds.has(element.id)) {
      mutateElement(element, { startBinding, endBinding });
      return;
    }
    updateBoundPoint(
      element,
      "start",
      startBinding,
      changedElement as ExcalidrawBindableElement,
    );
    updateBoundPoint(
      element,
      "end",
      endBinding,
      changedElement as ExcalidrawBindableElement,
    );
    const boundText = getBoundTextElement(element);
    if (boundText) {
      handleBindTextResize(element, false);
    }
  });
};

const doesNeedUpdate = (
  boundElement: NonDeleted<ExcalidrawLinearElement>,
  changedElement: ExcalidrawBindableElement,
) => {
  return (
    boundElement.startBinding?.elementId === changedElement.id ||
    boundElement.endBinding?.elementId === changedElement.id
  );
};

const getSimultaneouslyUpdatedElementIds = (
  simultaneouslyUpdated: readonly ExcalidrawElement[] | undefined,
): Set<ExcalidrawElement["id"]> => {
  return new Set((simultaneouslyUpdated || []).map((element) => element.id));
};

/**
 * 更新绑定的边界点。
 * 此函数用于当一个绑定的元素（例如，线段的一端）发生变化时，更新与之绑定的另一个元素（如矩形）的边界点，
 * 以保持它们之间的绑定关系。
 *
 * @param linearElement 非删除状态的Excalidraw线性元素，即线段或直线。
 * @param startOrEnd 指定更新线段的起始点或结束点，值为"start"或"end"。
 * @param binding 表示绑定关系的对象，可能为null或undefined，包含绑定的元素id和焦点位置等信息。
 * @param changedElement 发生变化的Excalidraw可绑定元素。
 * @returns void 无返回值。
 */

const updateBoundPoint = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: "start" | "end",
  binding: PointBinding | null | undefined,
  changedElement: ExcalidrawBindableElement,
): void => {
  if (
    !binding ||
    (binding.elementId !== changedElement.id && linearElement.points.length > 2)
  ) {
    return;
  }

  const bindingElement = Scene.getScene(linearElement)?.getElement(
    binding.elementId,
  ) as ExcalidrawBindableElement | null;
  if (!bindingElement) {
    return;
  }

  const direction = startOrEnd === "start" ? -1 : 1;
  const edgePointIndex = direction === -1 ? 0 : linearElement.points.length - 1;

  let focusPointAbsolute = getFocusPointAbsolute(
    bindingElement,
    linearElement.id,
  );

  if (!focusPointAbsolute) {
    const { focusPointAbs, connectionDirection } = getFocusPointForConnection(
      bindingElement,
      linearElement,
      startOrEnd,
    );

    focusPointAbsolute = focusPointAbs;

    const updatedConnectionDirection = {
      [startOrEnd === "start"
        ? "startConnectionDirection"
        : "endConnectionDirection"]: connectionDirection,
    };
    mutateElement(bindingElement, updatedConnectionDirection);
  }

  const newEdgePoint = focusPointAbsolute;

  LinearElementEditor.movePoints(
    linearElement,
    [
      {
        index: edgePointIndex,
        point: LinearElementEditor.pointFromAbsoluteCoords(
          linearElement,
          newEdgePoint,
        ),
      },
    ],
    { [startOrEnd === "start" ? "startBinding" : "endBinding"]: binding },
  );
};
export const getFocusPointForConnection = (
  bindingElement: ExcalidrawBindableElement,
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: string,
) => {
  const { x, y, width, height } = bindingElement;
  const centerX = x + width / 2;
  const centerY = y + height / 2;

  const { x: lineX, y: lineY, points, id: lineId } = linearElement;
  const lastPoint = points[points.length - 1];
  const lastPointAbsX = lastPoint[0] + lineX;
  const lastPointAbsY = lastPoint[1] + lineY;

  const firstPoint = points[0];
  const firstPointAbsX = firstPoint[0] + lineX;
  const firstPointAbsY = firstPoint[1] + lineY;

  let pointAbsX = startOrEnd === "start" ? firstPointAbsX : lastPointAbsX;
  let pointAbsY = startOrEnd === "start" ? firstPointAbsY : lastPointAbsY;

  const [pointerX, pointerY] = rotate(
    pointAbsX,
    pointAbsY,
    centerX,
    centerY,
    -bindingElement.angle,
  );
  pointAbsX = pointerX;
  pointAbsY = pointerY;
  // 获取连接方向，默认为空对象
  const connDirection =
    bindingElement[
      startOrEnd === "start"
        ? "startConnectionDirection"
        : "endConnectionDirection"
    ] || {};

  // 初始化焦点坐标
  let focusPointAbs: [number, number] = [centerX, centerY];
  let direction: ConnectionDirection = "";

  // 根据线性元素的最后一个点和绑定元素的边界确定焦点坐标和方向
  if (pointAbsY <= y) {
    focusPointAbs = [centerX, y];
    direction = "top";
  } else if (pointAbsX >= x + width) {
    focusPointAbs = [x + width, centerY];
    direction = "right";
  } else if (pointAbsY >= y + height) {
    focusPointAbs = [centerX, y + height];
    direction = "bottom";
  } else if (pointAbsX <= x) {
    focusPointAbs = [x, centerY];
    direction = "left";
  }
  focusPointAbs = rotate(
    focusPointAbs[0],
    focusPointAbs[1],
    centerX,
    centerY,
    bindingElement.angle,
  );
  // 更新连接方向
  connDirection[lineId] = direction;

  return {
    focusPointAbs,
    connectionDirection: connDirection,
    currentDirection: direction,
  };
};

const getFocusPointAbsolute = (
  bindingElement: ExcalidrawBindableElement,
  linearElementId: string,
): readonly [number, number] | undefined => {
  const connectionDirection =
    bindingElement.startConnectionDirection?.[linearElementId] ||
    bindingElement.endConnectionDirection?.[linearElementId];

  const centerX = bindingElement.x + bindingElement.width / 2;
  const centerY = bindingElement.y + bindingElement.height / 2;
  if (!connectionDirection) {
    return undefined;
  }

  switch (connectionDirection) {
    case "top":
      return rotate(
        bindingElement.x + bindingElement.width / 2,
        bindingElement.y,
        centerX,
        centerY,
        bindingElement.angle,
      );

    case "right":
      return rotate(
        bindingElement.x + bindingElement.width,
        bindingElement.y + bindingElement.height / 2,
        centerX,
        centerY,
        bindingElement.angle,
      );

    case "bottom":
      return rotate(
        bindingElement.x + bindingElement.width / 2,
        bindingElement.y + bindingElement.height,
        centerX,
        centerY,
        bindingElement.angle,
      );

    case "left":
      return rotate(
        bindingElement.x,
        bindingElement.y + bindingElement.height / 2,
        centerX,
        centerY,
        bindingElement.angle,
      );

    default:
      return undefined;
  }
};
const maybeCalculateNewGapWhenScaling = (
  changedElement: ExcalidrawBindableElement,
  currentBinding: PointBinding | null | undefined,
  newSize: { width: number; height: number } | undefined,
): PointBinding | null | undefined => {
  if (currentBinding == null || newSize == null) {
    return currentBinding;
  }
  const { gap, focus, elementId } = currentBinding;
  const { width: newWidth, height: newHeight } = newSize;
  const { width, height } = changedElement;
  const newGap = Math.max(
    1,
    Math.min(
      maxBindingGap(changedElement, newWidth, newHeight),
      gap * (newWidth < newHeight ? newWidth / width : newHeight / height),
    ),
  );
  return { elementId, gap: newGap, focus };
};

// TODO: this is a bottleneck, optimise
export const getEligibleElementsForBinding = (
  elements: NonDeleted<ExcalidrawElement>[],
): SuggestedBinding[] => {
  const includedElementIds = new Set(elements.map(({ id }) => id));
  return elements.flatMap((element) =>
    isBindingElement(element, false)
      ? (getElligibleElementsForBindingElement(
          element as NonDeleted<ExcalidrawLinearElement>,
        ).filter(
          (element) => !includedElementIds.has(element.id),
        ) as SuggestedBinding[])
      : isBindableElement(element, false)
      ? getElligibleElementsForBindableElementAndWhere(element).filter(
          (binding) => !includedElementIds.has(binding[0].id),
        )
      : [],
  );
};

const getElligibleElementsForBindingElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
): NonDeleted<ExcalidrawBindableElement>[] => {
  return [
    getElligibleElementForBindingElement(linearElement, "start"),
    getElligibleElementForBindingElement(linearElement, "end"),
  ].filter(
    (element): element is NonDeleted<ExcalidrawBindableElement> =>
      element != null,
  );
};

const getElligibleElementForBindingElement = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: "start" | "end",
): NonDeleted<ExcalidrawBindableElement> | null => {
  return getHoveredElementForBinding(
    getLinearElementEdgeCoors(linearElement, startOrEnd),
    Scene.getScene(linearElement)!,
  );
};

const getLinearElementEdgeCoors = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: "start" | "end",
): { x: number; y: number } => {
  const index = startOrEnd === "start" ? 0 : -1;
  return tupleToCoors(
    LinearElementEditor.getPointAtIndexGlobalCoordinates(linearElement, index),
  );
};

const getElligibleElementsForBindableElementAndWhere = (
  bindableElement: NonDeleted<ExcalidrawBindableElement>,
): SuggestedPointBinding[] => {
  return Scene.getScene(bindableElement)!
    .getNonDeletedElements()
    .map((element) => {
      if (!isBindingElement(element, false)) {
        return null;
      }
      const canBindStart = isLinearElementEligibleForNewBindingByBindable(
        element,
        "start",
        bindableElement,
      );
      const canBindEnd = isLinearElementEligibleForNewBindingByBindable(
        element,
        "end",
        bindableElement,
      );
      if (!canBindStart && !canBindEnd) {
        return null;
      }
      return [
        element,
        canBindStart && canBindEnd ? "both" : canBindStart ? "start" : "end",
        bindableElement,
      ];
    })
    .filter((maybeElement) => maybeElement != null) as SuggestedPointBinding[];
};

const isLinearElementEligibleForNewBindingByBindable = (
  linearElement: NonDeleted<ExcalidrawLinearElement>,
  startOrEnd: "start" | "end",
  bindableElement: NonDeleted<ExcalidrawBindableElement>,
): boolean => {
  const existingBinding =
    linearElement[startOrEnd === "start" ? "startBinding" : "endBinding"];
  return (
    existingBinding == null &&
    !isLinearElementSimpleAndAlreadyBoundOnOppositeEdge(
      linearElement,
      bindableElement,
      startOrEnd,
    ) &&
    bindingBorderTest(
      bindableElement,
      getLinearElementEdgeCoors(linearElement, startOrEnd),
    )
  );
};

// We need to:
// 1: Update elements not selected to point to duplicated elements
// 2: Update duplicated elements to point to other duplicated elements
export const fixBindingsAfterDuplication = (
  sceneElements: readonly ExcalidrawElement[],
  oldElements: readonly ExcalidrawElement[],
  oldIdToDuplicatedId: Map<ExcalidrawElement["id"], ExcalidrawElement["id"]>,
  // There are three copying mechanisms: Copy-paste, duplication and alt-drag.
  // Only when alt-dragging the new "duplicates" act as the "old", while
  // the "old" elements act as the "new copy" - essentially working reverse
  // to the other two.
  duplicatesServeAsOld?: "duplicatesServeAsOld" | undefined,
): void => {
  // First collect all the binding/bindable elements, so we only update
  // each once, regardless of whether they were duplicated or not.
  const allBoundElementIds: Set<ExcalidrawElement["id"]> = new Set();
  const allBindableElementIds: Set<ExcalidrawElement["id"]> = new Set();
  const shouldReverseRoles = duplicatesServeAsOld === "duplicatesServeAsOld";
  oldElements.forEach((oldElement) => {
    const { boundElements } = oldElement;
    if (boundElements != null && boundElements.length > 0) {
      boundElements.forEach((boundElement) => {
        if (shouldReverseRoles && !oldIdToDuplicatedId.has(boundElement.id)) {
          allBoundElementIds.add(boundElement.id);
        }
      });
      allBindableElementIds.add(oldIdToDuplicatedId.get(oldElement.id)!);
    }
    if (isBindingElement(oldElement)) {
      if (oldElement.startBinding != null) {
        const { elementId } = oldElement.startBinding;
        if (shouldReverseRoles && !oldIdToDuplicatedId.has(elementId)) {
          allBindableElementIds.add(elementId);
        }
      }
      if (oldElement.endBinding != null) {
        const { elementId } = oldElement.endBinding;
        if (shouldReverseRoles && !oldIdToDuplicatedId.has(elementId)) {
          allBindableElementIds.add(elementId);
        }
      }
      if (oldElement.startBinding != null || oldElement.endBinding != null) {
        allBoundElementIds.add(oldIdToDuplicatedId.get(oldElement.id)!);
      }
    }
  });

  // Update the linear elements
  (
    sceneElements.filter(({ id }) =>
      allBoundElementIds.has(id),
    ) as ExcalidrawLinearElement[]
  ).forEach((element) => {
    const { startBinding, endBinding } = element;
    mutateElement(element, {
      startBinding: newBindingAfterDuplication(
        startBinding,
        oldIdToDuplicatedId,
      ),
      endBinding: newBindingAfterDuplication(endBinding, oldIdToDuplicatedId),
    });
  });

  // Update the bindable shapes
  sceneElements
    .filter(({ id }) => allBindableElementIds.has(id))
    .forEach((bindableElement) => {
      const { boundElements } = bindableElement;
      if (boundElements != null && boundElements.length > 0) {
        mutateElement(bindableElement, {
          boundElements: boundElements.map((boundElement) =>
            oldIdToDuplicatedId.has(boundElement.id)
              ? {
                  id: oldIdToDuplicatedId.get(boundElement.id)!,
                  type: boundElement.type,
                }
              : boundElement,
          ),
        });
      }
    });
};

const newBindingAfterDuplication = (
  binding: PointBinding | null,
  oldIdToDuplicatedId: Map<ExcalidrawElement["id"], ExcalidrawElement["id"]>,
): PointBinding | null => {
  if (binding == null) {
    return null;
  }
  const { elementId, focus, gap } = binding;
  return {
    focus,
    gap,
    elementId: oldIdToDuplicatedId.get(elementId) ?? elementId,
  };
};

export const fixBindingsAfterDeletion = (
  sceneElements: readonly ExcalidrawElement[],
  deletedElements: readonly ExcalidrawElement[],
): void => {
  const deletedElementIds = new Set(
    deletedElements.map((element) => element.id),
  );
  // non-deleted which bindings need to be updated
  const affectedElements: Set<ExcalidrawElement["id"]> = new Set();
  deletedElements.forEach((deletedElement) => {
    if (isBindableElement(deletedElement)) {
      deletedElement.boundElements?.forEach((element) => {
        if (!deletedElementIds.has(element.id)) {
          affectedElements.add(element.id);
        }
      });
    } else if (isBindingElement(deletedElement)) {
      if (deletedElement.startBinding) {
        affectedElements.add(deletedElement.startBinding.elementId);
      }
      if (deletedElement.endBinding) {
        affectedElements.add(deletedElement.endBinding.elementId);
      }
    }
  });
  sceneElements
    .filter(({ id }) => affectedElements.has(id))
    .forEach((element) => {
      if (isBindableElement(element)) {
        mutateElement(element, {
          boundElements: newBoundElementsAfterDeletion(
            element.boundElements,
            deletedElementIds,
          ),
        });
      } else if (isBindingElement(element)) {
        mutateElement(element, {
          startBinding: newBindingAfterDeletion(
            element.startBinding,
            deletedElementIds,
          ),
          endBinding: newBindingAfterDeletion(
            element.endBinding,
            deletedElementIds,
          ),
        });
      }
    });
};

const newBindingAfterDeletion = (
  binding: PointBinding | null,
  deletedElementIds: Set<ExcalidrawElement["id"]>,
): PointBinding | null => {
  if (binding == null || deletedElementIds.has(binding.elementId)) {
    return null;
  }
  return binding;
};

const newBoundElementsAfterDeletion = (
  boundElements: ExcalidrawElement["boundElements"],
  deletedElementIds: Set<ExcalidrawElement["id"]>,
) => {
  if (!boundElements) {
    return null;
  }
  return boundElements.filter((ele) => !deletedElementIds.has(ele.id));
};

const getBindingDirection = (
  element: ExcalidrawElement,
  sceneCoords: {
    x: number;
    y: number;
  },
  suggestedBindings: ExcalidrawElement[],
  hoveredDirection?: "top" | "right" | "bottom" | "left" | null,
) => {
  let direction: ConnectionDirection = "";
  const { x, y, width, height } = element;
  const { x: pointerX, y: pointerY } = sceneCoords;
  // @ts-ignore
  const isVertical = ["top", "bottom"].includes(hoveredDirection);

  if (!suggestedBindings.length) {
    if (!isVertical) {
      if (pointerX >= x + width) {
        direction = "right";
      } else if (pointerX <= x) {
        direction = "left";
      } else if (pointerY >= y + height) {
        direction = "bottom";
      } else if (pointerY <= y) {
        direction = "top";
      }
      return direction;
    }
    if (pointerY >= y + height) {
      direction = "bottom";
    } else if (pointerY <= y) {
      direction = "top";
    } else if (pointerX >= x + width) {
      direction = "right";
    } else if (pointerX <= x) {
      direction = "left";
    }
    return direction;
  }
  const { x: suggestedElementX, width: suggestedElementWidth } =
    suggestedBindings[0];
  if (!isVertical) {
    if (pointerX >= x + width && suggestedElementX > x + width) {
      direction = "right";
    } else if (pointerX <= x && x > suggestedElementX + suggestedElementWidth) {
      direction = "left";
    } else if (pointerY >= y + height) {
      direction = "bottom";
    } else if (pointerY <= y) {
      direction = "top";
    }
    return direction;
  }
  if (pointerY >= y + height) {
    direction = "bottom";
  } else if (pointerY <= y) {
    direction = "top";
  } else if (pointerX >= x + width && suggestedElementX > x + width) {
    direction = "right";
  } else if (pointerX <= x && x > suggestedElementX + suggestedElementWidth) {
    direction = "left";
  }

  return direction;
};
export const updateBindingStartDirection = ({
  startBindingElement,
  lineElement,
  sceneCoords,
  suggestedBindings,
  hoveredDirection,
}: {
  startBindingElement: ExcalidrawElement;
  lineElement: ExcalidrawElement;
  sceneCoords: {
    x: number;
    y: number;
  };
  suggestedBindings: ExcalidrawElement[];
  hoveredDirection?: "top" | "right" | "bottom" | "left" | null;
}): {
  direction: ConnectionDirection;
  startBindingElement?: ExcalidrawElement;
} => {
  if (startBindingElement.startConnectionState?.[lineElement.id]) {
    return {
      startBindingElement,
      direction:
        startBindingElement.startConnectionDirection?.[lineElement.id] || "",
    };
  }
  const direction = getBindingDirection(
    startBindingElement,
    sceneCoords,
    suggestedBindings,
    hoveredDirection,
  );

  if (!direction) {
    return { direction: "" };
  }
  mutateElement(startBindingElement, {
    startConnectionDirection: {
      ...startBindingElement.startConnectionDirection,
      [lineElement.id]: direction,
    },
  });
  return { startBindingElement, direction };
};

export function updatedraggingElementPoint(
  startBindingElement: ExcalidrawElement,
  direction: ConnectionDirection,
  draggingElement: ExcalidrawElement,
  points: readonly (readonly [number, number])[],
  pointSceneCoords: { x: number; y: number },
) {
  if (!direction) {
    return;
  }
  const { x, y, width, height, angle } = startBindingElement;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  let rotatedCoords = [0, 0];

  switch (direction) {
    case "right":
      rotatedCoords = rotate(x + width, centerY, centerX, centerY, angle);
      break;
    case "bottom":
      rotatedCoords = rotate(centerX, y + height, centerX, centerY, angle);
      break;
    case "left":
      rotatedCoords = rotate(x, centerY, centerX, centerY, angle);
      break;
    case "top":
      rotatedCoords = rotate(centerX, y, centerX, centerY, angle);
      break;
  }

  mutateElement(draggingElement, {
    x: rotatedCoords[0],
    y: rotatedCoords[1],
    // @ts-ignore
    points: [
      ...points.slice(0, -1),
      [
        pointSceneCoords.x - rotatedCoords[0],
        pointSceneCoords.y - rotatedCoords[1],
      ],
    ],
  });
}

const getEndBindingDirection = {
  left: "right",
  right: "left",
  top: "bottom",
  bottom: "top",
};
export const updateBindingEndDirection = ({
  startBindingElement,
  lineElement,
  sceneCoords,
  endBindingElement,
  startDirection,
}: {
  startBindingElement: ExcalidrawElement;
  lineElement: ExcalidrawElement;
  sceneCoords: {
    x: number;
    y: number;
  };
  endBindingElement: ExcalidrawElement;
  startDirection?: ConnectionDirection;
}) => {
  if (!startDirection || !endBindingElement) {
    return;
  }
  const endDirection = getEndBindingDirection[startDirection] as
    | "top"
    | "right"
    | "bottom"
    | "left";

  mutateElement(endBindingElement, {
    endConnectionDirection: {
      ...endBindingElement.endConnectionDirection,
      [lineElement.id]: endDirection,
    },
  });
};
