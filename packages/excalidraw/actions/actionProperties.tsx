import { AppState, Primitive } from "../types";
import {
  DEFAULT_ELEMENT_BACKGROUND_COLOR_PALETTE,
  DEFAULT_ELEMENT_BACKGROUND_PICKS,
  DEFAULT_ELEMENT_STROKE_COLOR_PALETTE,
  DEFAULT_ELEMENT_STROKE_PICKS,
} from "../colors";
import { trackEvent } from "../analytics";
import { ButtonIconSelect } from "../components/ButtonIconSelect";
import { ColorPicker } from "../components/ColorPicker/ColorPicker";
import { IconPicker } from "../components/IconPicker";
// TODO barnabasmolnar/editor-redesign
// TextAlignTopIcon, TextAlignBottomIcon,TextAlignMiddleIcon,
// ArrowHead icons
import {
  ArrowheadArrowIcon,
  ArrowheadBarIcon,
  ArrowheadCircleIcon,
  ArrowheadTriangleIcon,
  ArrowheadNoneIcon,
  StrokeStyleDashedIcon,
  StrokeStyleDottedIcon,
  TextAlignTopIcon,
  TextAlignBottomIcon,
  TextAlignMiddleIcon,
  FillHachureIcon,
  FillCrossHatchIcon,
  FillSolidIcon,
  SloppinessArchitectIcon,
  SloppinessArtistIcon,
  SloppinessCartoonistIcon,
  StrokeWidthBaseIcon,
  StrokeWidthBoldIcon,
  StrokeWidthExtraBoldIcon,
  FontSizeSmallIcon,
  FontSizeMediumIcon,
  FontSizeLargeIcon,
  FontSizeExtraLargeIcon,
  EdgeSharpIcon,
  EdgeRoundIcon,
  EdgeElbowIcon,
  FreedrawIcon,
  FontFamilyNormalIcon,
  FontFamilyCodeIcon,
  TextAlignLeftIcon,
  TextAlignCenterIcon,
  TextAlignRightIcon,
  FillZigZagIcon,
  ArrowheadTriangleOutlineIcon,
  ArrowheadCircleOutlineIcon,
  ArrowheadDiamondIcon,
  ArrowheadDiamondOutlineIcon,
  ArrowheadRectangleIcon,
  ArrowheadRectangleOutlineIcon,
} from "../components/icons";
import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT,
  FONT_FAMILY,
  ROUNDNESS,
  STROKE_WIDTH,
  VERTICAL_ALIGN,
} from "../constants";
import {
  getNonDeletedElements,
  isTextElement,
  redrawTextBoundingBox,
} from "../element";
import { mutateElement, newElementWith } from "../element/mutateElement";
import {
  getBoundTextElement,
  getContainerElement,
  getDefaultLineHeight,
} from "../element/textElement";
import {
  isBoundToContainer,
  isLinearElement,
  isStickyNotesElement,
  isUsingAdaptiveRadius,
} from "../element/typeChecks";
import {
  Arrowhead,
  ExcalidrawElement,
  ExcalidrawEmbeddableElement,
  ExcalidrawLinearElement,
  ExcalidrawStickyNotesElement,
  ExcalidrawTextElement,
  FontFamilyValues,
  TextAlign,
  VerticalAlign,
} from "../element/types";
import { getLanguage, t } from "../i18n";
import { KEYS } from "../keys";
import { randomInteger } from "../random";
import {
  canHaveArrowheads,
  getCommonAttributeOfSelectedElements,
  getSelectedElements,
  getTargetElements,
  isSomeElementSelected,
} from "../scene";
import { hasStrokeColor, hasTextColor } from "../scene/comparisons";
import { arrayToMap, getShortcutKey } from "../utils";
import { register } from "./register";
import { FieldType } from "./types";
import {
  Button,
  Form,
  InputNumber,
  Modal,
  ColorPicker as AntdColorPicker,
  theme,
  ColorPickerProps,
} from "antd";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import topLeftRoundness from "../assets/top_left_roundness.svg";
import topRightRoundness from "../assets/top_right_roundness.svg";
import bottomLeftRoundness from "../assets/bottom_left_roundness.svg";
import bottomRightRoundness from "../assets/bottom_right_roundness.svg";
import {
  OFFSET,
  addMindMapControls,
  fontFamilyList,
  fontSizeList,
  lineStyleList,
  lineWidthList,
  mindMapCache,
  themeConfig,
} from "../element/mindMap";
import { generate, green, presetPalettes, red } from "@ant-design/colors";
import addIcon from "../assets/add.svg";
import { DropdownSelector } from "../components/DropdownSelector";

import {
  BoldOutlined,
  ItalicOutlined,
  StrikethroughOutlined,
  UnderlineOutlined,
} from "@ant-design/icons";
import cardLink from "../element/cardLink";
import {
  oldRange,
  QuillCache,
  StickyNoteEmitter,
} from "../components/StickyNote/StickyNote";

type Presets = Required<ColorPickerProps>["presets"][number];

const FONT_SIZE_RELATIVE_INCREASE_STEP = 0.1;

export const changeProperty = (
  elements: readonly ExcalidrawElement[],
  appState: AppState,
  callback: (element: ExcalidrawElement) => ExcalidrawElement,
  includeBoundText = false,
) => {
  const selectedElementIds = arrayToMap(
    getSelectedElements(elements, appState, {
      includeBoundTextElement: includeBoundText,
    }),
  );

  return elements.map((element) => {
    if (
      selectedElementIds.get(element.id) ||
      element.id === appState.editingElement?.id
    ) {
      return callback(element);
    }
    return element;
  });
};
const changeSize = (
  elements: readonly ExcalidrawElement[],
  currentFrameId: string,
  callback: (element: ExcalidrawElement) => ExcalidrawElement,
) => {
  return elements.map((element) => {
    if (
      element.id === currentFrameId ||
      (element.type === "image" &&
        element.isFrameBackgroundImage &&
        element.frameId === currentFrameId)
    ) {
      return callback(element);
    }
    return element;
  });
};

export const getFormValue = function <T extends Primitive>(
  elements: readonly ExcalidrawElement[],
  appState: AppState,
  getAttribute: (element: ExcalidrawElement) => T,
  isRelevantElement: true | ((element: ExcalidrawElement) => boolean),
  defaultValue: T | ((isSomeElementSelected: boolean) => T),
): T {
  const editingElement = appState.editingElement;
  const nonDeletedElements = getNonDeletedElements(elements);

  let ret: T | null = null;

  if (editingElement) {
    ret = getAttribute(editingElement);
  }

  if (!ret) {
    const hasSelection = isSomeElementSelected(nonDeletedElements, appState);

    if (hasSelection) {
      ret =
        getCommonAttributeOfSelectedElements(
          isRelevantElement === true
            ? nonDeletedElements
            : nonDeletedElements.filter((el) => isRelevantElement(el)),
          appState,
          getAttribute,
        ) ??
        (typeof defaultValue === "function"
          ? defaultValue(true)
          : defaultValue);
    } else {
      ret =
        typeof defaultValue === "function" ? defaultValue(false) : defaultValue;
    }
  }

  return ret;
};

const offsetElementAfterFontResize = (
  prevElement: ExcalidrawTextElement,
  nextElement: ExcalidrawTextElement,
) => {
  if (isBoundToContainer(nextElement)) {
    return nextElement;
  }
  const nextWidth = nextElement.width;
  const preWidthSubNextWidth = prevElement.width - nextWidth;
  const x =
    prevElement.textAlign === "left"
      ? prevElement.x
      : prevElement.x +
        preWidthSubNextWidth / (prevElement.textAlign === "center" ? 2 : 1);
  return mutateElement(
    nextElement,
    {
      x,
      // centering vertically is non-standard, but for Excalidraw I think
      // it makes sense
      y: prevElement.y + (prevElement.height - nextElement.height) / 2,
    },
    false,
  );
};

const changeFontSize = (
  elements: readonly ExcalidrawElement[],
  appState: AppState,
  getNewFontSize: (
    element: ExcalidrawTextElement | ExcalidrawStickyNotesElement,
  ) => number,
  fallbackValue?: ExcalidrawTextElement["fontSize"],
) => {
  const newFontSizes = new Set<number>();

  return {
    elements: changeProperty(
      elements,
      appState,
      (oldElement) => {
        if (isStickyNotesElement(oldElement)) {
          const newFontSize = getNewFontSize(oldElement);
          const quill = QuillCache.get(oldElement.id);

          let updated: any = {};
          if (oldElement.isActive) {
            quill.format("size", `${newFontSize}px`);
          } else {
            const length = quill.getLength();
            quill.formatText(0, length - 1, "size", `${newFontSize}px`);
            updated = { fontSize: newFontSize };
          }

          const newElement: ExcalidrawStickyNotesElement = newElementWith(
            oldElement,
            updated,
          );
          return newElement;
        }
        if (isTextElement(oldElement)) {
          const newFontSize = getNewFontSize(oldElement);
          newFontSizes.add(newFontSize);

          let newElement: ExcalidrawTextElement = newElementWith(oldElement, {
            fontSize: newFontSize,
          });
          redrawTextBoundingBox(newElement, getContainerElement(oldElement));

          newElement = offsetElementAfterFontResize(oldElement, newElement);

          return newElement;
        }

        return oldElement;
      },
      true,
    ),
    appState: {
      ...appState,
      // update state only if we've set all select text elements to
      // the same font size
      currentItemFontSize:
        newFontSizes.size === 1
          ? [...newFontSizes][0]
          : fallbackValue ?? appState.currentItemFontSize,
    },
    commitToHistory: true,
    actionType: "fontSize",
  };
};

// -----------------------------------------------------------------------------

