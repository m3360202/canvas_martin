import mitt from "mitt";
import MindMap from "simple-mind-map";
// @ts-ignore
import RainbowLines from "simple-mind-map/src/plugins/RainbowLines.js";
// @ts-ignore
// import Drag from "simple-mind-map/src/plugins/Drag.js";
import Drag from "./mindMapDrag";
// @ts-ignore
import Export from "simple-mind-map/src/plugins/Export.js";
// @ts-ignore
import { ExcalidrawMindmapElement } from "./types";
import { mutateElement } from "./mutateElement";
import addIcon from "../assets/add.svg";
// @ts-ignore
import { createUid } from "simple-mind-map/src/utils";
// @ts-ignore
import NodeImgAdjust from "simple-mind-map/src/plugins/NodeImgAdjust.js";
// @ts-ignore
import RichText from "simple-mind-map/src/plugins/RichText.js";
// @ts-ignore
import Select from "./mindMapSelect";
// import RichText from "./mindMapRichText";
import Scene from "../scene/Scene";
import { normalizeLink } from "../data/url";

export type EmitterEvents = {
  node_active: any;
  imagePreview: any;
};
export const emitter = mitt<EmitterEvents>();

export const mindMapCache: Map<string, MindMap> = new Map();
export const mindMapPngCache: Map<string, HTMLCanvasElement> = new Map();
export let beforeActiveNode: any = null;
export let activeNode: any = null;
export let beforeLeftNodeElement: any = null;
export let beforeRightNodeElement: any = null;
export let beforeBottomNodeElement: any = null;

const addPlugin = MindMap.usePlugin;
addPlugin(RainbowLines)
  .usePlugin(Drag)
  .usePlugin(Export)
  .usePlugin(NodeImgAdjust)
  .usePlugin(RichText)
  .usePlugin(Select);

// 字体列表
export const fontFamilyList = [
  {
    label: "微软雅黑",
    key: "微软雅黑, Microsoft YaHei",
  },
  {
    label: "楷体",
    key: "楷体, 楷体_GB2312, SimKai, STKaiti",
  },
  {
    label: "Andale Mono",
    key: "andale mono",
  },
  {
    label: "Arial",
    key: "arial, helvetica, sans-serif",
  },
];
// 字号
export const fontSizeList = [10, 12, 14, 16, 18];
// 线宽
export const lineWidthList = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
// 连线风格
export const lineStyleList = [
  {
    label: "Straight",
    key: "straight",
  },
  {
    label: "Curve",
    key: "curve",
  },
  {
    label: "Direct",
    key: "direct",
  },
];

export const OFFSET = 20;

let isDragging = false;
let mousedownedNode: any = null;
let elMousedown = false;
let startX = 0;
let startY = 0;
let startTime = 0;
let mousedownedElementId: string | null = null;

