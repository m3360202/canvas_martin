import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import "./VideoNotes.scss";
import {
  Button,
  Form,
  Input,
  InputRef,
  Modal,
  Popconfirm,
  TimePicker,
} from "antd";
import { getEmbedLink } from "../../element/embeddable";
import { toValidURL } from "../../data/url";
import YouTube, { YouTubePlayer, YouTubeProps } from "react-youtube";
import {
  DeleteOutlined,
  EditOutlined,
  FieldTimeOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { VideoNotesType, VideoNoteType } from "../../types";
import { videoCache } from "../App";
import { mutateElement } from "../..";

export interface VideoContentProps {
  videoNotes: VideoNotesType;
}
const getCurrentHoursMinutesSeconds = (seconds: number) => {
  const currentHours = Math.floor(seconds / 3600);
  const currentMinutes = Math.floor((seconds % 3600) / 60);
  const currentSeconds = Math.floor(seconds % 60);
  return {
    currentHours,
    currentMinutes,
    currentSeconds,
  };
};

const getRemainingHoursMinutesSeconds = (seconds: number) => {
  const { currentHours, currentMinutes, currentSeconds } =
    getCurrentHoursMinutesSeconds(seconds);

  const remainingHoursRange = Array.from(
    { length: 24 - currentHours - 1 },
    (_, i) => i + currentHours + 1,
  );
  const remainingMinutesRange = Array.from(
    { length: 60 - currentMinutes - 1 },
    (_, i) => i + currentMinutes + 1,
  );
  const remainingSecondsRange = Array.from(
    { length: 60 - currentSeconds - 1 },
    (_, i) => i + currentSeconds + 1,
  );

  return {
    remainingHoursRange,
    remainingMinutesRange,
    remainingSecondsRange,
  };
};
const timeString2HoursMinutesSeconds = (timeString: string) => {
  const parts = timeString.split(":");

  // 提取小时、分钟和秒，并将它们转换为数字
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parseInt(parts[2], 10);
  return {
    hours,
    minutes,
    seconds,
  };
};
const getSpecificTimeOfDay = (
  hours: number,
  minutes: number,
  seconds: number,
) => {
  // 获取当前日期
  const currentDate = dayjs();
  // 设置指定时间
  const specificTime = currentDate.hour(hours).minute(minutes).second(seconds);
  return specificTime;
};
const getSeconds = (timestamp: number) => {
  const dayjsObject = dayjs(timestamp);
  const hours = dayjsObject.hour();
  const minutes = dayjsObject.minute();
  const seconds = dayjsObject.second();
  return hours * 3600 + minutes * 60 + seconds;
};
const getTimeText = (timestamp: number) => {
  // 使用时间戳创建dayjs对象
  const dayjsObject = dayjs(timestamp);

  const hours = dayjsObject.hour().toString().padStart(2, "0");
  const minutes = dayjsObject.minute().toString().padStart(2, "0");
  const seconds = dayjsObject.second().toString().padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
};
const groupByTimestamp = (data: string[]): string[][] => {
  const groups: string[][] = [];
  let currentGroup: string[] = [];

  data.forEach((item) => {
    if (item.startsWith("[timestamp]:")) {
      if (currentGroup.length > 0) {
        groups.push(currentGroup);
      }
      currentGroup = [item];
    } else {
      currentGroup.push(item);
    }
  });

  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  return groups;
};

const VideoContent = memo(
  forwardRef(({ videoNotes }: VideoContentProps, ref) => {
    const inputFileRef = useRef<HTMLInputElement>(null);
    const youtubeRef: YouTubePlayer = useRef(null);
    const disabledTime = useRef<any>(null);
    const inputRef = useRef<InputRef>(null);
    const videoNoteWrapperRef = useRef<HTMLDivElement>(null);

    const [form] = Form.useForm();
    const { element, src, type, visibility } = useMemo(() => {
      const src = getEmbedLink(toValidURL(videoNotes.element.link || ""));
      return { ...videoNotes, src };
    }, [videoNotes]);

    const [isReady, setIsReady] = useState(false);
    const [drawerVisible, setDrawerVisible] = useState(false);
    const [elementVideoNotes, setElementVideoNotes] = useState<VideoNoteType[]>(
      [],
    );
    const [activeNote, setActiveNote] = useState<VideoNoteType | null>(null);
    const [editedNote, setEditedNote] = useState<VideoNoteType | null>(null);

    const onChangeTimePicker = (time: any) => {
      const hours = time.hour();
      const minutes = time.minute();
      const seconds = time.second();

      youtubeRef.current.seekTo(hours * 3600 + minutes * 60 + seconds);
    };
    const confirmNote = () => {
      const fieldValues = form.getFieldsValue(true);
      const timestamp = fieldValues.time.valueOf();

      const editedNoteId = editedNote?.id;

      let newElementVideoNotes = editedNoteId
        ? elementVideoNotes.map((item) => {
            return item.id === editedNoteId
              ? {
                  ...item,
                  ...fieldValues,
                  time: timestamp,
                }
              : item;
          })
        : [
            {
              ...fieldValues,
              id: Date.now(),
              time: timestamp,
            },
            ...elementVideoNotes,
          ];
      newElementVideoNotes = newElementVideoNotes.sort(
        (a, b) => getSeconds(a.time) - getSeconds(b.time),
      );
      mutateElement(element, { videoNotes: newElementVideoNotes }, false);
      setElementVideoNotes(newElementVideoNotes);

      videoCache.set(element.id, newElementVideoNotes);
      if (!editedNoteId) {
        setActiveNote({
          ...fieldValues,
          id: Date.now(),
          time: timestamp,
        });

        setTimeout(() => {
          const children = Array.from(
            videoNoteWrapperRef.current?.children || [],
          );
          const activeChild = children.find((child) => {
            return child.classList.contains("one-note-acitve");
          });
          if (activeChild) {
            activeChild.scrollIntoView({ behavior: "smooth" });
          }
        }, 10);
      }
      setDrawerVisible(false);
    };
    const clickOneNote = (note: VideoNoteType) => {
      const { time: timestamp } = note;
      const dayjsObject = dayjs(timestamp);
      const hours = dayjsObject.hour();
      const minutes = dayjsObject.minute();
      const seconds = dayjsObject.second();
      youtubeRef.current.seekTo(hours * 3600 + minutes * 60 + seconds);
      setActiveNote(note);
    };
    const addNote = () => {
      const currentTime = youtubeRef.current.getCurrentTime();
      const { currentHours, currentMinutes, currentSeconds } =
        getCurrentHoursMinutesSeconds(currentTime);
      const timePickerValue = getSpecificTimeOfDay(
        Math.floor(currentHours),
        Math.floor(currentMinutes),
        Math.floor(currentSeconds),
      );
      form.setFieldValue("time", timePickerValue);
      setDrawerVisible(true);
    };
    const editNote = (note: VideoNoteType) => {
      const { time: timestamp, title, content } = note;
      const dayjsObject = dayjs(timestamp);
      form.setFieldsValue({
        title,
        time: dayjsObject,
        content,
      });
      setDrawerVisible(true);
      setTimeout(() => {
        setEditedNote(note);
      }, 0);
    };
    const deleteNote = (note: VideoNoteType) => {
      setElementVideoNotes(
        elementVideoNotes.filter((item: { id: string }) => item.id !== note.id),
      );
    };
    const importNote = () => {
      inputFileRef.current!.click();
    };
    const onPlayerReady: YouTubeProps["onReady"] = (event) => {
      youtubeRef.current = event.target;
      event.target.pauseVideo();
      const iframe = event.target.getIframe() as HTMLIFrameElement;
      iframe.style.width = "100%";
      iframe.style.height = "100%";

      const duration = event.target.getDuration(); //秒

      const remaining = getRemainingHoursMinutesSeconds(duration);

      disabledTime.current = {
        disabledHours: () => remaining.remainingHoursRange,
        disabledMinutes: () => remaining.remainingMinutesRange,
        disabledSeconds: () => remaining.remainingSecondsRange,
      };
      setTimeout(() => {
        setIsReady(true);
      }, 100);
    };
    const getCurrentElementVideoNotes = () => {
      const exportValues = elementVideoNotes.reduce((pre, item) => {
        return `${pre}[timestamp]:${getTimeText(item.time)}
${item.title}
${item.content}


`;
      }, "");

      return exportValues;
    };

    const exportCurrentElementVideoNotes = () => {
      const exportValues = {
        videoTitle: youtubeRef.current.videoTitle,
        pastedText: elementVideoNotes.reduce((pre, item) => {
          return `${pre}[timestamp]:${getTimeText(item.time)}
${item.title}
${item.content}


`;
        }, ""),
      };
      return exportValues;
    };

    const importCurrentElementVideoNotes = (
      event: React.ChangeEvent<HTMLInputElement>,
    ) => {
      const files = event.target.files;
      if (!files || files.length === 0) {
        return;
      }

      const file = files[0];
      const reader = new FileReader();
      reader.onload = (event: ProgressEvent<FileReader>) => {
        const fileContent = event.target?.result as any;
        if (!fileContent) {
          return;
        }

        const data = fileContent.split("\n");
        const groups = groupByTimestamp(data);

        const newElementVideoNotes = groups.map((group, index) => {
          const filterGroup =
            index === groups.length - 1
              ? group.slice(0, -3)
              : group.slice(0, -2);
          const [timestampString, title] = filterGroup;

          const hoursMinutesSeconds = timeString2HoursMinutesSeconds(
            timestampString.slice(-8),
          );
          return {
            id: `${Date.now()}${index}`,
            title,
            content: filterGroup.slice(2).join("\n"),
            time: getSpecificTimeOfDay(
              hoursMinutesSeconds.hours,
              hoursMinutesSeconds.minutes,
              hoursMinutesSeconds.seconds,
            ).valueOf(),
          };
        });
        // console.log(newElementVideoNotes, "newElementVideoNotes");

        // const newElementVideoNotes = fileContent.videoNotes.sort(
        //   (a: { currentTime: number }, b: { currentTime: number }) =>
        //     a.currentTime - b.currentTime,
        // );
        setElementVideoNotes(newElementVideoNotes);
      };
      reader.readAsText(file);
    };
    // 关闭弹窗，视频要停止播放
    const pauseVideo = () => {
      youtubeRef.current?.pauseVideo();
    };
    useImperativeHandle(ref, () => ({
      getCurrentElementVideoNotes,
      exportCurrentElementVideoNotes,
      pauseVideo,
    }));

    useEffect(() => {
      if (!drawerVisible) {
        form.setFieldsValue({
          title: "",
          time: null,
          content: "",
        });

        setEditedNote(null);
      } else {
        //光标自动激活在正文区域
        setTimeout(() => {
          inputRef.current!.focus({
            cursor: "start",
          });
        }, 100);
      }
    }, [drawerVisible]);

    useEffect(() => {
      const currentElementVideoNotes = videoCache.get(element.id) || [];
      // @ts-ignore
      setElementVideoNotes(currentElementVideoNotes);
    }, [element.id]);

    if (!element) {
      return null;
    }
    return (
      <div
        className="video-content-wrapper"
        style={{ height: type === "model" ? "60vh" : "92vh" }}
      >
        <div className="left">
          {src?.videoId && (
            <YouTube
              className="you-tube-container"
              videoId={src.videoId}
              opts={{}}
              onReady={onPlayerReady}
              style={{ display: isReady ? "block" : "none" }}
            />
          )}
        </div>
        <div className="right">
          <Modal
            title="Video Notes"
            centered
            open={drawerVisible}
            mask={false}
            closable={false}
            okText="Confirm"
            width={"28vw"}
            style={{ top: "10px", width: "28vw", left: "20vw" }}
            onOk={confirmNote}
            onCancel={() => setDrawerVisible(false)}
          >
            <Form name="basic" form={form} autoComplete="off" size="small">
              <Form.Item
                label=""
                name="title"
                style={{ display: "inline-block", width: "60%" }}
              >
                <Input style={{ padding: "0 5px" }} />
              </Form.Item>
              <Form.Item
                label=""
                name="time"
                style={{ display: "inline-block", width: "40%" }}
              >
                <TimePicker
                  showNow={false}
                  disabledTime={() => disabledTime.current}
                  onChange={onChangeTimePicker}
                />
              </Form.Item>
              <Form.Item label="" name="content">
                <Input.TextArea
                  ref={inputRef}
                  autoSize={{ minRows: 8, maxRows: 8 }}
                  style={{ whiteSpace: "initial" }}
                  placeholder="Add note..."
                />
              </Form.Item>
            </Form>
          </Modal>
          <div className="video-note-wrapper" ref={videoNoteWrapperRef}>
            {elementVideoNotes.map((item, index) => {
              const { id, title, time, content } = item;
              return (
                <div
                  className={
                    activeNote?.id === id
                      ? "one-note one-note-acitve"
                      : "one-note"
                  }
                  key={id}
                  onClick={() => {
                    clickOneNote(item);
                  }}
                  onDoubleClick={() => {
                    clickOneNote(item);
                    editNote(item);
                  }}
                >
                  <div className="one-header-right">
                    <EditOutlined
                      onClick={(e) => {
                        e.stopPropagation();
                        editNote(item);
                      }}
                    />
                    <Popconfirm
                      title="Delete the task"
                      description="Are you sure to delete?"
                      onConfirm={(e) => {
                        e?.stopPropagation();
                        deleteNote(item);
                      }}
                      okText="Yes"
                      cancelText="No"
                    >
                      <DeleteOutlined
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      />
                    </Popconfirm>
                  </div>
                  <div className="one-header">
                    <div className="one-header-left">
                      <FieldTimeOutlined />
                      {getTimeText(time)}
                    </div>
                  </div>
                  <div className="one-title">
                    <strong>{title}</strong>
                  </div>
                  <div className="one-note-content">{content}</div>
                </div>
              );
            })}
          </div>

          <div className="bottom">
            <Button onClick={addNote}> Add Note</Button>
            {elementVideoNotes.length === 0 && (
              <Button onClick={importNote}>
                Import notes
                <input
                  ref={inputFileRef}
                  className="input-file"
                  onChange={importCurrentElementVideoNotes}
                  type="file"
                  id="fileInput"
                  accept=".txt,text/plain"
                />
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }),
);

export default VideoContent;