export const actionChangeFontColor = register({
  name: "changeFontColor",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      ...(value.currentItemStrokeColor && {
        elements: changeProperty(
          elements,
          appState,
          (el) => {
            return hasStrokeColor(el.type)
              ? newElementWith(el, {
                  strokeColor: value.currentItemStrokeColor,
                })
              : el;
          },
          true,
        ),
      }),
      appState: {
        ...appState,
        ...value,
      },
      commitToHistory: !!value.currentItemStrokeColor,
      actionType: "color",
    };
  },
  PanelComponent: ({ elements, appState, updateData, appProps }) => (
    <>
      <ColorPicker
        topPicks={DEFAULT_ELEMENT_STROKE_PICKS}
        palette={DEFAULT_ELEMENT_STROKE_COLOR_PALETTE}
        type="elementStroke"
        label={t("labels.stroke")}
        color={getFormValue(
          elements,
          appState,
          (element) => element.strokeColor,
          true,
          appState.currentItemStrokeColor,
        )}
        onChange={(color) => updateData({ currentItemStrokeColor: color })}
        elements={elements}
        appState={appState}
        updateData={updateData}
      />
    </>
  ),
});

export const actionChangeStrokeColor = register({
  name: "changeStrokeColor",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      ...(value.currentItemStrokeColor && {
        elements: changeProperty(
          elements,
          appState,
          (el) => {
            return hasStrokeColor(el.type)
              ? newElementWith(el, {
                  strokeColor: value.currentItemStrokeColor,
                })
              : el;
          },
          true,
        ),
      }),
      appState: {
        ...appState,
        ...value,
      },
      commitToHistory: !!value.currentItemStrokeColor,
      actionType: "color",
    };
  },
  PanelComponent: ({ elements, appState, updateData, appProps }) => (
    <>
      <h3 aria-hidden="true">{t("labels.stroke")}</h3>
      <ColorPicker
        topPicks={DEFAULT_ELEMENT_STROKE_PICKS}
        palette={DEFAULT_ELEMENT_STROKE_COLOR_PALETTE}
        type="elementStroke"
        label={t("labels.stroke")}
        color={getFormValue(
          elements,
          appState,
          (element) => element.strokeColor,
          true,
          appState.currentItemStrokeColor,
        )}
        onChange={(color) => updateData({ currentItemStrokeColor: color })}
        elements={elements}
        appState={appState}
        updateData={updateData}
      />
    </>
  ),
});

export const actionChangeBackgroundColor = register({
  name: "changeBackgroundColor",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      ...(value.currentItemBackgroundColor && {
        elements: changeProperty(elements, appState, (el) =>
          newElementWith(el, {
            backgroundColor: value.currentItemBackgroundColor,
          }),
        ),
      }),
      appState: {
        ...appState,
        ...value,
      },
      commitToHistory: !!value.currentItemBackgroundColor,
    };
  },
  PanelComponent: ({ elements, appState, updateData, appProps }) => (
    <>
      <h3 aria-hidden="true">{t("labels.background")}</h3>
      <ColorPicker
        topPicks={DEFAULT_ELEMENT_BACKGROUND_PICKS}
        palette={DEFAULT_ELEMENT_BACKGROUND_COLOR_PALETTE}
        type="elementBackground"
        label={t("labels.background")}
        color={getFormValue(
          elements,
          appState,
          (element) => element.backgroundColor,
          true,
          appState.currentItemBackgroundColor,
        )}
        onChange={(color) => updateData({ currentItemBackgroundColor: color })}
        elements={elements}
        appState={appState}
        updateData={updateData}
      />
    </>
  ),
});

export const actionChangeFillStyle = register({
  name: "changeFillStyle",
  trackEvent: false,
  perform: (elements, appState, value, app) => {
    trackEvent(
      "element",
      "changeFillStyle",
      `${value} (${app.device.editor.isMobile ? "mobile" : "desktop"})`,
    );
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          fillStyle: value,
        }),
      ),
      appState: { ...appState, currentItemFillStyle: value },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const selectedElements = getSelectedElements(elements, appState);
    const allElementsZigZag =
      selectedElements.length > 0 &&
      selectedElements.every((el) => el.fillStyle === "zigzag");

    return (
      <fieldset style={{ display: "none" }}>
        <legend>{t("labels.fill")}</legend>
        <ButtonIconSelect
          type="button"
          options={[
            {
              value: "hachure",
              text: `${
                allElementsZigZag ? t("labels.zigzag") : t("labels.hachure")
              } (${getShortcutKey("Alt-Click")})`,
              icon: allElementsZigZag ? FillZigZagIcon : FillHachureIcon,
              active: allElementsZigZag ? true : undefined,
              testId: `fill-hachure`,
            },
            {
              value: "cross-hatch",
              text: t("labels.crossHatch"),
              icon: FillCrossHatchIcon,
              testId: `fill-cross-hatch`,
            },
            {
              value: "solid",
              text: t("labels.solid"),
              icon: FillSolidIcon,
              testId: `fill-solid`,
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) => element.fillStyle,
            (element) => element.hasOwnProperty("fillStyle"),
            (hasSelection) =>
              hasSelection ? null : appState.currentItemFillStyle,
          )}
          onClick={(value, event) => {
            const nextValue =
              event.altKey &&
              value === "hachure" &&
              selectedElements.every((el) => el.fillStyle === "hachure")
                ? "zigzag"
                : value;

            updateData(nextValue);
          }}
        />
      </fieldset>
    );
  },
});

export const actionChangeStrokeWidth = register({
  name: "changeStrokeWidth",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          strokeWidth: value,
        }),
      ),
      appState: { ...appState, currentItemStrokeWidth: value },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => (
    <fieldset>
      <legend>{t("labels.strokeWidth")}</legend>
      <ButtonIconSelect
        group="stroke-width"
        options={[
          {
            value: STROKE_WIDTH.thin,
            text: t("labels.thin"),
            icon: StrokeWidthBaseIcon,
            testId: "strokeWidth-thin",
          },
          {
            value: STROKE_WIDTH.bold,
            text: t("labels.bold"),
            icon: StrokeWidthBoldIcon,
            testId: "strokeWidth-bold",
          },
          {
            value: STROKE_WIDTH.extraBold,
            text: t("labels.extraBold"),
            icon: StrokeWidthExtraBoldIcon,
            testId: "strokeWidth-extraBold",
          },
        ]}
        value={getFormValue(
          elements,
          appState,
          (element) => element.strokeWidth,
          (element) => element.hasOwnProperty("strokeWidth"),
          (hasSelection) =>
            hasSelection ? null : appState.currentItemStrokeWidth,
        )}
        onChange={(value) => updateData(value)}
      />
    </fieldset>
  ),
});

export const actionChangeSloppiness = register({
  name: "changeSloppiness",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          seed: randomInteger(),
          roughness: value,
        }),
      ),
      appState: { ...appState, currentItemRoughness: value },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => (
    <fieldset style={{ display: "none" }}>
      <legend>{t("labels.sloppiness")}</legend>
      <ButtonIconSelect
        group="sloppiness"
        options={[
          {
            value: 0,
            text: t("labels.architect"),
            icon: SloppinessArchitectIcon,
          },
          {
            value: 1,
            text: t("labels.artist"),
            icon: SloppinessArtistIcon,
          },
          {
            value: 2,
            text: t("labels.cartoonist"),
            icon: SloppinessCartoonistIcon,
          },
        ]}
        value={getFormValue(
          elements,
          appState,
          (element) => element.roughness,
          (element) => element.hasOwnProperty("roughness"),
          (hasSelection) =>
            hasSelection ? null : appState.currentItemRoughness,
        )}
        onChange={(value) => updateData(value)}
      />
    </fieldset>
  ),
});

export const actionChangeStrokeStyle = register({
  name: "changeStrokeStyle",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          strokeStyle: value,
        }),
      ),
      appState: { ...appState, currentItemStrokeStyle: value },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => (
    <fieldset>
      <legend>{t("labels.strokeStyle")}</legend>
      <ButtonIconSelect
        group="strokeStyle"
        options={[
          {
            value: "solid",
            text: t("labels.strokeStyle_solid"),
            icon: StrokeWidthBaseIcon,
          },
          {
            value: "dashed",
            text: t("labels.strokeStyle_dashed"),
            icon: StrokeStyleDashedIcon,
          },
          {
            value: "dotted",
            text: t("labels.strokeStyle_dotted"),
            icon: StrokeStyleDottedIcon,
          },
        ]}
        value={getFormValue(
          elements,
          appState,
          (element) => element.strokeStyle,
          (element) => element.hasOwnProperty("strokeStyle"),
          (hasSelection) =>
            hasSelection ? null : appState.currentItemStrokeStyle,
        )}
        onChange={(value) => updateData(value)}
      />
    </fieldset>
  ),
});

export const actionChangeOpacity = register({
  name: "changeOpacity",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (el) =>
          newElementWith(el, {
            opacity: value,
          }),
        true,
      ),
      appState: { ...appState, currentItemOpacity: value },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => (
    <label className="control-label">
      {t("labels.opacity")}
      <input
        type="range"
        min="0"
        max="100"
        step="10"
        onChange={(event) => updateData(+event.target.value)}
        value={
          getFormValue(
            elements,
            appState,
            (element) => element.opacity,
            true,
            appState.currentItemOpacity,
          ) ?? undefined
        }
      />
    </label>
  ),
});

