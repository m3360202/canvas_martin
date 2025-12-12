import { useState } from "react";
import { ActionManager } from "../actions/manager";
import { getNonDeletedElements } from "../element";
import { ExcalidrawElement, ExcalidrawElementType } from "../element/types";
import { t } from "../i18n";
import { useDevice } from "./App";
import {
  canChangeRoundness,
  canHaveArrowheads,
  getTargetElements,
  hasBackground,
  hasStrokeStyle,
  hasStrokeWidth,
} from "../scene";
import { SHAPES } from "../shapes";
import { AppClassProperties, AppProps, UIAppState, Zoom } from "../types";
import { capitalizeString, isTransparent } from "../utils";
import Stack from "./Stack";
import { ToolButton } from "./ToolButton";
import {
  canChangeLineType,
  canChangeRoundnessByNumber,
  hasStrokeColor,
  hasTextColor,
} from "../scene/comparisons";
import { trackEvent } from "../analytics";
import { hasBoundTextElement, isTextElement } from "../element/typeChecks";
import clsx from "clsx";
import { actionToggleZenMode } from "../actions";
import { Tooltip } from "./Tooltip";
import {
  shouldAllowVerticalAlign,
  suppportsHorizontalAlign,
} from "../element/textElement";

import "./Actions.scss";
import DropdownMenu from "./dropdownMenu/DropdownMenu";
import {
  EmbedIcon,
  extraToolsIcon,
  frameToolIcon,
  mermaidLogoIcon,
  laserPointerToolIcon,
  OpenAIIcon,
  MagicIcon,
} from "./icons";
import { KEYS } from "../keys";
import { useTunnels } from "../context/tunnels";
import { Button, Divider, Dropdown, Form, InputNumber, Modal } from "antd";
import { mutateElement } from "..";

type FieldType = {
  width: number;
  height: number;
};

