import { memo, useEffect, useRef, useState } from "react";
import "./MindMap.scss";
import {
  Input,
  Modal,
  Image as AntdImage,
  Radio,
  RadioChangeEvent,
} from "antd";
import { NonDeletedExcalidrawElement } from "../../element/types";
import { AppState } from "../../types";
import { emitter } from "../../element/mindMap";
// @ts-ignore
import { getTextFromHtml } from "simple-mind-map/src/utils";

interface MindMapProps {
  visibleElements: readonly NonDeletedExcalidrawElement[];
  appState: Readonly<AppState>;
  modal: {
    visible: boolean;
    type: "link" | "image";
    delta?: any;
  };
}

const MindMap = memo(({ visibleElements, modal }: MindMapProps) => {
  const [selectedMindmap, setSelectedMindmap] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState({
    visible: false,
    href: "",
  });
  const [link, setlink] = useState("");
  const [linkLabel, setlinkLabel] = useState("");
  const [image, setImage] = useState("");
  const [imageLabel, setImageLabel] = useState("");
  const [selectedNode, setSelectedNode] = useState<any>(null);
  const [mode, setMode] = useState<string>("insertion");

  const handleOk = () => {
    if (modal.type === "link") {
      if (!link || !linkLabel) {
        return;
      }
      selectedNode.setHyperlink(link, linkLabel);
      const { delta } = modal;
      if (delta) {
        const currentText = getTextFromHtml(selectedNode.getData().text);
        const ops = delta.ops;
        const retainOpsItem = ops.find((item: any) => item.retain);

        const isSetlinkLabel = currentText.length === 1 && currentText === "@";
        const text = isSetlinkLabel
          ? linkLabel
          : currentText
              .split("")
              .filter((item: any, index: number) => {
                if (retainOpsItem) {
                  if (index === retainOpsItem.retain) {
                    return false;
                  }
                }
                return true;
              })
              .join("");

        selectedNode.setText(text);
      }

      handleCancel();

      return;
    }
    if (mode === "insertion") {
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
        selectedNode.setImage({
          url: image,
          title: imageLabel,
          width: 150, // 图片的宽高也不能少
          height: scale * size.height,
          custom: true,
        });
      });
      handleCancel();
      return;
    }

    selectedNode.setAttachment({
      url: image,
      title: imageLabel,
    });
    selectedNode._customInfo = {
      href: image,
      title: imageLabel,
    };

    handleCancel();
  };

  const handleCancel = () => {
    setIsModalOpen(false);
  };
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) {
      return;
    }

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      setImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleModeChange = (e: RadioChangeEvent) => {
    setMode(e.target.value);
  };

  useEffect(() => {
    const { visible, type } = modal;
    setIsModalOpen(visible);
    return () => {};
  }, [modal]);

  useEffect(() => {
    if (!isModalOpen) {
      setlink("");
      setlinkLabel("");
    }
  }, [isModalOpen]);

  useEffect(() => {
    emitter.on("node_active", (data) => {
      const { mindMap, node } = data;
      setSelectedMindmap(mindMap);
      setSelectedNode(node);
    });
    emitter.on("imagePreview", (data) => {
      setImagePreview(data);
    });

    return () => {
      emitter.all.clear();
    };
  }, []);

  return (
    <div className="mind-map-wrapper" onMouseDown={(e) => e.stopPropagation()}>
      <AntdImage
        width={200}
        style={{ display: "none" }}
        src=""
        preview={{
          destroyOnClose: true,
          visible: imagePreview.visible,
          src: imagePreview.href,
          onVisibleChange: (value) => {
            setImagePreview({ visible: value, href: "" });
          },
        }}
      />

      <Modal
        style={{ zIndex: 99999999999 }}
        title={modal.type}
        open={isModalOpen}
        onOk={handleOk}
        onCancel={handleCancel}
      >
        {modal.type === "link" ? (
          <div className="item">
            <span>链接</span>
            <Input
              placeholder=""
              value={link}
              onChange={(e) => {
                setlink(e.target.value);
              }}
            />

            <span>名称</span>
            <Input
              value={linkLabel}
              placeholder=""
              onChange={(e) => setlinkLabel(e.target.value)}
            />
          </div>
        ) : (
          <div className="item">
            {/* <br />
            <span>方式二：链接</span>
            <Input
              placeholder=""
              onChange={(e) => {
                setImage(e.target.value);
              }}
            /> */}

            <div>名称</div>
            <Input
              placeholder=""
              value={imageLabel}
              onChange={(e) => setImageLabel(e.target.value)}
            />
            <br />
            <br />
            <div>模式</div>
            <Radio.Group onChange={handleModeChange} value={mode}>
              <Radio value={"insertion"}>嵌入</Radio>
              <Radio value={"icon"}>图标</Radio>
            </Radio.Group>
            <br />
            <br />

            <>
              <div>文件</div>
              <input
                onChange={handleFileChange}
                type="file"
                id="fileInput"
                accept="image/*"
              />
            </>
          </div>
        )}
      </Modal>
    </div>
  );
});

export default MindMap;
