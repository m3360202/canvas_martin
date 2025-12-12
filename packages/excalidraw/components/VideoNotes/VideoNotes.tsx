import {
  CSSProperties,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import "./VideoNotes.scss";
import { Modal } from "antd";
import VideoHeader from "./VideoHeader";
import VideoContent from "./VideoContent";
import { saveElementVideoNotesAsJSON } from "../../data/json";
import { VideoNotesType } from "../../types";
import { isEmbeddableElement, isImageElement } from "../../element/typeChecks";
import VideoLocalContent from "./VideoLocalContent";

export interface VideoNotesProps {
  videoNotes: VideoNotesType;

  onVideoNotes: (element: any) => void;
  setToast: (
    toast: {
      message: string;
      closable?: boolean;
      duration?: number;
    } | null,
  ) => void;
}

const VideoNotes = memo(
  ({ videoNotes, onVideoNotes, setToast }: VideoNotesProps) => {
    const videoNotesRef = useRef<HTMLDivElement>(null);
    const videoContentRef = useRef<any>(null);

    const { visibility, type, element } = useMemo(() => {
      return { ...videoNotes };
    }, [videoNotes]);

    const [modalStyle, setMdalStyle] = useState<CSSProperties>({
      width: "70%",
      height: "70%",
    });

    const onClose = () => {
      videoContentRef.current!.pauseVideo();
      if (document.fullscreenElement) {
        document.exitFullscreen();
        onVideoNotes({ ...videoNotes, type: "model", visibility: false });
        setMdalStyle({
          width: "70%",
          height: "70%",
        });
        return;
      }
      onVideoNotes({ ...videoNotes, visibility: false });
    };
    const onCopy = async () => {
      const text = videoContentRef.current!.getCurrentElementVideoNotes();
      await navigator.clipboard.writeText(text);
      setToast({
        message: "Notes copied to clipboard.",
        closable: true,
        duration: 3000,
      });
    };
    const onExport = () => {
      const exportValues =
        videoContentRef.current!.exportCurrentElementVideoNotes();
      saveElementVideoNotesAsJSON(exportValues);
    };

    const onFullScreen = () => {
      const videoNotesElement = videoNotesRef.current;

      if (!videoNotesElement) {
        return;
      }

      // 检查当前页面是否处于全屏模式
      if (document.fullscreenElement) {
        document.exitFullscreen();
        return;
      }

      document.documentElement.requestFullscreen();
      onVideoNotes({ ...videoNotes, type: "fullScreen" });
      setMdalStyle({
        width: "100vw",
        height: "100vh",
        position: "fixed",
        top: "0",
      });
    };
    const exitFullscreen = useCallback(() => {
      if (!document.fullscreenElement) {
        onVideoNotes({ ...videoNotes, type: "model" });
        setMdalStyle({
          width: "70%",
          height: "70%",
        });
      }
    }, [onVideoNotes, videoNotes]);

    useEffect(() => {
      document.addEventListener("fullscreenchange", exitFullscreen);

      return () => {
        document.removeEventListener("fullscreenchange", exitFullscreen);
      };
    }, [exitFullscreen]);

    return (
      <div
        ref={videoNotesRef}
        className="video-notes-wrapper"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <Modal
          className="video-notes-model-wrapper"
          classNames={{
            content: type === "model" ? "" : "video-full-screen-content",
          }}
          getContainer={false}
          closable={false}
          width={type === "model" ? "70%" : "100%"}
          style={modalStyle}
          title={
            <VideoHeader
              onCopy={onCopy}
              onExport={onExport}
              onFullScreen={onFullScreen}
              onClose={onClose}
              type={type}
            />
          }
          open={visibility}
          onCancel={onClose}
          footer={false}
        >
          {isImageElement(videoNotes.element) && (
            <VideoLocalContent videoNotes={videoNotes} ref={videoContentRef} />
          )}
          {isEmbeddableElement(videoNotes.element) && (
            <VideoContent videoNotes={videoNotes} ref={videoContentRef} />
          )}
        </Modal>
      </div>
    );
  },
);

export default VideoNotes;