export const SelectedShapeActions = ({
  appState,
  elements,
  renderAction,
}: {
  appState: UIAppState;
  elements: readonly ExcalidrawElement[];
  renderAction: ActionManager["renderAction"];
}) => {
  const targetElements = getTargetElements(
    getNonDeletedElements(elements),
    appState,
  );

  const targetMindmapNode = appState.mindmap.selected.node;

  let isSingleElementBoundContainer = false;
  if (
    targetElements.length === 2 &&
    (hasBoundTextElement(targetElements[0]) ||
      hasBoundTextElement(targetElements[1]))
  ) {
    isSingleElementBoundContainer = true;
  }
  const isEditing = Boolean(appState.editingElement);
  const device = useDevice();
  const isRTL = document.documentElement.getAttribute("dir") === "rtl";

  const showFillIcons =
    (hasBackground(appState.activeTool.type) &&
      !isTransparent(appState.currentItemBackgroundColor)) ||
    targetElements.some(
      (element) =>
        hasBackground(element.type) && !isTransparent(element.backgroundColor),
    );
  const showChangeBackgroundIcons =
    hasBackground(appState.activeTool.type) ||
    targetElements.some((element) => hasBackground(element.type));

  const showTextColorIcons =
    hasTextColor(appState.activeTool.type) ||
    targetElements.some((element) => hasTextColor(element.type));

  const showTextSizeIcons = showTextColorIcons;
  const showTextFontIcons = showTextColorIcons;

  const showLinkIcon =
    targetElements.length === 1 || isSingleElementBoundContainer;

  let commonSelectedType: ExcalidrawElementType | null =
    targetElements[0]?.type || null;

  for (const element of targetElements) {
    if (element.type !== commonSelectedType) {
      commonSelectedType = null;
      break;
    }
  }

  const [customSize, setCustomSize] = useState<{ visibility: boolean }>({
    visibility: false,
  });
  const items = [
    {
      key: "16:9",
      label: "16:9",
      isActive: false,
      type: "frame",
      pageSize: [16, 9],
    },
    {
      key: "4:3",
      label: "4:3",
      isActive: false,
      type: "frame",
      pageSize: [4, 3],
    },
    {
      key: "1:1",
      label: "1:1",
      isActive: false,
      type: "frame",
      pageSize: [1, 1],
    },
    {
      key: "9:16",
      label: "9:16",
      isActive: false,
      type: "frame",
      pageSize: [9, 16],
    },
    {
      key: "A4",
      label: "A4(210*297mm)",
      isActive: false,
      type: "frame",
      pageSize: [210, 297],
    },
    {
      key: "US Letter",
      label: "US Letter(215.9*294.4mm)",
      isActive: false,
      type: "frame",
      pageSize: [215.9, 294.4],
    },

    {
      key: "Custom Size",
      label: "Custom Size",
      isActive: false,
      type: "frame",
      pageSize: null,
    },
  ];
  const onClick = ({ key }: { key: string }) => {
    const item = items.find((item) => item.key === key)!;

    const { pageSize } = item;
    if (pageSize) {
      const width = targetElements[0].width;
      const nextHeight = (width / pageSize[0]) * pageSize[1];
      mutateElement(targetElements[0], {
        height: nextHeight,
      });
      return;
    }
    setCustomSize({
      visibility: true,
    });
  };

  if (
    targetElements.length &&
    targetElements.every(
      (element) => element.type === "text" && !element.containerId,
    )
  ) {
    return (
      <div className="panelColumn">
        <legend>{"Text"}</legend>
        <div> {renderAction("changeFontFamily")}</div>
        <div>{renderAction("changeFontSize")}</div>
        <div>{renderAction("changeLineHeight")}</div>
        <div>{renderAction("changeFontColor")}</div>
        <fieldset>
          <div className="buttonList">
            {renderAction("changeTextBold")}
            {renderAction("changeTextItalic")}
            {renderAction("changeTextUnderline")}
            {renderAction("changeTextStrikeout")}
          </div>
        </fieldset>
        <div> {renderAction("changeTextAlign")}</div>

        <Divider style={{ margin: "10px 0" }} />

        <div> {renderAction("changeOpacity")}</div>

        <fieldset>
          <legend>{t("labels.layers")}</legend>
          <div className="buttonList">
            {renderAction("sendToBack")}
            {renderAction("sendBackward")}
            {renderAction("bringToFront")}
            {renderAction("bringForward")}
          </div>
        </fieldset>

        {targetElements.length > 1 && !isSingleElementBoundContainer && (
          <fieldset>
            <legend>{t("labels.align")}</legend>
            <div className="buttonList">
              {
                // swap this order for RTL so the button positions always match their action
                // (i.e. the leftmost button aligns left)
              }
              {isRTL ? (
                <>
                  {renderAction("alignRight")}
                  {renderAction("alignHorizontallyCentered")}
                  {renderAction("alignLeft")}
                </>
              ) : (
                <>
                  {renderAction("alignLeft")}
                  {renderAction("alignHorizontallyCentered")}
                  {renderAction("alignRight")}
                </>
              )}
              {targetElements.length > 2 &&
                renderAction("distributeHorizontally")}
              {/* breaks the row ˇˇ */}
              <div style={{ flexBasis: "100%", height: 0 }} />
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: ".5rem",
                  marginTop: "-0.5rem",
                }}
              >
                {renderAction("alignTop")}
                {renderAction("alignVerticallyCentered")}
                {renderAction("alignBottom")}
                {targetElements.length > 2 &&
                  renderAction("distributeVertically")}
              </div>
            </div>
          </fieldset>
        )}
        {!isEditing && targetElements.length > 0 && (
          <fieldset>
            <legend>{t("labels.actions")}</legend>
            <div className="buttonList">
              {!device.editor.isMobile && renderAction("duplicateSelection")}
              {!device.editor.isMobile &&
                renderAction("deleteSelectedElements")}
              {renderAction("group")}
              {renderAction("ungroup")}
              {showLinkIcon && renderAction("hyperlink")}
            </div>
          </fieldset>
        )}
      </div>
    );
  }

  return (
    <div className="panelColumn">
      {showTextColorIcons && (
        <>
          <div>{renderAction("changeTextColor")}</div>
          <>
            {showTextSizeIcons && renderAction("changeFontSize")}
            {showTextFontIcons && renderAction("changeFontFamily")}
          </>
          <fieldset>
            <div className="buttonList">
              {renderAction("changeTextBold")}
              {renderAction("changeTextItalic")}
              {renderAction("changeTextUnderline")}
              {renderAction("changeTextStrikeout")}
            </div>
          </fieldset>

          <> {renderAction("changeTextAlign")}</>
        </>
      )}

      <div>
        {((hasStrokeColor(appState.activeTool.type) &&
          commonSelectedType !== "image" &&
          commonSelectedType !== "frame" &&
          commonSelectedType !== "magicframe" &&
          commonSelectedType !== "mindmap" &&
          commonSelectedType !== "stickyNotes" &&
          !targetMindmapNode) ||
          targetElements.some((element) => hasStrokeColor(element.type))) &&
          renderAction("changeStrokeColor")}
      </div>
      {showChangeBackgroundIcons && (
        <div>{renderAction("changeBackgroundColor")}</div>
      )}
      {showFillIcons && renderAction("changeFillStyle")}
      {(hasStrokeWidth(appState.activeTool.type) ||
        targetElements.some((element) => hasStrokeWidth(element.type))) &&
        renderAction("changeStrokeWidth")}
      {(appState.activeTool.type === "freedraw" ||
        appState.activeTool.type === "highlighter" ||
        targetElements.some(
          (element) =>
            element.type === "freedraw" || element.type === "highlighter",
        )) &&
        renderAction("changeStrokeShape")}
      {(hasStrokeStyle(appState.activeTool.type) ||
        targetElements.some((element) => hasStrokeStyle(element.type))) && (
        <>
          {renderAction("changeStrokeStyle")}
          {renderAction("changeSloppiness")}
        </>
      )}
      {(canChangeRoundness(appState.activeTool.type) ||
        targetElements.some((element) => canChangeRoundness(element.type))) && (
        <>{renderAction("changeRoundness")}</>
      )}
      {(canChangeLineType(appState.activeTool.type) ||
        targetElements.some((element) => canChangeLineType(element.type))) && (
        <>{renderAction("changeLineType")}</>
      )}
      {(canChangeRoundnessByNumber(appState.activeTool.type) ||
        targetElements.some((element) =>
          canChangeRoundnessByNumber(element.type),
        )) && <>{renderAction("changeRoundnessByNumber")}</>}
      {(appState.activeTool.type === "text" ||
        targetElements.some(isTextElement)) && (
        <>
          {renderAction("changeFontSize")}

          {renderAction("changeFontFamily")}

          {(appState.activeTool.type === "text" ||
            suppportsHorizontalAlign(targetElements)) &&
            renderAction("changeTextAlign")}
        </>
      )}
      {shouldAllowVerticalAlign(targetElements) &&
        renderAction("changeVerticalAlign")}
      {(canHaveArrowheads(appState.activeTool.type) ||
        targetElements.some((element) => canHaveArrowheads(element.type))) && (
        <>{renderAction("changeArrowhead")}</>
      )}

      {targetMindmapNode && (
        <>
          <Divider plain style={{ margin: "0" }}>
            node
          </Divider>
          {/* {renderAction("changeLineStyle")} */}
          {renderAction("changeNodeStyle")}
        </>
      )}

      {/* 根节点 */}
      {(targetMindmapNode?.isRoot ||
        (targetElements.length === 1 &&
          (appState.activeTool.type === "mindmap" ||
            commonSelectedType === "mindmap"))) && (
        <>
          <Divider plain style={{ margin: "0" }}>
            mindmap
          </Divider>
          {renderAction("changeMindmapLayout")}
          {renderAction("changeMindmapFontFamily")}
          {renderAction("changeMindmapRootFontSize")}
          {renderAction("changeMindmapFontSize")}
          {renderAction("changeMindmapLineWidth")}
          {renderAction("changeMindmapLineStyle")}
          {renderAction("changeMindmapStyle")}
        </>
      )}

      {appState.activeTool.type !== "highlighter" &&
        commonSelectedType !== "highlighter" &&
        !targetMindmapNode &&
        renderAction("changeOpacity")}
      {targetElements.length === 1 &&
        (appState.activeTool.type === "frame" ||
          commonSelectedType === "frame") && (
          <>
            {
              <Modal
                title="Custom Size"
                open={customSize.visibility}
                width={300}
                footer={null}
                onCancel={() => {
                  setCustomSize({
                    visibility: false,
                  });
                }}
              >
                <Form
                  name="frameSize"
                  onFinish={({ width, height }) => {
                    mutateElement(targetElements[0], {
                      height,
                      width,
                    });
                    setCustomSize({
                      visibility: false,
                    });
                  }}
                  autoComplete="off"
                >
                  <Form.Item<FieldType>
                    label="W"
                    name="width"
                    rules={[
                      { required: true, message: "Please input your width!" },
                    ]}
                  >
                    <InputNumber
                      style={{ marginBottom: "5px", width: "200px" }}
                    />
                  </Form.Item>

                  <Form.Item<FieldType>
                    label="H"
                    name="height"
                    rules={[
                      { required: true, message: "Please input your height!" },
                    ]}
                  >
                    <InputNumber
                      style={{ marginBottom: "5px", width: "200px" }}
                    />
                  </Form.Item>

                  <Form.Item wrapperCol={{ offset: 16, span: 16 }}>
                    <Button type="primary" htmlType="submit">
                      Submit
                    </Button>
                  </Form.Item>
                </Form>
              </Modal>
            }
            {
              // @ts-ignore
              <Dropdown menu={{ items, onClick }} trigger={["click"]}>
                <Button type="primary">修改宽高比</Button>
              </Dropdown>
            }
            {renderAction("changeSize")}
            {renderAction("changeBackgroundImage")}
          </>
        )}
      {!targetMindmapNode && (
        <fieldset>
          <legend>{t("labels.layers")}</legend>
          <div className="buttonList">
            {renderAction("sendToBack")}
            {renderAction("sendBackward")}
            {renderAction("bringToFront")}
            {renderAction("bringForward")}
          </div>
        </fieldset>
      )}
      {targetElements.length > 1 && !isSingleElementBoundContainer && (
        <fieldset>
          <legend>{t("labels.align")}</legend>
          <div className="buttonList">
            {
              // swap this order for RTL so the button positions always match their action
              // (i.e. the leftmost button aligns left)
            }
            {isRTL ? (
              <>
                {renderAction("alignRight")}
                {renderAction("alignHorizontallyCentered")}
                {renderAction("alignLeft")}
              </>
            ) : (
              <>
                {renderAction("alignLeft")}
                {renderAction("alignHorizontallyCentered")}
                {renderAction("alignRight")}
              </>
            )}
            {targetElements.length > 2 &&
              renderAction("distributeHorizontally")}
            {/* breaks the row ˇˇ */}
            <div style={{ flexBasis: "100%", height: 0 }} />
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: ".5rem",
                marginTop: "-0.5rem",
              }}
            >
              {renderAction("alignTop")}
              {renderAction("alignVerticallyCentered")}
              {renderAction("alignBottom")}

              {targetElements.length > 2 &&
                renderAction("distributeVertically")}
            </div>
            {/* breaks the row ˇˇ */}
            <div style={{ flexBasis: "100%", height: 0 }} />
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: ".5rem",
                marginTop: "-0.5rem",
              }}
            >
              {renderAction("alignHorizontal")}
              {renderAction("alignVertical")}
              {renderAction("alignGrid")}
              {targetElements.length > 2 &&
                renderAction("distributeVertically")}
            </div>
          </div>
        </fieldset>
      )}
      {!isEditing && targetElements.length > 0 && !targetMindmapNode && (
        <fieldset>
          <legend>{t("labels.actions")}</legend>
          <div className="buttonList">
            {!device.editor.isMobile && renderAction("duplicateSelection")}
            {!device.editor.isMobile && renderAction("deleteSelectedElements")}
            {renderAction("group")}
            {renderAction("ungroup")}
            {showLinkIcon && renderAction("hyperlink")}
          </div>
        </fieldset>
      )}
      {targetElements.length === 1 &&
        (appState.activeTool.type === "embeddable" ||
          commonSelectedType === "embeddable") && (
          <>{renderAction("embedAction")}</>
        )}
    </div>
  );
};

