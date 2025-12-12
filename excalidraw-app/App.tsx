import { useEffect, useState, useRef, useMemo } from "react";
import {
  DisplayMode,
  ExcalidrawInitialDataState,
  PageSizeValues,
} from "../packages/excalidraw/types";
import "./App.scss";
import "./css/Leftmenu.scss";
import "../packages/excalidraw/components/ColorPicker/ColorPicker.scss";

import { resolvablePromise, MenuItem, getItem } from "./utils";
import { ResolvablePromise } from "../packages/excalidraw/utils";
import MyExcalidraw from "./components/MyExcalidraw";
import {
  message,
  Layout,
  Button,
  Input,
  Dropdown,
  Popover,
  ColorPicker,
  theme,
  Popconfirm,
  Modal,
  Form,
  InputNumber,
} from "antd";
import { Header } from "antd/es/layout/layout";
import { Content } from "antd/lib/layout/layout";
import { PlusOutlined, MinusOutlined } from "@ant-design/icons";
import { Color } from "antd/es/color-picker";
import { APP_WEB } from "./electron_interactive";
import PageSize from "./components/PageSize";
import { FieldType } from "@excalidraw/excalidraw/actions/types";

import { ColorPicker as DrawColorPicker } from "../packages/excalidraw/components/ColorPicker/ColorPicker";
import {
  DEFAULT_ELEMENT_STROKE_COLOR_PALETTE,
  DEFAULT_ELEMENT_STROKE_PICKS,
} from "../packages/excalidraw/colors";

let fs: any = null;
let ipcRenderer: any = null;
if (!APP_WEB) {
  fs = window.require("fs");
  ipcRenderer = window.require("electron").ipcRenderer;
  // @ts-ignore
  window.ipcRenderer = ipcRenderer;
}

let currentSelectNode: any = null;
let excalidrawRef: MyExcalidraw;