export const copy: any = {};
export let mindMapFormatInfo: any = {};
export function mindMapControls(zoom: any, node: any, mindMap: MindMap) {
  addMindMapControls(node, mindMap, addIcon, OFFSET, zoom);
}
export const renderNodesToolBar = (nodes: any[], id: string) => {
  setTimeout(() => {
    let left = Infinity;
    let top = Infinity;
    nodes.forEach((node) => {
      if (!node) {
        return;
      }
      const {
        shapeNode: { node: nodeDom },
      } = node;
      const rect = nodeDom.getBoundingClientRect();

      if (rect.left < left) {
        left = rect.left;
      }
      if (rect.top < top) {
        top = rect.top;
      }
    });
    const isNotInserting: any[] = [];
    nodes.forEach((item) => {
      if (item.__isInserting) {
        delete item.__isInserting;
        return;
      }
      isNotInserting.push(item);
    });
    if (isNotInserting.length) {
      const toolbar = document.getElementById(
        `excalidraw__mindmap__outer__toolbar`,
      )!;
      toolbar.style.display = "block";
      toolbar.style.left = `${left - 30}px`;
      toolbar.style.top = `${top - 50}px`;
      const hasRootNode = !!nodes.some((node) => node.isRoot);
      mindMapFormatInfo = { id, isNodes: true, hasRootNode };
    }
  }, 200);
};
const deleteMindMapControls = () => {
  if (beforeRightNodeElement) {
    // beforeRightNodeElement.style.display = "none";
    beforeRightNodeElement.remove();
  }
  if (beforeBottomNodeElement) {
    // beforeBottomNodeElement.style.display = "none";
    beforeBottomNodeElement.remove();
  }
  if (beforeLeftNodeElement) {
    beforeLeftNodeElement.remove();
  }
};
export const addMindMapControls = (
  node: {
    dir?: string;
    group: { node: any };
    getRectInSvg: () => any;
    isRoot: any;
  },
  mindMap: any,
  addIcon: string,
  OFFSET: number,
  zoom: number,
) => {
  // @ts-ignore
  mindMap.view.setScale(zoom);
  const layout = mindMap.getLayout();
  // 隐藏之前的节点元素
  deleteMindMapControls();

  if (!node) {
    return;
  }

  const nodeElement = node.group.node;
  const rectangle = node.getRectInSvg();

  const width = rectangle.width / zoom;
  const height = rectangle.height / zoom;
  // 创建右侧的添加图标
  const rightImage = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "image",
  );
  rightImage.setAttributeNS("http://www.w3.org/1999/xlink", "href", addIcon);
  rightImage.setAttribute("x", `${width + OFFSET}`);
  rightImage.setAttribute("y", `${height / 2 - OFFSET / 2}`);
  rightImage.setAttribute("width", "20");
  rightImage.setAttribute("height", "20");
  rightImage.style.cursor = "pointer";
  rightImage.onclick = () => {
    // 右布局，左右布局增加子节点
    if (["logicalStructure", "mindMap"].includes(layout)) {
      mindMap.execCommand("INSERT_CHILD_NODE");
      return;
    }
    if (layout === "organizationStructure") {
      // 下布局
      mindMap.execCommand("INSERT_NODE");
    }
  };
  beforeRightNodeElement = rightImage;

  // 创建底部的添加图标
  const bottomImage = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "image",
  );
  bottomImage.setAttributeNS("http://www.w3.org/1999/xlink", "href", addIcon);
  bottomImage.setAttribute("x", `${width / 2 - OFFSET / 2}`);
  bottomImage.setAttribute("y", `${height + OFFSET / 2}`);
  bottomImage.setAttribute("width", "20");
  bottomImage.setAttribute("height", "20");
  bottomImage.style.cursor = "pointer";
  bottomImage.style.pointerEvents = "all";
  bottomImage.onclick = () => {
    if (["logicalStructure", "mindMap"].includes(layout)) {
      mindMap.execCommand("INSERT_NODE");
      return;
    }
    mindMap.execCommand("INSERT_CHILD_NODE");
  };
  beforeBottomNodeElement = bottomImage;

  // 创建左侧的添加图标
  const leftImage = document.createElementNS(
    "http://www.w3.org/2000/svg",
    "image",
  );
  leftImage.setAttributeNS("http://www.w3.org/1999/xlink", "href", addIcon);
  leftImage.setAttribute("x", `${-OFFSET * 2}`);
  leftImage.setAttribute("y", `${height / 2 - OFFSET / 2}`);
  leftImage.setAttribute("width", "20");
  leftImage.setAttribute("height", "20");
  leftImage.style.cursor = "pointer";
  leftImage.onclick = () => {
    mindMap.execCommand("INSERT_CHILD_NODE");
  };
  beforeLeftNodeElement = leftImage;

  // 如果是根节点
  if (node.isRoot) {
    // 如果是下布局
    if (layout === "organizationStructure") {
      nodeElement.appendChild(bottomImage);
      return;
    }
    nodeElement.appendChild(rightImage);
    if (layout === "mindMap") {
      nodeElement.appendChild(leftImage);
    }
    return;
  }

  // 不是根节点
  nodeElement.appendChild(bottomImage);
  if (layout === "organizationStructure") {
    nodeElement.appendChild(rightImage);
    return;
  }
  if (layout === "logicalStructure") {
    nodeElement.appendChild(rightImage);
    return;
  }
  const direction = node.dir;
  if (direction === "left") {
    nodeElement.appendChild(leftImage);
    return;
  }
  if (direction === "right") {
    nodeElement.appendChild(rightImage);
  }
};

