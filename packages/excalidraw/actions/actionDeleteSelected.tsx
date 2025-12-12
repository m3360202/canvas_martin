import { getSelectedElements, isSomeElementSelected } from "../scene";
import { KEYS } from "../keys";
import { ToolButton } from "../components/ToolButton";
import { t } from "../i18n";
import { register } from "./register";
import { getNonDeletedElements } from "../element";
import { ExcalidrawElement } from "../element/types";
import { AppState } from "../types";
import { mutateElement, newElementWith } from "../element/mutateElement";
import { getElementsInGroup } from "../groups";
import { LinearElementEditor } from "../element/linearElementEditor";
import { fixBindingsAfterDeletion } from "../element/binding";
import {
  isBoundToContainer,
  isFrameLikeElement,
  isLinearElementType,
} from "../element/typeChecks";
import { updateActiveTool } from "../utils";
import { TrashIcon } from "../components/icons";
import { mindMapCache } from "../element/mindMap";

const deleteSelectedElements = (
  elements: readonly ExcalidrawElement[],
  appState: AppState,
) => {
  const framesToBeDeleted = new Set(
    getSelectedElements(
      elements.filter((el) => isFrameLikeElement(el)),
      appState,
    ).map((el) => el.id),
  );

  const filterSelectedElementIds = elements
    .filter((el) => appState.selectedElementIds[el.id])
    .reduce((prev, el) => {
      const boundElements = el.boundElements || [];
      const boundElementIds = boundElements.map(
        (boundElement) => boundElement.id,
      );
      prev.push(el.id, ...boundElementIds);
      return prev;
    }, [] as string[]);

  return {
    elements: elements.map((el) => {
      if (filterSelectedElementIds.includes(el.id)) {
        return newElementWith(el, { isDeleted: true });
      }

      if (el.frameId && framesToBeDeleted.has(el.frameId)) {
        return newElementWith(el, { frameId: null });
      }

      if (
        isBoundToContainer(el) &&
        appState.selectedElementIds[el.containerId]
      ) {
        return newElementWith(el, { isDeleted: true });
      }
      return el;
    }),
    appState: {
      ...appState,
      selectedElementIds: {},
      selectedGroupIds: {},
    },
  };
};

const handleGroupEditingState = (
  appState: AppState,
  elements: readonly ExcalidrawElement[],
): AppState => {
  if (appState.editingGroupId) {
    const siblingElements = getElementsInGroup(
      getNonDeletedElements(elements),
      appState.editingGroupId!,
    );
    if (siblingElements.length) {
      return {
        ...appState,
        selectedElementIds: { [siblingElements[0].id]: true },
      };
    }
  }
  return appState;
};

export const actionDeleteSelected = register({
  name: "deleteSelectedElements",
  trackEvent: { category: "element", action: "delete" },
  perform: (elements, appState) => {
    mindMapCache.forEach((mindmap) => {
      mindmap.execCommand("REMOVE_NODE");
    });
    const toolbar = document.getElementById(
      `excalidraw__mindmap__outer__toolbar`,
    )!;

    setTimeout(() => {
      toolbar.style.display = "none";
    }, 210);
    if (appState.editingLinearElement) {
      const {
        elementId,
        selectedPointsIndices,
        startBindingElement,
        endBindingElement,
      } = appState.editingLinearElement;
      const element = LinearElementEditor.getElement(elementId);
      if (!element) {
        return false;
      }
      // case: no point selected → do nothing, as deleting the whole element
      // is most likely a mistake, where you wanted to delete a specific point
      // but failed to select it (or you thought it's selected, while it was
      // only in a hover state)
      if (selectedPointsIndices == null) {
        return false;
      }

      // case: deleting last remaining point
      if (element.points.length < 2) {
        const nextElements = elements.map((el) => {
          if (el.id === element.id) {
            return newElementWith(el, { isDeleted: true });
          }
          return el;
        });
        const nextAppState = handleGroupEditingState(appState, nextElements);

        return {
          elements: nextElements,
          appState: {
            ...nextAppState,
            editingLinearElement: null,
          },
          commitToHistory: false,
        };
      }

      // We cannot do this inside `movePoint` because it is also called
      // when deleting the uncommitted point (which hasn't caused any binding)
      const binding = {
        startBindingElement: selectedPointsIndices?.includes(0)
          ? null
          : startBindingElement,
        endBindingElement: selectedPointsIndices?.includes(
          element.points.length - 1,
        )
          ? null
          : endBindingElement,
      };

      LinearElementEditor.deletePoints(element, selectedPointsIndices);

      return {
        elements,
        appState: {
          ...appState,
          editingLinearElement: {
            ...appState.editingLinearElement,
            ...binding,
            selectedPointsIndices:
              selectedPointsIndices?.[0] > 0
                ? [selectedPointsIndices[0] - 1]
                : [0],
          },
        },
        commitToHistory: true,
      };
    }
    let { elements: nextElements, appState: nextAppState } =
      deleteSelectedElements(elements, appState);

    // 删除元素后，找到绑定的线和箭头，将他们也删除
    const deletedElements = elements.filter(
      ({ id }) => appState.selectedElementIds[id],
    );
    fixBindingsAfterDeletion(nextElements, deletedElements);

    nextAppState = handleGroupEditingState(nextAppState, nextElements);

    deletedElements.forEach((element) => {
      const { boundElements } = element;
      if (!boundElements) {
        return;
      }
      const boundIsLinearElements = boundElements.filter((boundedElement) =>
        isLinearElementType(boundedElement.type),
      );

      boundIsLinearElements.forEach((item) => {
        const currentElement = nextElements.find((iten) => iten.id === item.id);
        if (currentElement) {
          mutateElement(currentElement, {
            isDeleted: true,
          });
          const { boundElements } = currentElement;
          if (!boundElements) {
            return;
          }
          boundElements.forEach((item) => {
            const currentElement = nextElements.find(
              (iten) => iten.id === item.id,
            );
            if (currentElement) {
              mutateElement(currentElement, {
                isDeleted: true,
              });
            }
          });
        }
      });
    });

    return {
      elements: nextElements,
      appState: {
        ...nextAppState,
        activeTool: updateActiveTool(appState, { type: "selection" }),
        multiElement: null,
        activeEmbeddable: null,
      },
      commitToHistory: isSomeElementSelected(
        getNonDeletedElements(elements),
        appState,
      ),
    };
  },
  contextItemLabel: "labels.delete",
  keyTest: (event, appState, elements) => {
    if (appState.activeMindMap?.state === "hover") {
      return false;
    }
    return (
      (event.key === KEYS.BACKSPACE || event.key === KEYS.DELETE) &&
      !event[KEYS.CTRL_OR_CMD]
    );
  },

  PanelComponent: ({ elements, appState, updateData }) => (
    <ToolButton
      type="button"
      icon={TrashIcon}
      title={t("labels.delete")}
      aria-label={t("labels.delete")}
      onClick={() => updateData(null)}
      visible={isSomeElementSelected(getNonDeletedElements(elements), appState)}
    />
  ),
});
