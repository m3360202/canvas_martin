import React, { memo } from "react";
import {
  CloseOutlined,
  CopyOutlined,
  ExportOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
} from "@ant-design/icons";
import "./VideoNotes.scss";

interface VideoHeaderProps {
  onCopy: () => void;
  onExport: () => void;
  onFullScreen: () => void;
  onClose: () => void;
  type: "model" | "fullScreen";
}

const VideoHeader = memo(
  ({ onCopy, onExport, onFullScreen, onClose, type }: VideoHeaderProps) => {
    return (
      <div className="video-header-wrapper">
        <div className="left" onClick={onFullScreen}>
          {type === "model" ? (
            <FullscreenOutlined />
          ) : (
            <FullscreenExitOutlined />
          )}
        </div>
        <div className="right">
          <ExportOutlined onClick={onExport} />
          <CopyOutlined onClick={onCopy} />
          <CloseOutlined onClick={onClose} />
        </div>
      </div>
    );
  },
);

export default VideoHeader;