document.body.addEventListener("mousedown", (e) => {
  if (
    // @ts-ignore
    ["toolbar"].includes(e.target?.className) ||
    // @ts-ignore
    (e.target.className?.includes && e.target.className?.includes("ant"))
  ) {
    return;
  }

  if (!elMousedown && mousedownedElementId) {
    const currentMindmap = mindMapCache.get(mousedownedElementId)!;
    if (currentMindmap) {
      const activeNodes = activeNode?.node;
      const currentEditNode =
        currentMindmap.renderer.textEdit.getCurrentEditNode();
      if (currentEditNode) {
        currentMindmap.renderer.textEdit.hideEditTextBox();
      }
      // activeNodes?.deactivate();
      currentMindmap.renderer.clearActiveNode();
    }
  }
  elMousedown = false;

  // @ts-ignore
  if (e.target?.className === "excalidraw__canvas interactive") {
    const toolbar = document.getElementById(
      `excalidraw__mindmap__outer__toolbar`,
    )!;
    toolbar.style.display = "none";
    mindMapFormatInfo = {};
    deleteMindMapControls();
  }
});

function hasValueInTree(node: {
  data: { text: string };
  children: string | any[];
}) {
  // 如果当前节点的text有值（不为空且不为纯空格），则返回true
  if (node.data.text.trim() !== "") {
    return true;
  }

  // 如果当前节点有子节点，则递归检查每个子节点
  if (node.children && node.children.length > 0) {
    for (const child of node.children) {
      // 如果子节点中有值，则返回true
      if (hasValueInTree(child)) {
        return true;
      }
    }
  }

  // 如果当前节点和所有子节点都没有值，则返回false
  return false;
}