export const actionChangeFontSize = register({
  name: "changeFontSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return changeFontSize(elements, appState, () => value, value);
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
      icon: JSX.Element;
      testId: string;
    }[] = useMemo(() => {
      const options = [];
      for (let i = 10; i < 101; i++) {
        options.push({
          value: i,
          label: i.toString(),
          icon: FontSizeSmallIcon,
          testId: i.toString(),
        });
      }
      return options;
    }, []);

    const changeValue = useCallback(
      (data: any) => {
        if (data.id !== Object.keys(appState.selectedElementIds)[0]) {
          return;
        }
        const quill = QuillCache.get(data.id);
        const { size } = quill.getFormat(data.range);

        if (!size) {
          return;
        }
        let value = "";
        if (Array.isArray(size)) {
          value = "blend";
        } else {
          value = size.split("px")[0];
        }
        // @ts-ignore
        setValue(value);
      },
      [appState.selectedElementIds],
    );
    const [value, setValue] = useState(DEFAULT_FONT_SIZE);

    useEffect(() => {
      if (Object.keys(appState.selectedElementIds).length !== 1) {
        return;
      }
      const selectedElement = elements.find(
        (element) => element.id === Object.keys(appState.selectedElementIds)[0],
      );
      if (!isStickyNotesElement(selectedElement)) {
        return;
      }

      StickyNoteEmitter.on("selection-change", changeValue);
      return () => {
        StickyNoteEmitter.off("selection-change", changeValue);
      };
    }, [changeValue, appState.selectedElementIds, elements]);

    if (
      Object.keys(appState.selectedElementIds).length === 1 &&
      isStickyNotesElement(elements[0])
    ) {
      return (
        <fieldset>
          <DropdownSelector
            group="note-font-size"
            options={options}
            value={value}
            onChange={(value) => updateData(value)}
          />
        </fieldset>
      );
    }

    return (
      <fieldset>
        {/* <legend>{t("labels.fontSize")}</legend> */}
        <DropdownSelector
          group="font-size"
          options={options}
          value={getFormValue(
            elements,
            appState,
            (element) => {
              if (isTextElement(element)) {
                return element.fontSize;
              }
              const boundTextElement = getBoundTextElement(element);
              if (boundTextElement) {
                return boundTextElement.fontSize;
              }
              return null;
            },
            (element) =>
              isTextElement(element) || getBoundTextElement(element) !== null,
            (hasSelection) =>
              hasSelection
                ? null
                : appState.currentItemFontSize || DEFAULT_FONT_SIZE,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});

export const actionDecreaseFontSize = register({
  name: "decreaseFontSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return changeFontSize(elements, appState, (element) =>
      Math.round(
        // get previous value before relative increase (doesn't work fully
        // due to rounding and float precision issues)
        (1 / (1 + FONT_SIZE_RELATIVE_INCREASE_STEP)) * element.fontSize,
      ),
    );
  },
  keyTest: (event) => {
    return (
      event[KEYS.CTRL_OR_CMD] &&
      event.shiftKey &&
      // KEYS.COMMA needed for MacOS
      (event.key === KEYS.CHEVRON_LEFT || event.key === KEYS.COMMA)
    );
  },
});

export const actionIncreaseFontSize = register({
  name: "increaseFontSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return changeFontSize(elements, appState, (element) =>
      Math.round(element.fontSize * (1 + FONT_SIZE_RELATIVE_INCREASE_STEP)),
    );
  },
  keyTest: (event) => {
    return (
      event[KEYS.CTRL_OR_CMD] &&
      event.shiftKey &&
      // KEYS.PERIOD needed for MacOS
      (event.key === KEYS.CHEVRON_RIGHT || event.key === KEYS.PERIOD)
    );
  },
});

export const actionChangeFontFamily = register({
  name: "changeFontFamily",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const newElement: ExcalidrawStickyNotesElement = newElementWith(
              oldElement,
              {
                fontFamily: value,
              },
            );
            return newElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              {
                fontFamily: value,
                // lineHeight: getDefaultLineHeight(value),
              },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemFontFamily: value,
      },
      commitToHistory: true,
      actionType: "fontFamily",
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
      icon: JSX.Element;
      testId: string;
    }[] = [
      {
        value: FONT_FAMILY.Assistant,
        label: "Assistant",
        icon: FreedrawIcon,
        testId: "font-family-assistant",
      },
      {
        value: FONT_FAMILY.Virgil,
        label: "Virgil",
        icon: FreedrawIcon,
        testId: "font-family-virgil",
      },
      {
        value: FONT_FAMILY.Helvetica,
        label: "Helvetica",
        icon: FontFamilyNormalIcon,
        testId: "font-family-normal",
      },
      {
        value: FONT_FAMILY.Cascadia,
        label: "Cascadia",
        icon: FontFamilyCodeIcon,
        testId: "font-family-code",
      },
    ];

    return (
      <fieldset>
        {/* <legend>{t("labels.fontFamily")}</legend> */}
        <DropdownSelector<FontFamilyValues | false>
          group="font-family"
          options={options}
          value={getFormValue(
            elements,
            appState,
            (element) => {
              if (isTextElement(element) || isStickyNotesElement(element)) {
                return element.fontFamily;
              }
              const boundTextElement = getBoundTextElement(element);
              if (boundTextElement) {
                return boundTextElement.fontFamily;
              }
              return null;
            },
            (element) =>
              isTextElement(element) ||
              isStickyNotesElement(element) ||
              getBoundTextElement(element) !== null,
            (hasSelection) =>
              hasSelection
                ? null
                : appState.currentItemFontFamily || DEFAULT_FONT_FAMILY,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});
export const actionChangeLineHeight = register({
  name: "changeLineHeight",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              {
                lineHeight: value,
              },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemLineHeight: value,
      },
      commitToHistory: true,
      actionType: "lineHeight",
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
      icon: JSX.Element;
      testId: string;
    }[] = [
      {
        value: 1.25,
        label: "1.25",
        icon: FontSizeSmallIcon,
        testId: "fontSize-small",
      },
      {
        value: 1.5,
        label: "1.5",
        icon: FontSizeMediumIcon,
        testId: "fontSize-medium",
      },
      {
        value: 2,
        label: "2",
        icon: FontSizeLargeIcon,
        testId: "fontSize-large",
      },
    ];
    return (
      <fieldset>
        <legend>{"line-height"}</legend>
        <DropdownSelector
          group="line-height"
          options={options}
          value={getFormValue(
            elements,
            appState,
            (element) => {
              if (isTextElement(element)) {
                return element.lineHeight;
              }
              const boundTextElement = getBoundTextElement(element);
              if (boundTextElement) {
                return boundTextElement.lineHeight;
              }
              return null;
            },
            (element) =>
              isTextElement(element) ||
              isStickyNotesElement(element) ||
              getBoundTextElement(element) !== null,
            (hasSelection) =>
              hasSelection
                ? null
                : appState.currentItemLineHeight || DEFAULT_LINE_HEIGHT,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});

export const actionChangeTextAlign = register({
  name: "changeTextAlign",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const newElement: ExcalidrawStickyNotesElement = newElementWith(
              oldElement,
              {
                textAlign: value,
              },
            );
            return newElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { textAlign: value },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemTextAlign: value,
      },
      commitToHistory: true,
    };
  },
  keyTest: (event) => {
    const isShortKey = event[KEYS.CTRL_OR_CMD] && event.shiftKey;
    if (!isShortKey) {
      return false;
    }
    const directKeys = [
      // KEYS.L,
      // KEYS.L.toLocaleUpperCase(),
      KEYS.C,
      KEYS.C.toLocaleUpperCase(),
      KEYS.R,
      KEYS.R.toLocaleUpperCase(),
    ];

    return directKeys.includes(event.key);
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    return (
      <fieldset>
        <legend>{t("labels.textAlign")}</legend>
        <ButtonIconSelect<TextAlign | false>
          group="text-align"
          options={[
            {
              value: "left",
              text: t("labels.left"),
              icon: TextAlignLeftIcon,
              testId: "align-left",
            },
            {
              value: "center",
              text: t("labels.center"),
              icon: TextAlignCenterIcon,
              testId: "align-horizontal-center",
            },
            {
              value: "right",
              text: t("labels.right"),
              icon: TextAlignRightIcon,
              testId: "align-right",
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) => {
              if (isTextElement(element)) {
                return element.textAlign;
              }
              const boundTextElement = getBoundTextElement(element);
              if (boundTextElement) {
                return boundTextElement.textAlign;
              }
              return null;
            },
            (element) =>
              isTextElement(element) || getBoundTextElement(element) !== null,
            (hasSelection) =>
              hasSelection ? null : appState.currentItemTextAlign,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});

export const actionChangeTextBold = register({
  name: "changeTextBold",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const quill = QuillCache.get(oldElement.id);
            const range = quill.getSelection();
            if (range) {
              const format = quill.getFormat(range.index, range.length);
              quill.formatText(range.index, range.length, "bold", !format.bold);
            } else {
              const length = quill.getLength();
              const format = quill.getFormat(0, length - 1);
              quill.formatText(0, length - 1, "bold", !format.bold);
            }

            return oldElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { bold: !oldElement.bold },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemBold: !appState.currentItemBold,
      },
      commitToHistory: true,
      actionType: "bold",
    };
  },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.B,
  PanelComponent: ({ updateData, appState }) => (
    <Button
      type="dashed"
      onClick={(value) => updateData(value)}
      shape="circle"
      icon={<BoldOutlined rev={undefined} />}
    />
  ),
});

export const actionChangeTextItalic = register({
  name: "changeTextItalic",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const quill = QuillCache.get(oldElement.id);
            const range = quill.getSelection();
            if (range) {
              const format = quill.getFormat(range.index, range.length);
              quill.formatText(
                range.index,
                range.length,
                "italic",
                !format.italic,
              );
            } else {
              const length = quill.getLength();
              const format = quill.getFormat(0, length - 1);
              quill.formatText(0, length - 1, "italic", !format.italic);
            }
            return oldElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { italic: !oldElement.italic },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemItalic: !appState.currentItemItalic,
      },
      commitToHistory: true,
      actionType: "italic",
    };
  },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.L,
  PanelComponent: ({ updateData, appState }) => (
    <Button
      type="dashed"
      shape="circle"
      onClick={(value) => updateData(value)}
      icon={<ItalicOutlined rev={undefined} />}
    />
  ),
});

export const actionChangeTextUnderline = register({
  name: "changeTextUnderline",
  trackEvent: false,
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.U,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const quill = QuillCache.get(oldElement.id);
            const range = quill.getSelection();
            if (range) {
              const format = quill.getFormat(range.index, range.length);
              quill.formatText(
                range.index,
                range.length,
                "underline",
                !format.underline,
              );
            } else {
              const length = quill.getLength();
              const format = quill.getFormat(0, length - 1);
              quill.formatText(0, length - 1, "underline", !format.underline);
            }
            return oldElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { underline: !oldElement.underline },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemUnderline: !appState.currentItemUnderline,
      },
      commitToHistory: true,
      actionType: "underline",
    };
  },
  PanelComponent: ({ updateData, appState }) => (
    <Button
      type="dashed"
      shape="circle"
      onClick={(value) => updateData(value)}
      icon={<UnderlineOutlined rev={undefined} />}
    />
  ),
});

