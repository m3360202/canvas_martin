import { SetStateAction, memo, useMemo, useState } from "react";
import { ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { Button, Dropdown, MenuProps } from "antd";
import "./SlidesBar.scss";
import { DisplayMode } from "../../types";
import { ExcalidrawFrameLikeElement } from "../../element/types";

interface SlidesBarProps {
  displayMode: DisplayMode;
  frames: readonly ExcalidrawFrameLikeElement[];
  changePreviewFrame: (
    frame: ExcalidrawFrameLikeElement,
    frameIndex: number,
  ) => void;
}

const SlidesBar = memo(
  ({ displayMode, frames, changePreviewFrame }: SlidesBarProps) => {
    const [frameIndex, setFrameIndex] = useState(0);

    const changeFrame = (frameIndex: number) => {
      changePreviewFrame(frames[frameIndex], frameIndex);
      setFrameIndex(frameIndex);
    };
    const handleMenuClick: MenuProps["onClick"] = (e) => {
      const frameIndex = frames.findIndex((frame) => frame.id === e.key);
      changeFrame(frameIndex);
    };

    const frameItems: MenuProps["items"] = useMemo(() => {
      return frames.map((frame, index) => ({
        key: frame.id,
        label: `Frame${index + 1}`,
        onClick: handleMenuClick,
      }));
    }, [frames]);

    if (!frames.length) {
      return null;
    }
    return (
      <div className="slides-bar">
        <Button
          type="primary"
          disabled={!frameIndex}
          icon={<ArrowLeftOutlined rev={undefined} />}
          onClick={() => {
            changeFrame(frameIndex - 1);
          }}
        />

        <Dropdown
          menu={{ items: frameItems }}
          placement="top"
          arrow={{ pointAtCenter: true }}
        >
          <Button type="text">{`Frame${frameIndex + 1}/${
            frames.length
          }`}</Button>
        </Dropdown>
        <Button
          type="primary"
          disabled={frameIndex === frames.length - 1}
          icon={<ArrowRightOutlined rev={undefined} />}
          onClick={() => {
            changeFrame(frameIndex + 1);
          }}
        />
      </div>
    );
  },
);

export default SlidesBar;