export const themeConfig = {
  lineWidth: 3,
  lineStyle: "curve",
  rootLineStartPositionKeepSameInCurve: true,
  // 根节点样式
  root: {
    // 形状
    shape: "rectangle",
    // 背景颜色
    fillColor: "transparent",
    color: "#23272E",
    fontSize: 32,
    fontWeight: "bold",
    fontStyle: "normal",
    lineHeight: 1.5,
    borderColor: "transparent",
    borderWidth: 0,
    borderDasharray: "none",
    borderRadius: 5,
    textDecoration: "none",
    fontFamily: "微软雅黑, Microsoft YaHei",
    // fontFamily: "arial, helvetica, sans-serif",
  },
  // 二级节点样式
  second: {
    fillColor: "transparent",
    color: "#23272E",
    fontSize: 16,
    borderWidth: 0,
  },
  node: {
    fillColor: "transparent",
    color: "#23272E",
    fontSize: 16,
  },
};
const getMindMapConfig = (
  container: HTMLElement,
  rootNodeUid: string,
  callBack: any,
  id: string,
) => {
  return {
    el: container,
    data: {
      data: {
        text: "Mind map",
        uid: rootNodeUid,
      },
      children: [],
    },
    theme: "classic2",
    themeConfig,
    initRootNodePosition: ["1%", "10%"],
    rainbowLinesConfig: {
      open: true, // 是否开启彩虹线条
      colorsList: [], // 自定义彩虹线条的颜色列表，如果不设置，会使用默认颜色列表
    },
    isDisableDrag: true,
    autoMoveWhenMouseInEdgeOnDrag: false,
    mouseScaleCenterUseMousePosition: false,
    defaultInsertSecondLevelNodeText: "Sub node",
    defaultInsertBelowSecondLevelNodeText: "Node",
    openRealtimeRenderOnNodeTextEdit: true,
    isShowCreateChildBtnIcon: false,
    richTextEditFakeInPlace: true,
    customHandleMousewheel: () => {
      container!.style.pointerEvents = "none";
    },
    beforeTextEdit: () => {
      return new Promise<boolean>((resolve) => {
        setTimeout(() => {
          resolve(true);
        }, 100);
      });
    },
    beforeShortcutRun: (key: string, activeNodeList: any[]) => {
      const hasRootNode = activeNodeList.some((node: any) => {
        return node.isRoot;
      });
      // mindmap复制时候，先加载图片，在插入图片
      if (key === "Control+v") {
        if (!copy.clipboard) {
          return;
        }

        const {
          file: { dataURL: image },
        } = copy.clipboard;
        new Promise<{ width: number; height: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const size = { width: img.width, height: img.height };
            img.remove();
            resolve(size);
          };
          img.onerror = (error) => {
            reject(error);
          };
          img.src = image;
        }).then((size) => {
          const scale = 150 / size.width;
          activeNodeList[0].setImage({
            url: image,
            title: "imageLabel",
            width: 150, // 图片的宽高也不能少
            height: scale * size.height,
            custom: true,
          });
        });
        return true;
      }

      if (["Control+c", "Del", "Backspace"].includes(key) && hasRootNode) {
        if (key === "Control+c") {
          callBack({
            type: "Control+c",
            id,
          });
        }
        return true;
      }
      return false;
    },
  };
};
export const createMindMap = (
  pendingmindmapElement: ExcalidrawMindmapElement,
  callBack: any,
  onLinkOpen: any,
  isImport?: boolean,
) => {
  const { id } = pendingmindmapElement;

  const container = document.getElementById(`excalidraw__mindmap__outer${id}`)!;

  const rootNodeUid = createUid();
  const config = getMindMapConfig(container, rootNodeUid, callBack, id);
  // @ts-ignore
  const mindMap = new MindMap(config);

  // 首次进入自动编辑根节点
  setTimeout(() => {
    const rootNode = mindMap.renderer.root;
    !isImport && rootNode?.active();
    rootNode.__isInserting = true;
    mindMap.resize();
    // @ts-ignore
    mindMap.render();
    const zoom = callBack({ type: "zoom" });
    // @ts-ignore
    mindMap.view.setScale(zoom);
    mousedownedElementId = id;
  }, 100);

  mindMap.on(
    "rich_text_selection_change",
    (hasRange: any, rect: any, formatInfo: any) => {
      const toolbar = document.getElementById(
        `excalidraw__mindmap__outer__toolbar`,
      )!;

      if (hasRange) {
        const { left, top } = rect;
        toolbar.style.display = "block";
        toolbar.style.left = `${left - 30}px`;
        toolbar.style.top = `${top - 50}px`;
      } else {
        const toolbar = document.getElementById(
          `excalidraw__mindmap__outer__toolbar`,
        )!;
        toolbar.style.display = "none";
        mindMapFormatInfo = {};
      }
      if (formatInfo) {
        mindMapFormatInfo = { ...formatInfo, id };
      }

      // hasRange（是否存在选区）
      // rectInfo（选区的尺寸和位置信息）
      // formatInfo（选区的文本格式化信息）
    },
  );
  mindMap.on("hide_text_edit", (textEditNode: any, activeNodeList: any[]) => {
    const node = activeNodeList[0];

    const zoom = callBack({ type: "zoom" });
    addMindMapControls(node, mindMap, addIcon, OFFSET, zoom);

    if (node.isRoot) {
      const mindMapData = mindMap.getData(false);
      //如果没有文字的话遍历子节点是否有文字
      if (!hasValueInTree(mindMapData)) {
        callBack({
          type: "destory",
          mindMap,
          id,
        });
      }
    }
  });

  mindMap.on("before_show_text_edit", () => {
    const toolbar = document.getElementById(
      `excalidraw__mindmap__outer__toolbar`,
    )!;
    toolbar.style.display = "none";
  });

  mindMap.on("node_tree_render_end", () => {
    const zoom = callBack({ type: "zoom" });
    // 获取节点区域信息
    const gElement = mindMap.draw.node;
    const gRect = gElement.getBoundingClientRect();
    const newWidth = gRect.width + 60 * zoom;
    const newHeight = gRect.height + 100 * zoom;
    // 设置内部元素的新宽度和高度
    container!.style.width = `${newWidth}px`;
    container!.style.height = `${newHeight}px`;
    // 调整svg区域并render节点
    // @ts-ignore
    mindMap.resize();
    const svgElement = mindMap.svg.node;
    const svgRect = svgElement.getBoundingClientRect();
    // g移动到svg区域内
    const offset = 3 * zoom;
    const deltaX = svgRect.x - gRect.x + offset;
    const deltaY = svgRect.y - gRect.y + 50 * zoom;
    mindMap.view.translateXY(deltaX, deltaY);

    // 更新待处理的思维导图元素renderMindMap的数据和尺寸

    // @ts-ignore
    mindMap.richText.updateTextEditNode();
    mutateElement(pendingmindmapElement, {
      width: newWidth / zoom,
      height: newHeight / zoom,
      data: mindMap.getData(false),
    });
  });

  mindMap.on("node_mouseup", (node: any) => {
    if (mindMap.renderer.activeNodeList?.length > 1) {
      renderNodesToolBar(
        mindMap.renderer.activeNodeList.filter((item) => !!item),
        id,
      );
    }
  });

  mindMap.on("mousedown", (event: any) => {
    mousedownedElementId = id;
    elMousedown = true;
    callBack({
      type: "mousedown",
      event,
    });
    const toolbar = document.getElementById(
      `excalidraw__mindmap__outer__toolbar`,
    )!;
    toolbar.style.display = "none";
    if (
      !mousedownedNode &&
      !mindMap.renderer.textEdit.getCurrentEditNode() &&
      mindMap.renderer.activeNodeList.length === 0
    ) {
      container!.style.pointerEvents = "none";
    }
  });

  mindMap.on("node_contextmenu", (event: any, node: any) => {
    callBack({
      type: "node_contextmenu",
      node,
      event,
    });
  });
  mindMap.on("mousemove", (event: any) => {
    if (!mousedownedNode || !mousedownedElementId) {
      return;
    }
    // 判断是否发生了拖动
    if (!isDragging) {
      const moveX = event.clientX - startX;
      const moveY = event.clientY - startY;
      const moveTime = new Date().getTime() - startTime;
      // 如果移动距离超过5像素或移动时间超过100毫秒，则认为是拖动
      if (moveX * moveX + moveY * moveY > 25 || moveTime > 100) {
        isDragging = true;

        if (mousedownedNode.isRoot) {
          const currentMindmapElement = Scene.getScene(
            pendingmindmapElement,
          )?.getElement(mousedownedElementId);

          callBack({
            type: "mousemove",
            element: currentMindmapElement,
            event,
          });
        }
      }
    }
  });

  mindMap.on("node_mousedown", (node: any, event: any) => {
    mousedownedNode = node;
    startX = event.clientX;
    startY = event.clientY;
    startTime = new Date().getTime();
    isDragging = false;

    const toolbar = document.getElementById(
      `excalidraw__mindmap__outer__toolbar`,
    )!;
    toolbar.style.display = "none";

    const target = event.target;
    const link = target.closest("a");

    if (link) {
      const href = link.getAttribute("href");

      onLinkOpen(
        {
          link: normalizeLink(href),
        },
        event,
      );
      mousedownedNode = null;
    }
  });
  mindMap.on("mouseup", () => {
    if (isDragging) {
      // @ts-ignore
      mindMap.render();
    }

    isDragging = false;
    mousedownedNode = false;
  });
  mindMap.on("node_img_dblclick", (node: any, event: any) => {
    event.preventDefault();
    event.stopPropagation();
    const target = event.target;
    const href = target.getAttribute("href");
    emitter.emit("imagePreview", { visible: true, href });
  });

  mindMap.on("node_attachmentClick", (node: any, event: any) => {
    event.preventDefault();
    event.stopPropagation();
    emitter.emit("imagePreview", {
      visible: true,
      href: node._customInfo.href,
    });
  });
  mindMap.on("node_active", (node1: any) => {
    if (mindMap.renderer.activeNodeList?.length > 1) {
      deleteMindMapControls();
      const toolbar = document.getElementById(
        `excalidraw__mindmap__outer__toolbar`,
      )!;
      toolbar.style.display = "none";
      return;
    }
    const node = node1 || mindMap.renderer.activeNodeList[0];
    if (beforeActiveNode && node && beforeActiveNode.uid === node.uid) {
      return;
    }
    const zoom = callBack({ type: "zoom" });
    addMindMapControls(node, mindMap, addIcon, OFFSET, zoom);
    renderNodesToolBar(
      [node].filter((item) => !!item),
      id,
    );
    activeNode = { element: pendingmindmapElement, node };

    emitter.emit("node_active", { mindMap, node });
    callBack({
      type: "node_active",
      node,
      element: pendingmindmapElement,
    });
    beforeActiveNode = node;
  });
  mindMap.on(
    "node_dragend",
    ({ overlapNodeUid }: { overlapNodeUid?: string }) => {
      if (overlapNodeUid) {
        return;
      }
      // @ts-ignore
      const drag = mindMap.drag;
      const { autoMoveTimer } = drag.autoMove;
      drag.autoMove.clearAutoMoveTimer(autoMoveTimer);
      // @ts-ignore
      mindMap.render();
    },
  );
  // @ts-ignore
  mindMap.on("node_text_edit_change", ({ delta }) => {
    if (!delta) {
      return;
    }
    const insertOpsItem = delta.ops.find((item: any) => item.insert);
    if (insertOpsItem) {
      const insert = insertOpsItem.insert;
      if (insert === "@") {
        mindMap.renderer.textEdit.hideEditTextBox();
        callBack({
          type: "add_link",
          delta,
        });
      }
    }
  });
  // @ts-ignore
  mindMap.element = pendingmindmapElement;
  mindMapCache.set(id, mindMap);
  return mindMap;
};