export const actionChangeTextStrikeout = register({
  name: "changeTextStrikeout",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isStickyNotesElement(oldElement)) {
            const quill = QuillCache.get(oldElement.id);
            const range = quill.getSelection();
            if (range) {
              const format = quill.getFormat(range.index, range.length);
              quill.formatText(
                range.index,
                range.length,
                "strike",
                !format.strike,
              );
            } else {
              const length = quill.getLength();
              const format = quill.getFormat(0, length - 1);
              quill.formatText(0, length - 1, "strike", !format.strike);
            }
            return oldElement;
          }
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { strikeout: !oldElement.strikeout },
            );
            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
        currentItemStrikeout: !appState.currentItemStrikeout,
      },
      commitToHistory: true,
      actionType: "strikeout",
    };
  },
  PanelComponent: ({ updateData, appState }) => (
    <Button
      type="dashed"
      shape="circle"
      onClick={(value) => updateData(value)}
      icon={<StrikethroughOutlined rev={undefined} />}
    />
  ),
});

export const actionChangeVerticalAlign = register({
  name: "changeVerticalAlign",
  trackEvent: { category: "element" },
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          if (isTextElement(oldElement)) {
            const newElement: ExcalidrawTextElement = newElementWith(
              oldElement,
              { verticalAlign: value },
            );

            redrawTextBoundingBox(newElement, getContainerElement(oldElement));
            return newElement;
          }

          return oldElement;
        },
        true,
      ),
      appState: {
        ...appState,
      },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    return (
      <fieldset>
        <ButtonIconSelect<VerticalAlign | false>
          group="text-align"
          options={[
            {
              value: VERTICAL_ALIGN.TOP,
              text: t("labels.alignTop"),
              icon: <TextAlignTopIcon theme={appState.theme} />,
              testId: "align-top",
            },
            {
              value: VERTICAL_ALIGN.MIDDLE,
              text: t("labels.centerVertically"),
              icon: <TextAlignMiddleIcon theme={appState.theme} />,
              testId: "align-middle",
            },
            {
              value: VERTICAL_ALIGN.BOTTOM,
              text: t("labels.alignBottom"),
              icon: <TextAlignBottomIcon theme={appState.theme} />,
              testId: "align-bottom",
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) => {
              if (isTextElement(element) && element.containerId) {
                return element.verticalAlign;
              }
              const boundTextElement = getBoundTextElement(element);
              if (boundTextElement) {
                return boundTextElement.verticalAlign;
              }
              return null;
            },
            (element) =>
              isTextElement(element) || getBoundTextElement(element) !== null,
            (hasSelection) => (hasSelection ? null : VERTICAL_ALIGN.MIDDLE),
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});

export const actionChangeRoundness = register({
  name: "changeRoundness",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          roundness:
            value === "round"
              ? {
                  type: isUsingAdaptiveRadius(el.type)
                    ? ROUNDNESS.ADAPTIVE_RADIUS
                    : ROUNDNESS.PROPORTIONAL_RADIUS,
                }
              : value === "elbow"
              ? { type: ROUNDNESS.ELBOW }
              : null,
        }),
      ),
      appState: {
        ...appState,
        currentItemRoundness: value,
      },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const targetElements = getTargetElements(
      getNonDeletedElements(elements),
      appState,
    );

    const hasLegacyRoundness = targetElements.some(
      (el) => el.roundness?.type === ROUNDNESS.LEGACY,
    );

    return (
      <fieldset>
        <legend>{t("labels.edges")}</legend>
        <ButtonIconSelect
          group="edges"
          options={[
            {
              value: "sharp",
              text: t("labels.sharp"),
              icon: EdgeSharpIcon,
            },
            {
              value: "round",
              text: t("labels.round"),
              icon: EdgeRoundIcon,
            },
            {
              value: "elbow",
              text: t("labels.elbow"),
              icon: EdgeElbowIcon,
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) =>
              hasLegacyRoundness
                ? null
                : element.roundness?.type === ROUNDNESS.ELBOW
                ? "elbow"
                : element.roundness
                ? "round"
                : "sharp",
            (element) => element.hasOwnProperty("roundness"),
            (hasSelection) =>
              hasSelection ? null : appState.currentItemRoundness,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});
export const actionChangeLineType = register({
  name: "changeLineType",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          roundness:
            value === "round"
              ? {
                  type: isUsingAdaptiveRadius(el.type)
                    ? ROUNDNESS.ADAPTIVE_RADIUS
                    : ROUNDNESS.PROPORTIONAL_RADIUS,
                }
              : value === "elbow"
              ? { type: ROUNDNESS.ELBOW }
              : null,
        }),
      ),
      appState: {
        ...appState,
        currentItemRoundness: value,
      },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const targetElements = getTargetElements(
      getNonDeletedElements(elements),
      appState,
    );

    const hasLegacyRoundness = targetElements.some(
      (el) => el.roundness?.type === ROUNDNESS.LEGACY,
    );

    return (
      <fieldset>
        <legend>Line type</legend>
        <ButtonIconSelect
          group="edges"
          options={[
            {
              value: "sharp",
              text: t("labels.sharp"),
              icon: EdgeSharpIcon,
            },
            {
              value: "round",
              text: t("labels.round"),
              icon: EdgeRoundIcon,
            },
            {
              value: "elbow",
              text: t("labels.elbow"),
              icon: EdgeElbowIcon,
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) =>
              hasLegacyRoundness
                ? null
                : element.roundness?.type === ROUNDNESS.ELBOW
                ? "elbow"
                : element.roundness
                ? "round"
                : "sharp",
            (element) => element.hasOwnProperty("roundness"),
            (hasSelection) =>
              hasSelection ? null : appState.currentItemRoundness,
          )}
          onChange={(value) => updateData(value)}
        />
      </fieldset>
    );
  },
});

