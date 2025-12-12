import {
  bfsWalk,
  throttle,
  checkTwoRectIsOverlap,
  // @ts-ignore
} from "simple-mind-map/src/utils";
import { KEYS } from "../keys";
import { mindMapCache, renderNodesToolBar } from "./mindMap";

// 节点选择插件
class Select {
  mindMap: any;
  rect: any;
  isMousedown: boolean;
  mouseDownX: number;
  mouseDownY: number;
  mouseMoveX: number;
  mouseMoveY: number;
  isSelecting: boolean;
  cacheActiveList: any[];

  static instanceName: string;
  //  构造函数
  constructor({ mindMap }: any) {
    this.mindMap = mindMap;
    this.rect = null;
    this.isMousedown = false;
    this.mouseDownX = 0;
    this.mouseDownY = 0;
    this.mouseMoveX = 0;
    this.mouseMoveY = 0;
    this.isSelecting = false;
    this.cacheActiveList = [];

    this.bindEvent();
  }

  //  绑定事件
  bindEvent() {
    this.onMousedown = this.onMousedown.bind(this);
    this.onMousemove = this.onMousemove.bind(this);
    this.onMouseup = this.onMouseup.bind(this);
    this.checkInNodes = throttle(this.checkInNodes, 300, this);

    // this.mindMap.on("mousedown", this.onMousedown);
    // this.mindMap.on("mousemove", this.onMousemove);
    // this.mindMap.on("mouseup", this.onMouseup);
    this.mindMap.on("node_mouseup", this.onMouseup);
  }

  // 解绑事件
  unBindEvent() {
    // this.mindMap.off("mousedown", this.onMousedown);
    // this.mindMap.off("mousemove", this.onMousemove);
    // this.mindMap.off("mouseup", this.onMouseup);
    this.mindMap.off("node_mouseup", this.onMouseup);
  }

  // 鼠标按下
  onMousedown(
    e: MouseEvent,
    scene: {
      x: number;
      y: number;
    },
  ) {
    const { readonly, mousedownEventPreventDefault } = this.mindMap.opt;
    if (readonly) {
      return;
    }
    const { useLeftKeySelectionRightKeyDrag } = this.mindMap.opt;
    if (
      !(e.ctrlKey || e.metaKey) &&
      (useLeftKeySelectionRightKeyDrag ? e.which !== 1 : e.which !== 3)
    ) {
      return;
    }
    if (mousedownEventPreventDefault) {
      e.preventDefault();
    }
    this.isMousedown = true;
    if (e[KEYS.CTRL_OR_CMD]) {
      for (const element of mindMapCache) {
        const dom = document.getElementById(
          `excalidraw__mindmap__outer${element[0]}`,
        )!;
        dom.style.pointerEvents = "none";
      }
    }

    const { element } = this.mindMap;
    this.cacheActiveList = [...this.mindMap.renderer.activeNodeList];
    const x = scene.x - element.x;
    const y = scene.y - element.y;

    this.mouseDownX = x;
    this.mouseDownY = y;
    this.createRect(x, y);
  }

  // 鼠标移动
  onMousemove(
    scene: {
      x: number;
      y: number;
    },
    zoom: number,
  ) {
    if (this.mindMap.opt.readonly) {
      return;
    }
    if (!this.isMousedown) {
      return;
    }
    const { element } = this.mindMap;

    const x = scene.x - element.x;
    const y = scene.y - element.y;

    this.mouseMoveX = x;
    this.mouseMoveY = y;
    if (
      Math.abs(x - this.mouseDownX) <= 10 &&
      Math.abs(y - this.mouseDownY) <= 10
    ) {
      return;
    }
    this.isSelecting = true;
    // 绘制矩形
    if (this.rect) {
      this.rect.plot([
        [this.mouseDownX * zoom, this.mouseDownY * zoom],
        [this.mouseMoveX * zoom, this.mouseDownY * zoom],
        [this.mouseMoveX * zoom, this.mouseMoveY * zoom],
        [this.mouseDownX * zoom, this.mouseMoveY * zoom],
      ]);
    }
    this.checkInNodes();
  }