export const ShapesSwitcher = ({
  activeTool,
  appState,
  app,
  UIOptions,
}: {
  activeTool: UIAppState["activeTool"];
  appState: UIAppState;
  app: AppClassProperties;
  UIOptions: AppProps["UIOptions"];
}) => {
  const [isExtraToolsMenuOpen, setIsExtraToolsMenuOpen] = useState(false);

  const frameToolSelected = activeTool.type === "frame";
  const laserToolSelected = activeTool.type === "laser";
  const embeddableToolSelected = activeTool.type === "embeddable";

  const { TTDDialogTriggerTunnel } = useTunnels();

  return (
    <>
      {SHAPES.map(({ value, icon, key, numericKey, fillable }, index) => {
        if (
          UIOptions.tools?.[
            value as Extract<typeof value, keyof AppProps["UIOptions"]["tools"]>
          ] === false
        ) {
          return null;
        }

        const label = t(`toolBar.${value}`);
        const letter =
          key && capitalizeString(typeof key === "string" ? key : key[0]);
        const shortcut = letter
          ? `${letter} ${t("helpDialog.or")} ${numericKey}`
          : `${numericKey}`;
        return (
          <ToolButton
            className={clsx("Shape", { fillable })}
            key={value}
            type="radio"
            icon={icon}
            checked={activeTool.type === value}
            name="editor-current-shape"
            title={`${capitalizeString(label)} — ${shortcut}`}
            keyBindingLabel={numericKey || letter}
            aria-label={capitalizeString(label)}
            aria-keyshortcuts={shortcut}
            data-testid={`toolbar-${value}`}
            onPointerDown={({ pointerType }) => {
              if (!appState.penDetected && pointerType === "pen") {
                app.togglePenMode(true);
              }
            }}
            onChange={({ pointerType }) => {
              if (appState.activeTool.type !== value) {
                trackEvent("toolbar", value, "ui");
              }
              if (value === "image") {
                app.setActiveTool({
                  type: value,
                  insertOnCanvasDirectly: pointerType !== "mouse",
                });
              } else {
                app.setActiveTool({ type: value });
              }
            }}
          />
        );
      })}
      <div className="App-toolbar__divider" />

      <DropdownMenu open={isExtraToolsMenuOpen}>
        <DropdownMenu.Trigger
          className={clsx("App-toolbar__extra-tools-trigger", {
            "App-toolbar__extra-tools-trigger--selected":
              frameToolSelected ||
              embeddableToolSelected ||
              // in collab we're already highlighting the laser button
              // outside toolbar, so let's not highlight extra-tools button
              // on top of it
              (laserToolSelected && !app.props.isCollaborating),
          })}
          onToggle={() => setIsExtraToolsMenuOpen(!isExtraToolsMenuOpen)}
          title={t("toolBar.extraTools")}
        >
          {extraToolsIcon}
        </DropdownMenu.Trigger>
        <DropdownMenu.Content
          onClickOutside={() => setIsExtraToolsMenuOpen(false)}
          onSelect={() => setIsExtraToolsMenuOpen(false)}
          className="App-toolbar__extra-tools-dropdown"
        >
          <DropdownMenu.Item
            onSelect={() => app.setActiveTool({ type: "frame" })}
            icon={frameToolIcon}
            shortcut={KEYS.F.toLocaleUpperCase()}
            data-testid="toolbar-frame"
            selected={frameToolSelected}
          >
            {t("toolBar.frame")}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => app.setActiveTool({ type: "embeddable" })}
            icon={EmbedIcon}
            data-testid="toolbar-embeddable"
            selected={embeddableToolSelected}
          >
            {t("toolBar.embeddable")}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={() => app.setActiveTool({ type: "laser" })}
            icon={laserPointerToolIcon}
            data-testid="toolbar-laser"
            selected={laserToolSelected}
            shortcut={KEYS.K.toLocaleUpperCase()}
          >
            {t("toolBar.laser")}
          </DropdownMenu.Item>
          <div style={{ margin: "6px 0", fontSize: 14, fontWeight: 600 }}>
            Generate
          </div>
          {app.props.aiEnabled !== false && <TTDDialogTriggerTunnel.Out />}
          <DropdownMenu.Item
            onSelect={() => app.setOpenDialog({ name: "ttd", tab: "mermaid" })}
            icon={mermaidLogoIcon}
            data-testid="toolbar-embeddable"
          >
            {t("toolBar.mermaidToExcalidraw")}
          </DropdownMenu.Item>
          {app.props.aiEnabled !== false && (
            <>
              <DropdownMenu.Item
                onSelect={() => app.onMagicframeToolSelect()}
                icon={MagicIcon}
                data-testid="toolbar-magicframe"
              >
                {t("toolBar.magicframe")}
                <DropdownMenu.Item.Badge>AI</DropdownMenu.Item.Badge>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={() => {
                  trackEvent("ai", "open-settings", "d2c");
                  app.setOpenDialog({
                    name: "settings",
                    source: "settings",
                    tab: "diagram-to-code",
                  });
                }}
                icon={OpenAIIcon}
                data-testid="toolbar-magicSettings"
              >
                {t("toolBar.magicSettings")}
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu>
    </>
  );
};

export const ZoomActions = ({
  renderAction,
  zoom,
}: {
  renderAction: ActionManager["renderAction"];
  zoom: Zoom;
}) => (
  <Stack.Col gap={1} className="zoom-actions">
    <Stack.Row align="center">
      {renderAction("zoomOut")}
      {renderAction("resetZoom")}
      {renderAction("zoomIn")}
    </Stack.Row>
  </Stack.Col>
);

export const UndoRedoActions = ({
  renderAction,
  className,
}: {
  renderAction: ActionManager["renderAction"];
  className?: string;
}) => (
  <div className={`undo-redo-buttons ${className}`}>
    <div className="undo-button-container">
      <Tooltip label={t("buttons.undo")}>{renderAction("undo")}</Tooltip>
    </div>
    <div className="redo-button-container">
      <Tooltip label={t("buttons.redo")}> {renderAction("redo")}</Tooltip>
    </div>
  </div>
);

export const ExitZenModeAction = ({
  actionManager,
  showExitZenModeBtn,
}: {
  actionManager: ActionManager;
  showExitZenModeBtn: boolean;
}) => (
  <button
    className={clsx("disable-zen-mode", {
      "disable-zen-mode--visible": showExitZenModeBtn,
    })}
    onClick={() => actionManager.executeAction(actionToggleZenMode)}
  >
    {t("buttons.exitZenMode")}
  </button>
);

export const FinalizeAction = ({
  renderAction,
  className,
}: {
  renderAction: ActionManager["renderAction"];
  className?: string;
}) => (
  <div className={`finalize-button ${className}`}>
    {renderAction("finalize", { size: "small" })}
  </div>
);