export const actionChangeRoundnessByNumber = register({
  name: "changeRoundnessByNumber",
  trackEvent: false,
  perform: (elements, appState, { value, borderRadius }) => {
    return {
      elements: changeProperty(elements, appState, (el) =>
        newElementWith(el, {
          roundness:
            value === "round"
              ? {
                  type: isUsingAdaptiveRadius(el.type)
                    ? ROUNDNESS.ADAPTIVE_RADIUS
                    : ROUNDNESS.PROPORTIONAL_RADIUS,
                }
              : null,
          // @ts-ignore
          borderRadius,
        }),
      ),
      appState: {
        ...appState,
        currentItemRoundness: value,
      },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const targetElements = getTargetElements(
      getNonDeletedElements(elements),
      appState,
    );

    const hasLegacyRoundness = targetElements.some(
      (el) => el.roundness?.type === ROUNDNESS.LEGACY,
    );
    const [form] = Form.useForm();
    const [isModalOpen, setIsModalOpen] = useState(false);

    const edgesElements = targetElements.filter((el) =>
      ["rectangle", "roundedRectangle", "image"].includes(el.type),
    ) as unknown as (ExcalidrawElement & { borderRadius: number[] })[];

    // 获取第一个元素的borderRadius作为比较基准
    const baseBorderRadius = edgesElements[0] && edgesElements[0].borderRadius;

    // 检查所有元素的borderRadius是否与基准相等
    const areBorderRadiiEqual: boolean = edgesElements.every(
      (element) =>
        element.borderRadius &&
        element.borderRadius.toString() === baseBorderRadius.toString(),
    );

    return (
      <fieldset>
        <legend>{t("labels.edges")}</legend>

        <Modal
          title="Edges Roundness"
          open={isModalOpen}
          onOk={() => form?.submit()}
          onCancel={() => setIsModalOpen(false)}
          width={350}
        >
          <Form
            style={{ justifyContent: "space-evenly" }}
            form={form}
            name="Edges"
            onFinish={({ topLeft, topRight, bottomRight, bottomLeft }) => {
              updateData({
                value: "round",
                borderRadius: [topLeft, topRight, bottomRight, bottomLeft],
              });
              setIsModalOpen(false);
            }}
            initialValues={
              areBorderRadiiEqual && edgesElements[0]
                ? {
                    topLeft: edgesElements[0].borderRadius![0],
                    topRight: edgesElements[0].borderRadius![1],
                    bottomRight: edgesElements[0].borderRadius![2],
                    bottomLeft: edgesElements[0].borderRadius![3],
                  }
                : {}
            }
            autoComplete="off"
            size="small"
            layout="inline"
          >
            {[
              { value: "topLeft", src: topLeftRoundness },
              { value: "topRight", src: topRightRoundness },
              { value: "bottomLeft", src: bottomLeftRoundness },
              { value: "bottomRight", src: bottomRightRoundness },
            ].map((item) => {
              return (
                <Form.Item
                  key={item.value}
                  label={
                    <img
                      src={item.src}
                      alt={item.value}
                      style={{ height: "20px", width: "20px" }}
                    />
                  }
                  name={item.value}
                  style={{ marginBottom: "3px" }}
                  // rules={[{ required: true, message: "Check" }]}
                  rules={[
                    {
                      required: true,
                      message: "Check",
                    },
                    {
                      validator: async (_, value) => {
                        if (value < 0) {
                          return Promise.reject(new Error("Check"));
                        }
                      },
                    },
                  ]}
                >
                  <InputNumber />
                </Form.Item>
              );
            })}
          </Form>
        </Modal>

        <ButtonIconSelect
          options={[
            {
              value: "sharp",
              text: t("labels.sharp"),
              icon: EdgeSharpIcon,
            },
            {
              value: "round",
              text: t("labels.round"),
              icon: EdgeRoundIcon,
            },
          ]}
          value={getFormValue(
            elements,
            appState,
            (element) =>
              hasLegacyRoundness ? null : element.roundness ? "round" : "sharp",
            (element) => element.hasOwnProperty("roundness"),
            (hasSelection) =>
              hasSelection ? null : appState.currentItemRoundness,
          )}
          type="button"
          onClick={(value) => {
            if (value === "sharp") {
              setIsModalOpen(false);
              updateData({ value, borderRadius: [0, 0, 0, 0] });
              return;
            }
            setIsModalOpen(true);
          }}
        />
      </fieldset>
    );
  },
});

const getArrowheadOptions = (flip: boolean) => {
  return [
    {
      value: null,
      text: t("labels.arrowhead_none"),
      keyBinding: "q",
      icon: ArrowheadNoneIcon,
    },
    {
      value: "bar",
      text: t("labels.arrowhead_bar"),
      keyBinding: "e",
      icon: <ArrowheadBarIcon flip={flip} />,
    },
    {
      value: "arrow",
      text: t("labels.arrowhead_arrow"),
      keyBinding: "w",
      icon: <ArrowheadArrowIcon flip={flip} />,
    },
    {
      value: "triangle",
      text: t("labels.arrowhead_triangle"),
      icon: <ArrowheadTriangleIcon flip={flip} />,
      keyBinding: "t",
    },
    {
      value: "circle_outline",
      text: t("labels.arrowhead_circle_outline"),
      keyBinding: null,
      icon: <ArrowheadCircleOutlineIcon flip={flip} />,
      // showInPicker: false,
    },
    {
      value: "circle",
      text: t("labels.arrowhead_circle"),
      keyBinding: "r",
      icon: <ArrowheadCircleIcon flip={flip} />,
      // showInPicker: false,
    },
    {
      value: "dot",
      text: t("labels.arrowhead_circle"),
      keyBinding: null,
      icon: <ArrowheadCircleIcon flip={flip} />,
      showInPicker: false,
    },

    {
      value: "triangle_outline",
      text: t("labels.arrowhead_triangle_outline"),
      icon: <ArrowheadTriangleOutlineIcon flip={flip} />,
      keyBinding: null,
      showInPicker: false,
    },
    {
      value: "rectangle_outline",
      text: "Rectangle(outline)",
      icon: <ArrowheadRectangleOutlineIcon flip={flip} />,
      keyBinding: null,
      // showInPicker: false,
    },
    {
      value: "rectangle",
      text: "Rectangle",
      icon: <ArrowheadRectangleIcon flip={flip} />,
      keyBinding: null,
      // showInPicker: false,
    },
    {
      value: "diamond_outline",
      text: t("labels.arrowhead_diamond_outline"),
      icon: <ArrowheadDiamondOutlineIcon flip={flip} />,
      keyBinding: null,
      // showInPicker: false,
    },
    {
      value: "diamond",
      text: t("labels.arrowhead_diamond"),
      icon: <ArrowheadDiamondIcon flip={flip} />,
      keyBinding: null,
      // showInPicker: false,
    },
  ] as const;
};

export const actionChangeArrowhead = register({
  name: "changeArrowhead",
  trackEvent: false,
  perform: (
    elements,
    appState,
    value: { position: "start" | "end"; type: Arrowhead },
  ) => {
    return {
      elements: changeProperty(elements, appState, (el) => {
        if (isLinearElement(el)) {
          const { position, type } = value;

          if (position === "start") {
            const element: ExcalidrawLinearElement = newElementWith(el, {
              startArrowhead: type,
            });
            return element;
          } else if (position === "end") {
            const element: ExcalidrawLinearElement = newElementWith(el, {
              endArrowhead: type,
            });
            return element;
          }
        }

        return el;
      }),
      appState: {
        ...appState,
        [value.position === "start"
          ? "currentItemStartArrowhead"
          : "currentItemEndArrowhead"]: value.type,
      },
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const isRTL = getLanguage().rtl;

    return (
      <fieldset>
        <legend>{t("labels.arrowheads")}</legend>
        <div className="iconSelectList buttonList">
          <IconPicker
            label="arrowhead_start"
            options={getArrowheadOptions(!isRTL)}
            value={getFormValue<Arrowhead | null>(
              elements,
              appState,
              (element) =>
                isLinearElement(element) && canHaveArrowheads(element.type)
                  ? element.startArrowhead
                  : appState.currentItemStartArrowhead,
              true,
              appState.currentItemStartArrowhead,
            )}
            onChange={(value) => updateData({ position: "start", type: value })}
          />
          <IconPicker
            label="arrowhead_end"
            group="arrowheads"
            options={getArrowheadOptions(!!isRTL)}
            value={getFormValue<Arrowhead | null>(
              elements,
              appState,
              (element) =>
                isLinearElement(element) && canHaveArrowheads(element.type)
                  ? element.endArrowhead
                  : appState.currentItemEndArrowhead,
              true,
              appState.currentItemEndArrowhead,
            )}
            onChange={(value) => updateData({ position: "end", type: value })}
          />
        </div>
      </fieldset>
    );
  },
});

export const actionChangeSize = register({
  name: "changeSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements: changeSize(elements, value.currentFrameId, (el) =>
        newElementWith(el, {
          width: value.width,
          height: value.height,
        }),
      ),
      appState,
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const [form] = Form.useForm();
    const currentFrameId = useRef<string>();

    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const element = getFormValue(
        elements,
        appState,
        // @ts-ignore
        (element) => ({
          width: element.width,
          height: element.height,
          id: element.id,
        }),
        true,
        { width: 0, height: 0 },
      ) as unknown as ExcalidrawElement;
      currentFrameId.current = element.id;

      form.setFieldsValue({
        width: Math.round(element.width),
        height: Math.round(element.height),
      });
    }, [appState, elements, form]);

    if (!elements.length) {
      return null;
    }

    return (
      <fieldset>
        <legend>{"Size"}</legend>
        <Form
          form={form}
          name="basic"
          onFinish={({ width, height }) => {
            updateData({
              width,
              height,
              currentFrameId: currentFrameId.current,
            });
          }}
          initialValues={{
            width: 0,
            height: 0,
          }}
          autoComplete="off"
          size="small"
          layout="inline"
        >
          <Form.Item<FieldType>
            label="W"
            name="width"
            style={{ marginBottom: "3px" }}
            rules={[{ required: true, message: "Check width!" }]}
          >
            <InputNumber />
          </Form.Item>

          <Form.Item<FieldType>
            label="H "
            name="height"
            rules={[{ required: true, message: "Check height!" }]}
          >
            <InputNumber
              style={{ marginLeft: "3px" }}
              // value={height}
            />
          </Form.Item>

          <Form.Item style={{ position: "relative", top: "5px", left: "37px" }}>
            <Button type="primary" htmlType="submit">
              Change size
            </Button>
          </Form.Item>
        </Form>
      </fieldset>
    );
  },
});

export const actionChangeBackgroundImage = register({
  name: "changeBackgroundImage",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,

      appState,
      commitToHistory: true,
      actionType: value,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    return (
      <fieldset>
        <legend>{"Background image"}</legend>

        <Button
          type="primary"
          size="small"
          onClick={() => updateData("changeBackgroundImage")}
        >
          change
        </Button>

        <Button
          type="primary"
          size="small"
          onClick={() => updateData("removeBackgroundImage")}
        >
          remove
        </Button>
      </fieldset>
    );
  },
});