  // 结束框选
  onMouseup() {
    if (this.mindMap.opt.readonly) {
      return;
    }
    if (!this.isMousedown) {
      return;
    }
    this.checkTriggerNodeActiveEvent();

    this.isMousedown = false;

    for (const element of mindMapCache) {
      const id = element[0];
      const mindMap = element[1];
      const dom = document.getElementById(
        `excalidraw__mindmap__outer${element[0]}`,
      )!;
      dom.style.pointerEvents = "all";
      if (mindMap.renderer.activeNodeList?.length > 0) {
        renderNodesToolBar(
          mindMap.renderer.activeNodeList.filter((item) => !!item),
          id,
        );
      }
    }

    this.cacheActiveList = [];
    if (this.rect) {
      this.rect.remove();
    }
    this.rect = null;
    setTimeout(() => {
      this.isSelecting = false;
    }, 0);
  }

  // 如果激活节点改变了，那么触发事件
  checkTriggerNodeActiveEvent() {
    const isNumChange =
      this.cacheActiveList.length !==
      this.mindMap.renderer.activeNodeList.length;
    let isNodeChange = false;
    if (!isNumChange) {
      for (let i = 0; i < this.cacheActiveList.length; i++) {
        const cur = this.cacheActiveList[i];
        if (
          !this.mindMap.renderer.activeNodeList.find(
            (item: { getData: (arg0: string) => any }) => {
              return item.getData("uid") === cur.getData("uid");
            },
          )
        ) {
          isNodeChange = true;
          break;
        }
      }
    }
    if (isNumChange || isNodeChange) {
      this.mindMap.renderer.emitNodeActiveEvent();
    }
  }

  //  创建矩形
  createRect(x: any, y: any) {
    if (this.rect) {
      this.rect.remove();
    }
    this.rect = this.mindMap.svg
      .polygon()
      .stroke({
        color: "rgb(105, 101, 219)",
        width: 0,
      })
      .fill({
        color: "rgba(0, 0, 200, 0)",
      })
      .plot([[x, y]]);
  }

  //  检测在选区里的节点
  checkInNodes() {
    const { scaleX, scaleY, translateX, translateY } =
      this.mindMap.draw.transform();
    const minx = Math.min(this.mouseDownX, this.mouseMoveX);
    const miny = Math.min(this.mouseDownY, this.mouseMoveY);
    const maxx = Math.max(this.mouseDownX, this.mouseMoveX);
    const maxy = Math.max(this.mouseDownY, this.mouseMoveY);

    const check = (node: {
      getData?: any;
      left?: any;
      top?: any;
      width?: any;
      height?: any;
    }) => {
      let { left, top, width, height } = node;
      const right = (left + width) * 1 + translateX / scaleX;
      const bottom = (top + height) * 1 + translateY / scaleY;
      left = left * 1 + translateX / scaleX;
      top = top * 1 + translateY / scaleY;
      if (
        checkTwoRectIsOverlap(minx, maxx, miny, maxy, left, right, top, bottom)
      ) {
        if (node.getData("isActive")) {
          return;
        }
        this.mindMap.renderer.addNodeToActiveList(node);
        this.mindMap.renderer.emitNodeActiveEvent();
      } else if (node.getData("isActive")) {
        if (!node.getData("isActive")) {
          return;
        }
        this.mindMap.renderer.removeNodeFromActiveList(node);
        this.mindMap.renderer.emitNodeActiveEvent();
      }
    };

    bfsWalk(this.mindMap.renderer.root, (node: any) => {
      check(node);
      // 概要节点
      if (node._generalizationList && node._generalizationList.length > 0) {
        node._generalizationList.forEach(
          (item: { generalizationNode: any }) => {
            check(item.generalizationNode);
          },
        );
      }
    });
  }

  // 是否存在选区
  hasSelectRange() {
    return this.isSelecting;
  }

  // 插件被移除前做的事情
  beforePluginRemove() {
    this.unBindEvent();
  }

  // 插件被卸载前做的事情
  beforePluginDestroy() {
    this.unBindEvent();
  }
}

Select.instanceName = "select";

export default Select;