export default function App() {
  const appRef = useRef<any>(null);
  const leftMenuRef = useRef<any>(null);
  const pageSizeRef = useRef<any>(null);
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  // const [excalidrawRef,setExcalidrawRef] = useState(null);
  // const [leftMenuRef,setLeftMenuRef] = useState(null);
  const [title, setTitle] = useState("Page名称");
  const { token } = theme.useToken();

  //工具栏菜单
  const ARRAY_TOOLS_INIT = [
    {
      id: "selection",
      imageName: "../public/imgs/tool_selection.png",
      title: "Section",
      isActive: false,
    },
    {
      id: "template",
      imageName: "../public/imgs/tool_template.png",
      title: "Template",
      isActive: false,
    },
    {
      id: "text",
      imageName: "../public/imgs/tool_text.png",
      title: "Text",
      isActive: false,
    },
    {
      id: "image",
      imageName: "../public/imgs/tool_image.png",
      title: "Video",
      isActive: false,
    },
    {
      id: "element",
      imageName: "../public/imgs/tool_element.png",
      title: "Element",
      isActive: false,
    },
    {
      id: "draw",
      imageName: "../public/imgs/tool_draw.png",
      title: "Draw",
      isActive: false,
    },
    {
      id: "linkRegion",
      imageName: "../public/imgs/tool_link_region.png",
      title: "Link region",
      isActive: false,
    },
    {
      id: "embeddable",
      imageName: "../public/imgs/tool_embed.png",
      title: "Embed",
      isActive: false,
    },
    {
      id: "frameSection",
      imageName: "../public/imgs/tool_frame.png",
      title: "Frame",
      isActive: false,
    },
    {
      id: "mindmap",
      imageName: "../public/imgs/mindmap.svg",
      title: "Mindmap",
      isActive: false,
    },
    {
      id: "stickyNotes",
      imageName: "../public/imgs/sticky_notes.svg",
      title: "Sticky notes",
      isActive: false,
    },
  ];

  //更多菜单
  const MENU_MORE: MenuItem[] = [
    getItem("新建项目", "newCanvas", null, undefined, undefined, () => {
      leftMenuRef.current.newProject();
      excalidrawRef.newProject();
    }),
    getItem(
      "导入",
      "import",
      null,
      [
        getItem(
          "导入pcanvas",
          "import-pcanvas",
          null,
          undefined,
          undefined,
          () => {
            onMoreMenuEvent("import-pcanvas");
          },
        ),
        getItem(
          "导入pcanvasx",
          "import-pcanvasx",
          null,
          undefined,
          undefined,
          () => {
            onMoreMenuEvent("import-pcanvasx");
          },
        ),
      ],
      undefined,
      () => {},
    ),
  ];
  //分享菜单
  const SHARE_MENU: MenuItem[] = [
    getItem("导出为pcanvas", "exportCanvas", null, undefined, undefined, () => {
      onShareMenuEvent("exportCanvas");
    }),
    getItem(
      "导出为pcanvasx",
      "exportCanvasx",
      null,
      undefined,
      undefined,
      () => {
        onShareMenuEvent("exportCanvasx");
      },
    ),
    getItem("导出为png", "exportPng", null, undefined, undefined, () => {
      onShareMenuEvent("exportPng");
    }),
  ];
  const [toolButtons, setToolButtons] = useState(ARRAY_TOOLS_INIT);
  const [zoom, setZoom] = useState("100%");
  const [elementPopoverOpen, setElementPopoverOpen] = useState(false);
  const [freedrawPopoverOpen, setFreedrawPopoverOpen] = useState(false);
  const [framePopoverOpen, setFramePopoverOpen] = useState(false);
  const [stickyNotesPopoverOpen, setStickyNotesPopoverOpen] = useState(false);
  const [stickyNotesAppState, setStickyNotesAppState] = useState({
    openPopup: null,
  });

  const [stickyColor, setStickyColor] = useState("#f08c00");
  useMemo(() => {
    localStorage.setItem("stickyColor", "#f08c00");
  }, []);

  const [customSize, setCustomSize] = useState<{
    visble: boolean;
    pageSize: number[] | null;
  }>({
    visble: false,
    pageSize: null,
  });
  const [backgroundColor, setBackgroundColor] = useState<Color | string>(
    token.colorPrimary,
  );

  const initialStatePromiseRef = useRef<{
    promise: ResolvablePromise<ExcalidrawInitialDataState | null>;
  }>({ promise: null! });
  if (!initialStatePromiseRef.current.promise) {
    initialStatePromiseRef.current.promise = resolvablePromise();
  }

  //画布更改
  const onCanvasChange = (elemnts: any, state: any) => {
    var zoomValue = parseInt(state.zoom.value * 100 + "", 10);
    setZoom(zoomValue + "%");
  };

  //画布组件--callback真NM难写。。。。。
  const onRefExcalidraw = (ref: any) => {
    // setExcalidrawRef(ref);
    excalidrawRef = ref;
  };

  useEffect(() => {
    /*
    const fetchData = async () => {
        const res = await fetch("/rocket.jpeg");
        const imageData = await res.blob();
        const reader = new FileReader();
        reader.readAsDataURL(imageData);

        reader.onload = function () {
            const imagesArray: BinaryFileData[] = [
                {
                    id: "rocket" as BinaryFileData["id"],
                    dataURL: reader.result as BinaryFileData["dataURL"],
                    mimeType: MIME_TYPES.jpg,
                    created: 1644915140367,
                    lastRetrieved: 1644915140367
                }
            ];

            //@ts-ignore
            initialStatePromiseRef.current.promise.resolve(initialData);
            excalidrawAPI.addFiles(imagesArray);
        };
    };
    fetchData();
     */
    window.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        excalidrawRef.getExcalidrawState().displayMode === "preview"
      ) {
        excalidrawRef.onSetDisplayMode("edit");
      }
    });
    if (ipcRenderer != null) {
      ipcRenderer.on("save-canvas", (e: object, path: string) => {
        onSaveCanvasX(path);
      });

      ipcRenderer.on("open-canvas", (e: object, path: string) => {
        onReadCanvasX(path);
      });
    }
  }, []);

  /**
   * 导入
   * @param item
   */
  const onMoreMenuEvent = (item: any) => {
    if ("import-pcanvas" === item) {
      ipcRenderer.send("openFile", [
        { name: "Canvas", extensions: ["pcanvas", "json"] },
      ]);
      ipcRenderer.once("openFileResult", (event: any, args: any) => {
        onReadCanvasX(args);
      });
    } else if ("import-pcanvasx" === item) {
      ipcRenderer.send("openFile", [
        { name: "Canvas", extensions: ["pcanvasx", "json"] },
      ]);
      ipcRenderer.once("openFileResult", (event: any, args: any) => {
        onReadCanvasX(args);
      });
    }
  };

  /**
   * 分享的导出菜单
   * @param item
   */
  const onShareMenuEvent = (item: any) => {
    if ("exportCanvas" === item) {
      ipcRenderer.send("saveFile", [
        { name: "Canvas", extensions: ["pcanvas"] },
      ]);
      ipcRenderer.once("saveFileResult", (event: any, args: any) => {
        onSaveCanvasX(args);
      });
    } else if ("exportCanvasx" === item) {
      ipcRenderer.send("saveFile", [
        { name: "Canvas", extensions: ["pcanvasx"] },
      ]);
      ipcRenderer.once("saveFileResult", (event: any, args: any) => {
        onSaveCanvasX(args);
      });
    } else if ("exportPng" === item) {
      ipcRenderer.send("saveFile", [{ name: "Canvas", extensions: ["png"] }]);
      ipcRenderer.once("saveFileResult", (event: any, args: any) => {
        onSaveCanvasPng(args);
      });
    }
  };
  function downloadJSON(data: any, filename: string) {
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = href;
    link.download = filename + ".json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(href);
  }

  /**
   * 保存数据
   * @param szFilePath
   */
  const onSaveCanvasX = async (szFilePath: string) => {
    //更新当前画布的数据....
    // if (currentSelectNode != null) {
    // currentSelectNode.drawJson = getExcalidrawJson();
    //更新那个对象...
    // leftMenuRef.current.updateMenuData(
    //   currentSelectNode.key,
    //   currentSelectNode.drawJson,
    // );
    // }

    // const jsonResult = leftMenuRef.current.getAllMenuData();
    // recursionMenuData(jsonResult);
    // const szJson = JSON.stringify(jsonResult);
    // // let buf = new Buffer(szJson);
    // fs.writeFile(szFilePath, szJson, () => {});

    const jsonResult = getExcalidrawJson();
    downloadJSON(jsonResult, "导出的文件");
  };

  /**
   * 保存png
   * @param szFilePath
   */
  const onSaveCanvasPng = async (szFilePath: string) => {
    // excalidrawRef.snapCapture(szFilePath);
    const imgBlob = await excalidrawRef.getPngData();
    //xian qi piao piao的使用...
    let reader = new FileReader();
    reader.readAsArrayBuffer(imgBlob);
    reader.onload = () => {
      // @ts-ignore
      let buf = new Buffer(reader.result);
      fs.writeFile(szFilePath, buf, () => {});
    };
  };

  /**
   * 读取数据
   * @param szFilePath
   */
  const onReadCanvasX = async (szFilePath: string) => {
    fs.readFile(szFilePath, "utf-8", (err: object, data: object) => {
      if (err) throw err;
      const jsonObj = JSON.parse(data.toString());
      // leftMenuRef.current.setOutMenuData(jsonObj);
      excalidrawRef.setDrawJson(jsonObj, null);
      //是否只读
      excalidrawRef.onSetReadonlyStatus(szFilePath.endsWith("pcanvas"));
    });
  };

  function recursionMenuData(jsonResult: any) {
    for (var i = 0; i < jsonResult.length; i++) {
      var item = jsonResult[i];
      item.icon = "";
      if (item.isFolder) {
        recursionMenuData(item.children);
      }
    }
  }

  /**
   * 获取当前--上一次的绘制对象....
   */
  function getExcalidrawJson() {
    if (excalidrawRef != null) {
      return excalidrawRef.getDrawJson();
    } else {
      message.error("excalidrawRef is null");
    }
  }

  //显示激活的画布---
  //react 不支持状态保存。。。没必要这种搞了。。。。

  /**动态组件部分暂不用--end**/

  let drawJson = [];
  if (currentSelectNode != null) {
    drawJson = currentSelectNode.drawJson;
  }

  //工具栏点击
  const toolsClicked = (e: any) => {
    const szId = e.currentTarget.dataset.id;
    const arrayNew = [...toolButtons];
    arrayNew.forEach((p) => {
      if (szId === p.id && "image" !== szId) {
        p.isActive = true;
      } else {
        p.isActive = false;
      }
    });
    setToolButtons(arrayNew);
    if ("element" === szId) {
      setElementPopoverOpen(true);
      return;
    }
    if ("draw" === szId) {
      setFreedrawPopoverOpen(true);
      return;
    }
    if ("frameSection" === szId) {
      excalidrawRef?.onSetFrameSize({
        type: "preset",
        width: 16,
        height: 9,
      });
      excalidrawRef.onSetActiveTool("frame");
      return;
    }
    if ("stickyNotes" === szId) {
      excalidrawRef.onSetActiveTool(szId);
      return;
    }

    excalidrawRef.onSetActiveTool(szId);
  };

  //frame点击
  const onFrameToolsClick = (p: {
    id: string;
    title: string;
    isActive: boolean;
    pageSize?: number[] | null;
  }) => {
    if (!p.pageSize) {
      setCustomSize({ ...customSize, visble: true });
      setFramePopoverOpen(false);
      return;
    }
    excalidrawRef?.onSetFrameSize({
      type: "preset",
      width: p.pageSize[0],
      height: p.pageSize[1],
    });
    excalidrawRef.onSetActiveTool("frame");
  };

  function onElementClickEvent(e: any) {
    var szId = e.currentTarget.dataset.id;
    setElementPopoverOpen(false);
    excalidrawRef.onSetActiveTool(szId);
  }

  //渲染elemnt工具栏
  function renderToolElement() {
    const arrayItems = [
      {
        id: "rectangle", // 矩形
        imageName: "../public/imgs/tool_element_square.svg",
        title: "Rectangle",
        isActive: false,
      },
      {
        id: "roundedRectangle", // 圆角矩形
        imageName: "../public/imgs/tool_element_rounded _rectangle.svg",
        title: "Rounded rectangle",
        isActive: false,
      },
      {
        id: "ellipse", // 圆形
        imageName: "../public/imgs/tool_element_circle.svg",
        title: "Ellipse",
        isActive: false,
      },
      {
        id: "triangle", // 三角形
        imageName: "../public/imgs/tool_element_triangle.svg",
        title: "Triangle",
        isActive: false,
      },
      {
        id: "diamond", //菱形
        imageName: "../public/imgs/tool_element_diamond.svg",
        title: "Diamond",
        isActive: false,
      },
      {
        id: "bubble", //气泡形
        imageName: "../public/imgs/tool_element_bubble_left.svg",
        title: "Bubble",
        isActive: false,
      },
      {
        id: "parallelogram", //平行四边形
        imageName: "../public/imgs/tool_element_parallelogram.svg",
        title: "Parallelogram",
        isActive: false,
      },
      {
        id: "pentagram", //五角形
        imageName: "../public/imgs/tool_element_pentagram.svg",
        title: "Pentagram",
        isActive: false,
      },
      {
        id: "thickArrow", //粗箭头
        imageName: "../public/imgs/tool_element_thick_arrow_ right.svg",
        title: "Thick Arrow",
        isActive: false,
      },

      {
        id: "arrow",
        imageName: "../public/imgs/tool_element_arrow_right.svg",
        title: "Arrow",
        isActive: false,
      },
      {
        id: "line",
        imageName: "../public/imgs/tool_element_line.svg",
        title: "Line",
        isActive: false,
      },
    ];
    const arrayHtmls = [];
    for (let i = 0; i < arrayItems.length; i++) {
      const item = arrayItems[i];
      arrayHtmls.push(
        <div
          key={item.id}
          data-id={item.id}
          onClick={(e) => onElementClickEvent(e)}
        >
          <img alt="" src={item.imageName} />
          <span>{item.title}</span>
        </div>,
      );
    }

    return (
      <>
        <div className="tool-element-item">{arrayHtmls}</div>
      </>
    );
  }

  //渲染freedraw工具栏
  function renderToolDraw() {
    const arrayItems = [
      {
        id: "freedraw",
        imageName: "../public/imgs/pen.svg",
        title: "Pen",
        isActive: false,
      },
      {
        id: "highlighter",
        imageName: "../public/imgs/highlighter.svg",
        title: "Highlighter",
        isActive: false,
      },
    ];
    var arrayHtmls = [];
    for (var i = 0; i < arrayItems.length; i++) {
      var item = arrayItems[i];
      arrayHtmls.push(
        <div
          key={item.id}
          data-id={item.id}
          onClick={(e) => onElementClickEvent(e)}
        >
          <img alt="" src={item.imageName} />
          <span>{item.title}</span>
        </div>,
      );
    }

    return (
      <>
        <div className="tool-element-item">{arrayHtmls}</div>
      </>
    );
  }

  //渲染frame工具栏
  function renderToolFrame() {
    const arrayItems = [
      {
        id: "16:9",
        title: "16:9",
        isActive: false,
        type: "frame",
        pageSize: [16, 9],
      },
      {
        id: "4:3",
        title: "4:3",
        isActive: false,
        type: "frame",
        pageSize: [4, 3],
      },
      {
        id: "1:1",
        title: "1:1",
        isActive: false,
        type: "frame",
        pageSize: [1, 1],
      },
      {
        id: "9:16",
        title: "9:16",
        isActive: false,
        type: "frame",
        pageSize: [9, 16],
      },
      {
        id: "A4",
        title: "A4(210*297mm)",
        isActive: false,
        type: "frame",
        pageSize: [210, 297],
      },
      {
        id: "US Letter",
        title: "US Letter(215.9*294.4mm)",
        isActive: false,
        type: "frame",
        pageSize: [215.9, 294.4],
      },

      {
        id: "Custom Size",
        title: "Custom Size",
        isActive: false,
        type: "frame",
        pageSize: null,
      },
    ];
    const arrayHtmls = [];
    for (let i = 0; i < arrayItems.length; i++) {
      const item = arrayItems[i];
      arrayHtmls.push(
        <div
          key={item.id + item.title}
          data-id={item.id + item.title}
          onClick={() => onFrameToolsClick(item)}
        >
          <span>{item.title}</span>
        </div>,
      );
    }

    return (
      <>
        <div className="tool-element-item">{arrayHtmls}</div>
      </>
    );
  }

  //渲染工具栏
  function renderToolButtons() {
    const arrayNew = [];
    for (var i = 0; i < toolButtons.length; i++) {
      const p = toolButtons[i];
      if (p.id === "element") {
        arrayNew.push(
          <Popover
            key={p.id}
            style={{ margin: "0px", padding: "0px" }}
            content={renderToolElement()}
            title=""
            trigger="click"
            onOpenChange={(e) => setElementPopoverOpen(e)}
            open={elementPopoverOpen}
          >
            <Button
              key={p.id}
              data-id={p.id}
              type="text"
              style={{ margin: "0 6px", padding: "6px" }}
              className={p.isActive ? "tool-button-active" : "tool-button"}
              onClick={toolsClicked}
            >
              <img className="img-small" src={p.imageName} alt="" />
              <span>{p.title}</span>
            </Button>
          </Popover>,
        );
      } else if (p.id === "draw") {
        arrayNew.push(
          <Popover
            key={p.id}
            style={{ margin: "0px", padding: "0px" }}
            content={renderToolDraw()}
            title=""
            trigger="click"
            onOpenChange={(e) => setFreedrawPopoverOpen(e)}
            open={freedrawPopoverOpen}
          >
            <Button
              key={p.id}
              data-id={p.id}
              type="text"
              style={{ margin: "0 6px", padding: "6px" }}
              className={p.isActive ? "tool-button-active" : "tool-button"}
              onClick={toolsClicked}
            >
              <img className="img-small" src={p.imageName} alt="" />
              <span>{p.title}</span>
            </Button>
          </Popover>,
        );
      } else if (p.id === "stickyNotes") {
        arrayNew.push(
          <Popover
            key={p.id}
            style={{ margin: "0px", padding: "0px" }}
            content={
              <div
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className="sticky-notes-container excalidraw excalidraw-container"
              >
                <DrawColorPicker
                  topPicks={DEFAULT_ELEMENT_STROKE_PICKS}
                  palette={DEFAULT_ELEMENT_STROKE_COLOR_PALETTE}
                  type={"canvasBackground"}
                  color={stickyColor}
                  // eslint-disable-next-line no-loop-func
                  onChange={(color) => {
                    excalidrawRef.onSetActiveTool("stickyNotes");
                    setStickyColor(color);
                    localStorage.setItem("stickyColor", color);
                  }}
                  label={""}
                  // @ts-ignore
                  appState={stickyNotesAppState}
                  updateData={function (formData?: any): void {
                    setStickyNotesAppState(formData);
                  }}
                />
              </div>
            }
            title=""
            trigger="click"
            onOpenChange={(e) => {
              setStickyNotesPopoverOpen(e);
            }}
            open={stickyNotesPopoverOpen}
          >
            <Button
              key={p.id}
              data-id={p.id}
              type="text"
              style={{ margin: "0 6px", padding: "6px" }}
              className={p.isActive ? "tool-button-active" : "tool-button"}
              onClick={toolsClicked}
            >
              <img className="img-small" src={p.imageName} alt="" />
              <span>{p.title}</span>
            </Button>
          </Popover>,
        );
      } else {
        arrayNew.push(
          <Button
            key={p.id}
            data-id={p.id}
            type="text"
            style={{ margin: "0 6px", padding: "6px" }}
            className={p.isActive ? "tool-button-active" : "tool-button"}
            onClick={toolsClicked}
          >
            <img className="img-small" src={p.imageName} alt="" />
            <span>{p.title}</span>
          </Button>,
        );
      }
    }
    return <>{arrayNew}</>;
  }

  //设置背景色
  function setCanvasBackgroundColor(value: any, hex: string) {
    excalidrawRef?.onSetBackground(hex);
  }

  //设置page size
  function setCanvasPageSize() {
    const pageSizeValues = pageSizeRef.current?.getPageSize() as PageSizeValues;
    excalidrawRef?.onSetPageSize(pageSizeValues);
  }

  //设置展示模式
  function setDisplayMode(displayMode: DisplayMode) {
    if (displayMode === "preview") {
      headerRef.current!.style.display = "none";
      footerRef.current!.style.display = "none";
      excalidrawRef?.onSetDisplayMode("preview");
      return;
    }
    // @ts-ignore
    window.ipcRenderer.send("toggle-full-screen", false);
    headerRef.current!.style.display = "block";
    footerRef.current!.style.display = "flex";
  }
  //undo
  function undo() {
    document.getElementById("undo")?.click();
  }
  //redo
  function redo() {
    document.getElementById("redo")?.click();
  }

  return (
    <>
      <Modal
        title="Custom Size"
        open={customSize.visble}
        width={300}
        footer={null}
        onCancel={() => {
          setCustomSize({ ...customSize, visble: false });
        }}
      >
        <Form
          name="frameSize"
          onFinish={({ width, height }) => {
            excalidrawRef?.onSetFrameSize({
              type: "custom",
              width,
              height,
            });
            excalidrawRef.onSetActiveTool("frame");

            setCustomSize({ visble: false, pageSize: [width, height] });
          }}
          autoComplete="off"
        >
          <Form.Item<FieldType>
            label="W"
            name="width"
            rules={[{ required: true, message: "Please input your width!" }]}
          >
            <InputNumber style={{ marginBottom: "5px", width: "200px" }} />
          </Form.Item>

          <Form.Item<FieldType>
            label="H"
            name="height"
            rules={[{ required: true, message: "Please input your height!" }]}
          >
            <InputNumber style={{ marginBottom: "5px", width: "200px" }} />
          </Form.Item>

          <Form.Item wrapperCol={{ offset: 16, span: 16 }}>
            <Button type="primary" htmlType="submit">
              Submit
            </Button>
          </Form.Item>
        </Form>
      </Modal>
      <div className="App" ref={appRef}>
        <Layout className="layoutStyle">
          <Header className="headerStyle" ref={headerRef}>
            <div className="headerStyle-content">
              <div className="headerStyle-content-lr">
                <img
                  alt="home"
                  className="img-small"
                  src={"../public/imgs/home.png"}
                />
                <Dropdown menu={{ items: MENU_MORE }} trigger={["click"]}>
                  <img
                    alt="menu"
                    className="img-small"
                    src={"../public/imgs/menu.png"}
                    style={{ marginLeft: "16px" }}
                  />
                </Dropdown>

                <Input
                  bordered={false}
                  style={{ marginLeft: "16px", width: "auto" }}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                  }}
                />
              </div>
              {/*工具栏*/}
              <div className="headerStyle-content-tool">
                {renderToolButtons()}
              </div>
              <div className="headerStyle-content-lr">
                <Button className="padding-bottom-0">
                  <img
                    alt="save"
                    className="img-button-small"
                    src={"../public/imgs/canvas_save.png"}
                  />
                </Button>
                <Button
                  className="ml-16 padding-bottom-0"
                  onClick={() => setDisplayMode("preview")}
                >
                  <img
                    alt="preview"
                    className="img-button-small"
                    src={"../public/imgs/canvas_preview.png"}
                  />
                </Button>
                <Dropdown menu={{ items: SHARE_MENU }} trigger={["click"]}>
                  <Button className="ml-16 padding-bottom-0" type="primary">
                    <img
                      alt="share"
                      className="img-button-small"
                      src={"../public/imgs/canvas_share.png"}
                    />
                  </Button>
                </Dropdown>
              </div>
            </div>
          </Header>
          <Layout>
            <Layout>
              <Content className="contentStyle">
                <div className="excalidraw-wrapper">
                  <MyExcalidraw
                    value={drawJson}
                    onRef={onRefExcalidraw}
                    parentOnCanvasChange={onCanvasChange}
                    setDisplayMode={setDisplayMode}
                  />
                </div>

                <div className="footerStyle-tool" ref={footerRef}>
                  <Popconfirm
                    icon=""
                    title=""
                    description={<PageSize ref={pageSizeRef} />}
                    onConfirm={setCanvasPageSize}
                    onCancel={() => {}}
                    okText="Yes"
                    cancelText="No"
                  >
                    <Button size="small">Page Size</Button>
                  </Popconfirm>

                  <ColorPicker
                    value={backgroundColor}
                    onChange={setCanvasBackgroundColor}
                  >
                    <div className="footerStyle-tool-item ml-16">
                      <img alt="color" src={"../public/imgs/page_color.png"} />
                      <span>Page color</span>
                    </div>
                  </ColorPicker>

                  <div className="footerStyle-tool-item ml-16">
                    <img
                      alt="undo"
                      src={"../public/imgs/undo.png"}
                      onClick={undo}
                    />
                    <img
                      alt="redo"
                      style={{ marginLeft: "12px" }}
                      src={"../public/imgs/redo.png"}
                      onClick={redo}
                    />
                  </div>

                  {/*缩放*/}
                  <div className="footerStyle-tool-item-0 ml-16">
                    <Button
                      className="small-button"
                      style={{ padding: "0px", margin: "0px" }}
                      type={"text"}
                      icon={<MinusOutlined rev={undefined} />}
                    />
                    <Input
                      bordered={false}
                      readOnly={true}
                      style={{
                        width: "40px",
                        height: "16px",
                        border: "0px",
                        padding: "0px",
                        margin: "0px",
                        textAlign: "center",
                      }}
                      value={zoom}
                    ></Input>
                    <Button
                      className="small-button"
                      type={"text"}
                      icon={<PlusOutlined rev={undefined} />}
                    />
                  </div>
                </div>
              </Content>
            </Layout>
          </Layout>
        </Layout>
      </div>
    </>
  );
}