// mindmap整体配置
export const actionChangeMindmapLayout = register({
  name: "changeMindmapLayout",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,

      appState,
      commitToHistory: true,
      actionType: value,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;
    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    return (
      <fieldset>
        <legend>{"layout"}</legend>
        <ButtonIconSelect
          options={[
            {
              value: "mindMap",
              text: "duplex structure",
              icon: (
                <svg
                  viewBox="0 0 2027 1024"
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  p-id="1720"
                  width="200"
                  height="200"
                >
                  <path
                    d="M743.209486 461.407115v101.18577h-161.897233v-101.18577z"
                    fill="#666666"
                    p-id="1721"
                  ></path>
                  <path
                    d="M401.201581 914.213439v-75.889328h119.39921s2.529644-8.094862 2.529644-20.743083V206.418972a30.86166 30.86166 0 0 0-6.577075-21.75494H397.660079V110.29249h123.44664a88.031621 88.031621 0 0 1 78.418973 96.632411v610.150198a88.031621 88.031621 0 0 1-78.418973 96.632411z"
                    fill="#666666"
                    p-id="1722"
                  ></path>
                  <path
                    d="M721.960474 309.628458m151.778656 0l263.083004 0q151.778656 0 151.778657 151.778657l0 101.18577q0 151.778656-151.778657 151.778657l-263.083004 0q-151.778656 0-151.778656-151.778657l0-101.18577q0-151.778656 151.778656-151.778657Z"
                    fill="#666666"
                    p-id="1723"
                  ></path>
                  <path
                    d="M303.557312 318.735178H139.130435A139.130435 139.130435 0 0 1 0 179.604743v-40.474308A139.130435 139.130435 0 0 1 139.130435 0H303.557312a139.130435 139.130435 0 0 1 136.600791 139.130435v40.474308A139.130435 139.130435 0 0 1 303.557312 318.735178zM139.130435 75.889328A63.241107 63.241107 0 0 0 75.889328 139.130435v40.474308A63.241107 63.241107 0 0 0 139.130435 242.84585H303.557312a63.241107 63.241107 0 0 0 60.711463-63.241107v-40.474308A63.241107 63.241107 0 0 0 303.557312 75.889328zM303.557312 1024H139.130435A139.130435 139.130435 0 0 1 0 884.869565v-40.474308a139.130435 139.130435 0 0 1 139.130435-139.130435H303.557312a139.130435 139.130435 0 0 1 136.600791 139.130435v40.474308A139.130435 139.130435 0 0 1 303.557312 1024z m-161.897233-242.84585a63.241107 63.241107 0 0 0-65.770751 63.241107v40.474308a63.241107 63.241107 0 0 0 63.241107 63.241107H303.557312a63.241107 63.241107 0 0 0 60.711463-63.241107v-40.474308A63.241107 63.241107 0 0 0 303.557312 781.15415zM1446.450593 461.407115v101.18577h-161.897233v-101.18577z"
                    fill="#666666"
                    p-id="1724"
                  ></path>
                  <path
                    d="M1626.561265 914.213439h-119.39921a88.031621 88.031621 0 0 1-78.418972-96.632411V206.418972a88.031621 88.031621 0 0 1 78.418972-96.632411h123.446641v75.889328h-123.446641c2.529644 0 0 8.094862 0 20.743083v610.656127a30.86166 30.86166 0 0 0 6.577075 21.754941h115.351779z"
                    fill="#666666"
                    p-id="1725"
                  ></path>
                  <path
                    d="M1888.632411 318.735178h-161.897233a139.130435 139.130435 0 0 1-139.130435-139.130435v-40.474308A139.130435 139.130435 0 0 1 1726.735178 0h161.897233a139.130435 139.130435 0 0 1 139.130435 139.130435v40.474308a139.130435 139.130435 0 0 1-139.130435 139.130435z m-161.897233-242.84585a63.241107 63.241107 0 0 0-63.241107 63.241107v40.474308a63.241107 63.241107 0 0 0 63.241107 63.241107h161.897233a63.241107 63.241107 0 0 0 63.241107-63.241107v-40.474308a63.241107 63.241107 0 0 0-63.241107-63.241107zM1888.632411 1024h-161.897233a139.130435 139.130435 0 0 1-139.130435-139.130435v-40.474308a139.130435 139.130435 0 0 1 139.130435-139.130435h161.897233a139.130435 139.130435 0 0 1 139.130435 139.130435v40.474308a139.130435 139.130435 0 0 1-139.130435 139.130435z m-161.897233-242.84585a63.241107 63.241107 0 0 0-63.241107 63.241107v40.474308a63.241107 63.241107 0 0 0 63.241107 63.241107h161.897233a63.241107 63.241107 0 0 0 63.241107-63.241107v-40.474308a63.241107 63.241107 0 0 0-63.241107-63.241107z"
                    fill="#666666"
                    p-id="1726"
                  ></path>
                </svg>
              ),
            },
            {
              value: "logicalStructure",
              text: "logical structure",
              icon: (
                <svg
                  viewBox="0 0 1262 1024"
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  p-id="2710"
                  width="15"
                  height="15"
                >
                  <path
                    d="M870.85087 79.486795l0.783893-2.038123a117.427237 117.427237 0 0 1 54.323815-62.946643c15.677869-7.838934 32.453188-12.542295 50.012402-13.326189 56.283549-1.567787 112.567098-1.567787 168.850647 0l17.637602 2.35168c13.16941 3.135574 25.868484 7.838934 37.313328 14.893976 36.607824 22.73291 58.635229 64.279262 56.440327 106.609508-0.548725 11.758402-2.978795 23.516803-7.05504 34.491311-4.468193 12.542295-11.209676 24.300697-19.597336 34.491311-9.641889 11.758402-21.47868 21.949016-34.72648 29.004058-15.677869 8.622828-32.453188 12.542295-50.012401 14.110081-54.402205 1.567787-108.961188 0.783893-163.285004 0.783894-19.597336 0-38.410779-4.703361-55.656434-14.110082-25.554926-14.110082-45.465819-37.626885-54.872541-65.063156l-3.135573 0.783894c-48.601393 2.35168-97.202786-1.567787-145.80418 0.783893a105.825614 105.825614 0 0 0-30.963791 7.055041 99.005741 99.005741 0 0 0-62.711475 91.401975V470.649621h241.439179v-1.254229c4.703361-12.542295 10.974508-24.143918 19.597336-34.334533 9.406721-11.758402 21.165123-21.400291 34.491311-28.612111 15.677869-7.838934 32.139631-12.542295 49.385287-13.326188 56.440328-1.567787 112.880655-1.567787 168.53709 0l17.559213 2.35168c13.326188 3.135574 25.868484 7.838934 37.626885 14.893976 36.451045 22.73291 58.478451 64.279262 56.440327 106.609507-0.783893 11.758402-3.135574 23.516803-7.055041 34.491312a118.916635 118.916635 0 0 1-54.480594 63.495368c-15.677869 8.622828-32.139631 12.542295-49.855622 14.110082-54.480594 1.567787-108.961188 0.783893-163.363393 0.783894-19.597336 0-38.410779-4.703361-55.656434-14.110082a119.151803 119.151803 0 0 1-54.245426-64.279262H629.254912c0 73.685983-2.665238 147.371967 0.156778 220.274056a96.73245 96.73245 0 0 0 9.485111 37.626885c10.504172 21.949016 29.396004 39.978565 52.207303 48.601394 9.406721 3.919467 20.381229 6.271148 30.571844 7.05504 47.033606 2.35168 94.851106 0.783893 141.884713 0.783894 1.567787 0 3.919467 0 6.271147 0.548725l0.783894-1.802955a115.624282 115.624282 0 0 1 54.088647-62.711475c15.677869-8.38766 32.139631-12.542295 50.16918-14.110082 56.440328-1.17584 112.096762-1.17584 168.53709 0 6.271148 0.783893 11.758402 1.25423 17.245655 2.351681 13.326188 2.900406 25.868484 7.838934 36.842992 14.893975a117.740795 117.740795 0 0 1-4.703361 203.812294c-15.677869 8.622828-32.688356 12.542295-50.16918 14.110082-54.480594 1.097451-108.961188 0-163.049835 0a124.639057 124.639057 0 0 1-55.656435-14.110082c-25.868484-14.110082-45.465819-37.626885-54.87254-65.063155l-3.135574 0.783893c-48.601393 1.567787-97.202786 0.783893-145.569012 0-20.381229-0.783893-40.762459-4.703361-60.359795-12.542295a177.630253 177.630253 0 0 1-111.0777-164.304065V549.038965c-54.872541 0-109.431524 1.332619-164.147286 1.567787-4.546582 12.385516-10.974508 23.90875-19.597336 34.020975-9.406721 11.758402-21.165123 21.400291-34.491312 28.612111-15.677869 7.838934-32.531578 12.542295-50.16918 13.326188-54.088647 1.567787-108.961188 0-163.049835 0-19.597336-0.783893-38.410779-5.487254-55.656434-14.110082a120.71959 120.71959 0 0 1-61.300467-109.745081c0.783893-11.758402 3.135574-23.516803 7.055041-34.491312 4.703361-12.542295 11.758402-24.300697 19.597336-34.491311 10.190615-11.758402 21.949016-21.165123 35.275204-29.004057 15.677869-8.622828 32.453188-12.542295 50.169181-14.110082 56.440328-1.567787 112.880655-1.567787 168.772257 0 6.271148 0 11.758402 0.783893 18.029549 1.567787 13.326188 2.35168 25.868484 7.055041 37.626885 14.110082 23.516803 14.110082 40.762459 36.059098 49.620455 61.143688H550.865568c0-73.685983-0.783893-146.588073 0-220.274057L551.649461 235.481589a177.316696 177.316696 0 0 1 114.762-147.999081 178.727704 178.727704 0 0 1 56.283549-10.73934C769.963784 78.467733 817.154169 78.702901 864.422943 78.702901c2.194902 0 4.311414 0.313557 6.427927 0.783894zM982.477295 862.596341a40.60568 40.60568 0 0 0-29.474393 12.855852 41.703131 41.703131 0 0 0-7.838934 12.855853c-6.271148 17.480824 0.783893 37.391717 16.461762 47.033606a39.978565 39.978565 0 0 0 18.343106 5.487254c53.618311 1.411008 107.236623 1.411008 160.854934 0a38.410779 38.410779 0 0 0 34.804869-25.554926 39.900176 39.900176 0 0 0-16.461762-47.033606 39.978565 39.978565 0 0 0-18.343107-5.487255c-52.756028-1.411008-105.512057-0.156779-158.346475-0.156778z m0-391.94672a40.60568 40.60568 0 0 0-29.474393 12.855852 41.703131 41.703131 0 0 0-7.838934 12.855853c-6.271148 17.480824 0.783893 37.391717 16.461762 47.033606a39.978565 39.978565 0 0 0 18.343106 5.487254c53.618311 1.411008 107.236623 1.411008 160.854934 0a38.410779 38.410779 0 0 0 34.804869-25.554926 39.900176 39.900176 0 0 0-16.461762-47.033606 39.978565 39.978565 0 0 0-18.343107-5.487254C1088.067742 469.238613 1035.311713 470.649621 982.477295 470.649621z m0-391.94672a40.60568 40.60568 0 0 0-29.474393 12.855853 41.703131 41.703131 0 0 0-7.838934 12.855852c-6.271148 17.480824 0.783893 37.391717 16.461762 47.033607a39.978565 39.978565 0 0 0 18.343106 5.487254c53.618311 1.411008 107.236623 1.411008 160.854934 0a38.410779 38.410779 0 0 0 34.804869-25.554927 39.900176 39.900176 0 0 0-16.461762-47.033606 39.978565 39.978565 0 0 0-18.343107-5.487254C1088.067742 77.291893 1035.311713 78.702901 982.477295 78.702901z"
                    fill=""
                    p-id="2711"
                  ></path>
                </svg>
              ),
            },
            {
              value: "organizationStructure",
              text: "organization structure",
              icon: (
                <svg
                  viewBox="0 0 1255 1024"
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  p-id="2868"
                  width="15"
                  height="15"
                >
                  <path
                    d="M549.12728 235.88939L509.433222 235.732497a122.690724 122.690724 0 0 1-55.697195-14.120416 119.552854 119.552854 0 0 1-57.815258-74.21063 116.72877 116.72877 0 0 1 3.530104-69.817611 117.513238 117.513238 0 0 1 54.3636-62.992744c15.689351-7.844675 32.476956-12.551481 50.04903-13.335948 56.32477-1.568935 112.649539-1.568935 168.974308 0l17.65052 2.353403c13.179055 3.13787 25.887429 7.844675 37.340655 14.904883 36.634634 22.749559 58.678172 64.326338 56.481663 106.687586-0.549127 11.767013-2.980977 23.534026-7.060208 34.516572-4.471465 12.551481-11.217886 24.318494-19.611688 34.516572-9.648951 11.767013-21.494411 21.965091-34.751912 29.025299-15.689351 8.629143-32.39851 12.551481-50.04903 14.120415-15.061777 0.784468-30.202 0.784468-45.263777 0.784468V471.072759c68.719357 0 137.51716-2.353403 206.314964 0.235341 21.180624 1.333595 42.04746 5.491273 61.972936 13.335948 51.774858 20.396156 93.116297 62.914297 112.178858 115.159835 7.295548 20.396156 10.982546 41.57678 11.767013 62.757404 0.470681 40.792312 0.23534 82.369092 0 123.161404 2.039616 0 4.079231 0 6.040401 0.784467 17.572073 1.568935 34.516572 5.491273 50.049029 14.120416 13.335948 7.060208 25.102961 17.258286 34.673465 29.025299 8.472249 10.198078 15.21867 21.965091 19.768582 34.516572 3.922338 10.982546 6.27574 22.749559 6.275741 34.516572 2.353403 43.145715-20.396156 84.722495-56.481664 106.687586-11.767013 7.060208-24.318494 11.767013-37.654442 14.904883-6.27574 1.333595-11.767013 1.568935-18.042753 2.353403-28.240832 0.784468-56.481663 0-85.506962 0-19.611689-0.313787-38.43891-4.706805-55.697196-14.120416a118.297705 118.297705 0 0 1-61.816042-109.511669c0.784468-11.767013 3.13787-23.534026 7.060208-34.516572 4.706805-12.551481 11.374779-24.318494 19.611688-34.516572 9.805844-11.767013 21.651304-21.415964 34.908806-28.633065 15.689351-8.236909 32.39851-12.551481 49.970582-13.806629 1.568935 0 3.451657 0 5.491273-0.313787 0-41.106099 1.804275-82.369092 0.235341-123.632085-0.784468-12.551481-3.294764-25.102961-7.844676-36.869974a118.219259 118.219259 0 0 0-69.033144-67.464209c-13.335948-4.706805-26.907237-7.060208-40.949205-7.060208H627.574034v235.340263h6.0404c17.572073 1.333595 34.516572 5.491273 50.049029 14.120416 13.335948 7.060208 25.102961 16.866052 34.673466 28.554618 8.472249 10.198078 15.21867 21.965091 19.768582 34.516572 3.922338 10.982546 6.27574 22.749559 6.27574 34.516572 2.353403 42.753481-20.396156 84.330261-56.481663 106.687586a125.20102 125.20102 0 0 1-55.697195 16.944499c-28.240832 0.784468-56.481663 0-85.506963 0-19.611689-0.392234-38.43891-4.706805-55.697195-14.120416a118.454599 118.454599 0 0 1-61.816042-109.433222c0.784468-11.767013 3.13787-23.534026 7.060207-34.516572 4.706805-12.551481 11.374779-24.318494 19.611689-34.516572 9.805844-11.767013 21.651304-21.180624 34.908806-28.711512 15.689351-8.236909 32.39851-12.551481 49.970582-14.120416h5.883507V549.519514c-67.464209 0-134.928417-2.353403-202.392626 0.156893a119.16062 119.16062 0 0 0-44.71465 11.37478c-26.671896 12.708374-47.85252 35.301039-58.599726 62.757403-4.706805 11.923907-7.060208 24.475387-7.844675 37.262208-1.568935 41.184546-0.784468 82.525985 0 123.788978a122.376937 122.376937 0 0 1 56.481663 14.27731c13.335948 7.060208 25.102961 16.866052 34.516572 28.554618 8.629143 10.198078 15.061777 21.965091 19.611688 34.359679 3.922338 10.982546 6.27574 22.749559 7.060208 34.516572a120.258874 120.258874 0 0 1-56.481663 106.687585c-11.767013 6.903314-24.318494 11.767013-37.654442 14.591097-5.726613 1.176701-11.767013 1.725829-17.493626 2.196509-28.240832 0.784468-56.638557 0.156894-84.957835 0.156893a122.690724 122.690724 0 0 1-55.697195-14.120416c-28.240832-15.689351-49.970582-42.753481-58.050599-74.210629-3.13787-11.531673-4.314571-23.534026-3.686997-35.301039 0.784468-11.767013 3.13787-23.534026 7.060208-34.516572 4.706805-12.551481 11.296333-24.1616 19.611688-34.359679 9.727398-11.767013 21.572857-21.415964 34.830359-28.633065 15.689351-7.844675 32.163169-12.551481 49.970583-13.335948h5.334379c-0.392234-40.792312 0.627574-81.584624 1.176701-122.376937 0.784468-22.749559 5.099039-45.499117 13.492842-66.679741 21.180624-53.343793 65.346146-94.920573 119.6313-113.747794 20.003922-6.27574 41.027652-9.413611 62.36517-10.198078H549.12728v-235.340263z m-355.834477 627.1818c-12.002353 0-23.92626 0.23534-35.928614 0.235341a40.635419 40.635419 0 0 0-29.49598 12.865267 41.733673 41.733673 0 0 0-7.844675 12.865268c-6.27574 17.493626 0.784468 37.419102 16.473818 47.068053a40.007845 40.007845 0 0 0 18.356541 5.491272c27.456364 0.784468 54.912728 0.784468 82.525985 0a40.007845 40.007845 0 0 0 18.278094-5.491272c15.689351-9.648951 22.749559-29.574426 16.473819-47.068053a35.693273 35.693273 0 0 0-7.060208-11.453226 37.183762 37.183762 0 0 0-11.767013-9.570504 43.616395 43.616395 0 0 0-16.473819-4.706805 1506.334575 1506.334575 0 0 0-43.930182-0.235341z m784.467542 0c-11.923907 0-23.92626 0.23534-35.928613 0.235341a40.635419 40.635419 0 0 0-29.49598 12.865267 41.733673 41.733673 0 0 0-7.844675 12.865268c-6.27574 17.493626 0.784468 37.419102 16.473818 47.068053a40.007845 40.007845 0 0 0 18.356541 5.491272c27.456364 0.784468 54.912728 0.784468 82.525985 0a40.007845 40.007845 0 0 0 18.278094-5.491272c15.689351-9.648951 22.749559-29.574426 16.473818-47.068053a35.693273 35.693273 0 0 0-7.060208-11.453226 37.183762 37.183762 0 0 0-11.767013-9.570504 43.616395 43.616395 0 0 0-16.473818-4.706805c-12.551481-0.23534-25.887429-0.313787-38.43891-0.235341a41.890567 41.890567 0 0 1-6.27574 0zM549.676407 863.306531a40.635419 40.635419 0 0 0-29.495979 12.865267 65.424593 65.424593 0 0 0-7.844676 12.865268c-6.27574 17.493626 0.784468 37.419102 16.473819 47.068053 6.27574 3.37321 11.767013 5.099039 18.827221 5.491272 27.456364 0.784468 54.912728 0.784468 82.369092 0a42.204354 42.204354 0 0 0 18.827221-5.491272 39.929398 39.929398 0 0 0 10.198078-58.521279 37.183762 37.183762 0 0 0-11.767014-9.570504 36.791528 36.791528 0 0 0-16.473818-4.706805c-26.671896-0.627574-53.343793 0-80.015689 0z"
                    fill=""
                    p-id="2869"
                  ></path>
                </svg>
              ),
            },
          ]}
          value={null}
          type="button"
          onClick={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            currentMindMap.setLayout(value);
            const zoom = appState.zoom.value;
            addMindMapControls(node, currentMindMap, addIcon, OFFSET, zoom);
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapFontFamily = register({
  name: "changeMindmapFontFamily",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,
      appState,
      commitToHistory: true,
    };
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
    }[] = fontFamilyList.map((item) => {
      return {
        value: item.key,
        label: item.label,
      } as unknown as {
        value: FontFamilyValues;
        label: string;
      };
    });
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;
    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    const fontFamily = useMemo(() => {
      if (!elementId) {
        return;
      }
      const currentMindMap = mindMapCache.get(elementId)!;
      const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
      const fontFamily = currentThemeConfig?.root?.fontFamily || false;
      return fontFamily;
    }, [elementId]);

    if (!fontFamily) {
      return null;
    }
    return (
      <fieldset>
        <legend>font family</legend>
        <DropdownSelector<FontFamilyValues | false>
          group="font-family"
          options={options}
          value={fontFamily}
          onChange={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = {
              ...currentMindMap.getThemeConfig(undefined),
            };
            currentThemeConfig.root.fontFamily = value;
            currentThemeConfig.second.fontFamily = value;
            currentThemeConfig.node.fontFamily = value;
            currentMindMap.setThemeConfig(currentThemeConfig);

            Object.values(currentMindMap.renderer.nodeCache).forEach(
              (node: any) => {
                node.setStyle("fontFamily", value);
              },
            );
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapRootFontSize = register({
  name: "changeMindmapRootFontSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,
      appState,
      commitToHistory: true,
    };
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
    }[] = fontSizeList.map((item) => {
      return {
        value: item,
        label: `${item}`,
      } as unknown as {
        value: FontFamilyValues;
        label: string;
      };
    });
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;

    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    const fontSize = useMemo(() => {
      if (!elementId) {
        return;
      }
      const currentMindMap = mindMapCache.get(elementId)!;
      const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
      const fontSize = currentThemeConfig?.root?.fontSize || false;
      return fontSize;
    }, [elementId]);
    if (!fontSize) {
      return null;
    }
    return (
      <fieldset>
        <legend>root font size</legend>
        <DropdownSelector<FontFamilyValues | false>
          group="root-font-size"
          options={options}
          value={fontSize}
          onChange={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = {
              ...currentMindMap.getThemeConfig(undefined),
            };
            currentThemeConfig.root.fontSize = value;
            currentMindMap.setThemeConfig(currentThemeConfig);
            node.setStyle("fontSize", value);
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapFontSize = register({
  name: "changeMindmapFontSize",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,
      appState,
      commitToHistory: true,
    };
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
    }[] = fontSizeList.map((item) => {
      return {
        value: item,
        label: `${item}`,
      } as unknown as {
        value: FontFamilyValues;
        label: string;
      };
    });
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;

    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    const fontSize = useMemo(() => {
      if (!elementId) {
        return;
      }
      const currentMindMap = mindMapCache.get(elementId)!;
      const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
      const fontSize = currentThemeConfig?.node?.fontSize || false;
      return fontSize;
    }, [elementId]);
    if (!fontSize) {
      return null;
    }
    return (
      <fieldset>
        <legend>font size</legend>
        <DropdownSelector<FontFamilyValues | false>
          group="root-font-size"
          options={options}
          value={fontSize}
          onChange={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = {
              ...currentMindMap.getThemeConfig(undefined),
            };
            currentThemeConfig.second.fontSize = value;
            currentThemeConfig.node.fontSize = value;
            currentMindMap.setThemeConfig(currentThemeConfig);
            Object.values(currentMindMap.renderer.nodeCache).forEach(
              (node: any) => {
                if (!node.isRoot) {
                  node.setStyle("fontSize", value);
                }
              },
            );
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapLineWidth = register({
  name: "changeMindmapLineWidth",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,
      appState,
      commitToHistory: true,
    };
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
    }[] = lineWidthList.map((item) => {
      return {
        value: item,
        label: `${item}`,
      } as unknown as {
        value: FontFamilyValues;
        label: string;
      };
    });
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;

    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    const lineWidth = useMemo(() => {
      if (!elementId) {
        return;
      }
      const currentMindMap = mindMapCache.get(elementId)!;
      const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
      const lineWidth = currentThemeConfig?.lineWidth || 1;
      return lineWidth;
    }, [elementId]);
    if (!lineWidth) {
      return null;
    }
    return (
      <fieldset>
        <legend>line thickness</legend>
        <DropdownSelector<FontFamilyValues | false>
          group="root-font-size"
          options={options}
          value={lineWidth}
          onChange={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = {
              ...currentMindMap.getThemeConfig(undefined),
            };
            currentThemeConfig.lineWidth = value;
            currentMindMap.setThemeConfig(currentThemeConfig);
            Object.values(currentMindMap.renderer.nodeCache).forEach(
              (node: any) => {
                node.setStyle("lineWidth", value);
              },
            );
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapLineStyle = register({
  name: "changeMindmapLineStyle",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,
      appState,
      commitToHistory: true,
    };
  },

  PanelComponent: ({ elements, appState, updateData }) => {
    const options: {
      value: FontFamilyValues;
      label: string;
    }[] = lineStyleList.map((item) => {
      return {
        value: item.key,
        label: item.label,
      } as unknown as {
        value: FontFamilyValues;
        label: string;
      };
    });
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;

    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    const lineStyle = useMemo(() => {
      if (!elementId) {
        return;
      }
      const currentMindMap = mindMapCache.get(elementId)!;
      const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
      const lineStyle = currentThemeConfig?.lineStyle || "curve";
      return lineStyle;
    }, [elementId]);
    if (!lineStyle) {
      return null;
    }
    return (
      <fieldset>
        <legend>line style</legend>
        <DropdownSelector<FontFamilyValues | false>
          group="root-font-size"
          options={options}
          value={lineStyle}
          onChange={(value) => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = {
              ...currentMindMap.getThemeConfig(undefined),
            };
            currentThemeConfig.lineStyle = value;
            currentMindMap.setThemeConfig(currentThemeConfig);
            Object.values(currentMindMap.renderer.nodeCache).forEach(
              (node: any) => {
                node.setStyle("lineStyle", value);
              },
            );
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeMindmapStyle = register({
  name: "changeMindmapStyle",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return changeFontSize(elements, appState, () => value, value);
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const [elementId, setelementId] = useState("");
    const { element, node } = appState.mindmap.selected;
    useEffect(() => {
      if (!elements.length) {
        return;
      }

      const elementId = getFormValue(
        elements,
        appState,
        (element) => element.id,
        true,
        "",
      );

      setelementId(elementId || element!.id);
    }, [appState, element, elements]);
    return (
      <fieldset>
        <button
          onClick={() => {
            const currentMindMap = mindMapCache.get(elementId)!;
            const currentThemeConfig = currentMindMap.getThemeConfig(undefined);
            themeConfig.lineWidth = currentThemeConfig.lineWidth;
            themeConfig.lineStyle = currentThemeConfig.lineStyle;
            themeConfig.root = currentThemeConfig.root;
            themeConfig.second = currentThemeConfig.second;
            themeConfig.node = currentThemeConfig.node;
            currentMindMap.setThemeConfig(themeConfig);
          }}
        >
          设置为默认样式
        </button>
      </fieldset>
    );
  },
});

// mindmap-line配置
export const actionChangeLineStyle = register({
  name: "changeLineStyle",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,

      appState,
      commitToHistory: true,
      actionType: value,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const genPresets = (presets = presetPalettes) =>
      Object.entries(presets).map<Presets>(([label, colors]) => ({
        label,
        colors,
      }));
    const { token } = theme.useToken();
    const presets = genPresets({
      primary: generate(token.colorPrimary),
      red,
      green,
    });

    const { element, node } = appState.mindmap.selected;
    if (!node || !element) {
      return null;
    }

    const mindMap = mindMapCache.get(element.id);

    let lineColor = node.getStyle("lineColor");
    if (lineColor === "transparent") {
      lineColor = "rgb(255, 255, 255)";
    }

    if (!lineColor) {
      lineColor = mindMap
        ? // @ts-ignore
          mindMap.rainbowLines.getNodeColor(node)
        : "rgb(255, 255, 255)";
    }

    return (
      <fieldset>
        <legend>{"Line Style"}</legend>

        <AntdColorPicker
          showText
          disabled={node.isRoot}
          format={"rgb"}
          value={lineColor}
          presets={presets}
          onChangeComplete={(color) => {
            node.setStyle("lineColor", color.toRgbString());
            const zoom = appState.zoom.value;
            addMindMapControls(node, mindMap, addIcon, OFFSET, zoom);
          }}
        />
      </fieldset>
    );
  },
});
// mindmap-node配置
export const actionChangeNodeStyle = register({
  name: "changeNodeStyle",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      elements,

      appState,
      commitToHistory: true,
      actionType: value,
    };
  },
  PanelComponent: ({ elements, appState, updateData }) => {
    const genPresets = (presets = presetPalettes) =>
      Object.entries(presets).map<Presets>(([label, colors]) => ({
        label,
        colors,
      }));
    const { token } = theme.useToken();
    const presets = genPresets({
      primary: generate(token.colorPrimary),
      red,
      green,
    });

    const { element, node } = appState.mindmap.selected;
    if (!node || !element) {
      return null;
    }
    const mindMap = mindMapCache.get(element.id);

    let fillColor = node.getStyle("fillColor");
    if (fillColor === "transparent") {
      fillColor = "rgb(255, 255, 255)";
    }
    return (
      <fieldset>
        <legend>{"color"}</legend>

        <AntdColorPicker
          showText
          format={"rgb"}
          value={fillColor}
          presets={presets}
          onChangeComplete={(color) => {
            mindMap?.renderer.activeNodeList.forEach((node) => {
              node.setStyle("fillColor", color.toRgbString());
            });

            const zoom = appState.zoom.value;
            addMindMapControls(node, mindMap, addIcon, OFFSET, zoom);
          }}
        />
      </fieldset>
    );
  },
});
export const actionChangeTextColor = register({
  name: "changeTextColor",
  trackEvent: false,
  perform: (elements, appState, value) => {
    return {
      ...(value.currentItemStrokeColor && {
        elements: changeProperty(
          elements,
          appState,
          (el) => {
            if (isStickyNotesElement(el)) {
              const quill = QuillCache.get(el.id);
              const range = quill.getSelection();
              if (range) {
                quill.formatText(
                  range?.index,
                  range?.length,
                  "color",
                  value.currentItemStrokeColor,
                );
              } else if (value.type && oldRange?.id === el.id) {
                quill.formatText(
                  oldRange.oldRange.index,
                  oldRange.oldRange.length,
                  "color",
                  value.currentItemStrokeColor,
                );
                quill.setSelection(oldRange.oldRange);
              } else {
                const length = quill.getLength();
                quill.formatText(
                  0,
                  length - 1,
                  "color",
                  value.currentItemStrokeColor,
                );
              }

              // const newElement: ExcalidrawStickyNotesElement = newElementWith(
              //   el,
              //   {
              //     strokeColor: value,
              //   },
              // );
              // return newElement;
              return el;
            }
            return hasTextColor(el.type)
              ? newElementWith(el, {
                  strokeColor: value.currentItemStrokeColor,
                })
              : el;
          },
          true,
        ),
      }),
      appState: {
        ...appState,
        ...value,
      },
      commitToHistory: !!value.currentItemStrokeColor,
      actionType: "color",
    };
  },
  PanelComponent: ({ elements, appState, updateData, appProps }) => (
    <>
      <h3 aria-hidden="true">text</h3>
      <ColorPicker
        topPicks={DEFAULT_ELEMENT_STROKE_PICKS}
        palette={DEFAULT_ELEMENT_STROKE_COLOR_PALETTE}
        type="elementStroke"
        label={t("labels.stroke")}
        color={getFormValue(
          elements,
          appState,
          (element) => element.strokeColor,
          true,
          appState.currentItemStrokeColor,
        )}
        onChange={(color) => {
          if (typeof color === "string") {
            updateData({ currentItemStrokeColor: color });
          } else {
            // @ts-ignore
            updateData({ currentItemStrokeColor: color.color, ...color });
          }
        }}
        elements={elements}
        appState={appState}
        updateData={updateData}
      />
    </>
  ),
});

export const actionChangeEmbed = register({
  name: "embedAction",
  trackEvent: false,
  perform: (elements, appState, value) => {
    const width = value === "page" ? 840 : 375;
    const height = value === "page" ? 560 : 125;

    return {
      elements: changeProperty(
        elements,
        appState,
        (oldElement) => {
          const newElement = newElementWith(oldElement, {
            // @ts-ignore
            embedType: value,
            width,
            height,
          });
          if (value === "card") {
            setTimeout(() => {
              const node = document.getElementById(`${newElement.id}-card`)!;
              cardLink([node]);
            }, 100);
          }

          return newElement;
        },
        true,
      ),
      appState,
      commitToHistory: true,
    };
  },
  PanelComponent: ({ elements, appState, updateData, appProps }) => {
    const embedType = getFormValue(
      elements,
      appState,
      // @ts-ignore
      (element) => element.embedType,
      true,
      "",
    );

    return (
      <>
        <button
          style={{
            backgroundColor: embedType === "page" ? "deepskyblue" : "#fff",
          }}
          onClick={() => {
            updateData("page");
          }}
        >
          embed
        </button>
        <button
          style={{
            backgroundColor: embedType === "card" ? "deepskyblue" : "#fff",
          }}
          onClick={() => {
            updateData("card");
          }}
        >
          bookmark
        </button>
      </>
    );
  },
});