// 需要手工改下这个库的这个函数
// // node_modules\simple-mind-map\src\parse\markdownTo.js
// // 将markdown转换成节点树
// export const transformMarkdownTo = (md) => {
//   const tree = fromMarkdown(md);
//   console.log(tree, md);

//   let root = {
//     data: {
//       text: "Mind map",
//     },
//     children: [],
//   };

//   let childrenQueue = [root.children];
//   let currentChildren = root.children;
//   let depthQueue = [-1];
//   let currentDepth = -1;
//   let hasH1 = false;

//   for (let i = 0; i < tree.children.length; i++) {
//     let cur = tree.children[i];

//     if (cur.type === "heading") {
//       if (!cur.children[0]) continue;

//       // 检查是否有H1标题
//       if (cur.depth === 1) {
//         hasH1 = true;
//       }

//       // 创建新节点
//       let node = {
//         data: {
//           text: getNodeText(cur),
//         },
//         children: [],
//       };

//       // 处理深度变化
//       if (cur.depth > currentDepth) {
//         // 当前深度大于上一个深度，添加为子节点
//         currentChildren.push(node);
//         childrenQueue.push(node.children);
//         currentChildren = node.children;
//         depthQueue.push(cur.depth);
//         currentDepth = cur.depth;
//       } else if (cur.depth === currentDepth) {
//         // 当前深度等于上一个深度，添加为同级节点
//         childrenQueue.pop();
//         currentChildren = childrenQueue[childrenQueue.length - 1];
//         depthQueue.pop();
//         currentDepth = depthQueue[depthQueue.length - 1];

