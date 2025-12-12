import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./Comment.scss";
import { NonDeletedExcalidrawElement } from "../../element/types";
import { AppState } from "../../types";
import { mutateElement } from "../..";
import {
  CheckOutlined,
  CloseOutlined,
  DashOutlined,
  ExclamationCircleFilled,
} from "@ant-design/icons";
import TextArea from "antd/es/input/TextArea";
import { Dropdown, InputRef, MenuProps, Modal, Space } from "antd";
import { commentEmitter } from "../eventBus";
import { KEYS } from "../../keys";

interface CommentProps {
  element: NonDeletedExcalidrawElement;
  appState: Readonly<AppState>;
  setAppState: React.Component<any, AppState>["setState"];
}

const CommentModal = memo(
  ({ element, appState, setAppState }: CommentProps) => {
    const inputRef = useRef<InputRef>(null);
    const inputLastValue = useRef<string>(element.comments.text);
    // 不显示，edit，more
    const [header, setHeader] = useState<"more" | "edit" | null>(null);
    const [value, setValue] = useState(element.comments.text);

    const items: MenuProps["items"] = [
      {
        label: <span>Edit comment</span>,
        key: `edit${element.id}`,
        onClick: () => {
          setHeader("edit");

          setTimeout(() => {
            inputRef.current!.focus({
              cursor: "end",
            });
          }, 0);
        },
      },
      {
        label: <span>Delete comment</span>,
        key: `delete${element.id}`,
        onClick: () => {
          Modal.confirm({
            title: "Do you want to delete these comments?",
            icon: <ExclamationCircleFilled rev={undefined} />,

            onOk() {
              mutateElement(element, {
                comments: {
                  status: "uncreated",
                  text: "",
                },
              });
              setAppState({
                comments: {
                  selected: [],
                  actionType: null,
                },
              });
            },
          });
        },
      },
    ];

    useLayoutEffect(() => {
      // 如果 actionType 不是 "click"，则设置 header 为 null，否则设置为 "edit"
      const headerValue =
        appState.comments.actionType !== "click" ? null : "edit";
      setHeader(headerValue);

      // 清理函数，确保在组件卸载时 header 被设置为 null
      return () => {
        setHeader(null);
      };
    }, [appState.comments.actionType]);

    useEffect(() => {
      if (header === "edit") {
        inputRef.current?.focus({
          cursor: "end",
        });
      }
    }, [header]);

    const changeValue = (data: any) => {
      mutateElement(element, {
        comments: {
          status: "expansion",
          text: value,
        },
      });

      inputLastValue.current = value;
      setHeader("more");
    };
    useEffect(() => {
      commentEmitter.on(`comment${element.id}`, changeValue);
      return () => {
        commentEmitter.off(`comment${element.id}`, changeValue);
      };
    }, [changeValue]);

    return (
      <div id={`comment-${element.id}`}>
        <div className="header">
          <div
            style={{
              display: header ? "block" : "none",
              height: "100%",
            }}
          >
            {header === "edit" ? (
              <div className="edit">
                <CloseOutlined
                  style={{ marginRight: "10px" }}
                  onClick={() => {
                    setValue(inputLastValue.current);
                    setHeader("more");
                  }}
                  rev={undefined}
                />
                <CheckOutlined
                  onClick={() => {
                    mutateElement(element, {
                      comments: {
                        status: "expansion",
                        text: value,
                      },
                    });
                    inputLastValue.current = value;
                    setHeader("more");
                  }}
                  rev={undefined}
                />
              </div>
            ) : (
              <div className="more">
                <Dropdown menu={{ items }} trigger={["click"]}>
                  <Space>
                    <DashOutlined rev={undefined} />
                  </Space>
                </Dropdown>
              </div>
            )}
          </div>
        </div>
        <div className="input">
          {header === "edit" ? (
            <TextArea
              className="excalidraw-wysiwyg"
              // @ts-ignore
              style={{ whiteSpace: "wrap" }}
              id={`comment-input-${element.id}`}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
              }}
              // onPressEnter={(e) => {
              //   if (e.key === KEYS.ENTER && !e.shiftKey) {
              //     e.preventDefault();
              //     mutateElement(element, {
              //       comments: {
              //         status: "expansion",
              //         text: value,
              //       },
              //     });
              //     inputLastValue.current = value;
              //     setHeader("more");
              //   }
              // }}
              ref={inputRef}
              placeholder="Enter comment here"
              autoSize={{ minRows: 2, maxRows: 10 }}
            />
          ) : (
            <div
              className="ehibition"
              onDoubleClick={() => {
                if (appState.allComments.isAllMode) {
                  //多选模式下，点击图标，退出多选模式，走正常的点击评论

                  setAppState(
                    {
                      allComments: {
                        isAllMode: false,
                        currentText: "show",
                      },
                    },
                    () => {
                      setAppState({
                        comments: {
                          actionType: "click",
                          selected: [element],
                        },
                      });
                    },
                  );
                }

                setHeader("edit");
                setTimeout(() => {
                  inputRef.current!.focus({
                    cursor: "all",
                  });
                }, 0);
              }}
            >
              {inputLastValue.current.split("").map((item) => {
                if (item === "\n") {
                  return <br />;
                }
                return item;
              })}
            </div>
          )}
        </div>
      </div>
    );
  },
);

export default CommentModal;