//         currentChildren.push(node);
//         childrenQueue.push(node.children);
//         currentChildren = node.children;
//         depthQueue.push(cur.depth);
//         currentDepth = cur.depth;
//       } else {
//         // 当前深度小于上一个深度，需要回退到合适的父节点
//         while (
//           depthQueue.length > 1 &&
//           depthQueue[depthQueue.length - 1] >= cur.depth
//         ) {
//           childrenQueue.pop();
//           currentChildren = childrenQueue[childrenQueue.length - 1];
//           depthQueue.pop();
//           currentDepth = depthQueue[depthQueue.length - 1];
//         }

//         // 如果当前深度比栈中最小的深度还小，添加为根节点的子节点
//         if (cur.depth < depthQueue[depthQueue.length - 1]) {
//           root.children.push(node);
//           childrenQueue = [root.children, node.children];
//           currentChildren = node.children;
//           depthQueue = [-1, cur.depth];
//           currentDepth = cur.depth;
//         } else {
//           currentChildren.push(node);
//           childrenQueue.push(node.children);
//           currentChildren = node.children;
//           depthQueue.push(cur.depth);
//           currentDepth = cur.depth;
//         }
//       }
//     } else if (cur.type === "list") {
//       currentChildren.push(...handleList(cur));
//     }
//   }

//   // 如果没有H1标题，使用默认标题
//   if (!hasH1) {
//     return root;
//   }

//   return root.children[0] || root;
// };
