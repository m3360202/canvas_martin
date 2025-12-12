import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Input } from "antd";
import "./SearchContent.scss";
import { SearchOutlined } from "@ant-design/icons";
import { debounce } from "../../utils";
import { SEARCH_TIMEOUT } from "../../constants";
import {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "../../element/types";
import Spinner from "../Spinner";
import SearchElement from "./SearchElement";
import {
  isMindmapElement,
  isStickyNotesElement,
  isTextElement,
} from "../../element/typeChecks";
import { uniqBy } from "lodash";
// @ts-ignore
import { getTextFromHtml } from "simple-mind-map/src/utils";

function findTextWithChar(
  json: { data: { text: string }; children: string | any[] },
  char: any,
): { text: string }[] {
  let results: { text: string }[] = [];

  // 检查当前节点的text是否包含指定的字符
  let text = "";
  if (json.data && json.data.text) {
    text = getTextFromHtml(json.data.text);
  }

  if (text && text.toLowerCase().includes(char.toLowerCase())) {
    results.push({ ...json.data, text });
  }

  // 遍历当前节点的子节点
  if (json.children && json.children.length > 0) {
    for (const child of json.children) {
      results = results.concat(findTextWithChar(child, char));
    }
  }

  return results;
}

export interface SearchedTextElement extends ExcalidrawTextElement {
  container?: NonDeletedExcalidrawElement;
  containerType?: string;
}

interface SearchContentProps {
  searchContent: {
    visible: boolean;
  };
  canvasElements: readonly NonDeletedExcalidrawElement[];
  onSearch: (
    type: "select" | "deselect",
    elements: SearchedTextElement[] | NonDeletedExcalidrawElement[],
  ) => void;
}

const SearchContent = memo(
  ({ searchContent, canvasElements, onSearch }: SearchContentProps) => {
    const [inputValue, setInputValue] = useState("");
    const [loading, setLoading] = useState(false);
    const [searchResultPanelVisible, setSearchResultPanelVisible] =
      useState(false);
    const [searchedTextElements, setSearchedTextElements] = useState<
      SearchedTextElement[]
    >([]);

    const { canvasTextElements, canvasTextElementsIds } = useMemo(() => {
      const canvasTextElements = canvasElements.filter(
        (item) =>
          isTextElement(item) ||
          isStickyNotesElement(item) ||
          isMindmapElement(item) ||
          item.comments.text,
      ) as any[];

      const canvasTextElementsIds =
        canvasTextElements?.reduce((accumulator, current) => {
          return accumulator + current.id;
        }, "") || "";
      return { canvasTextElements, canvasTextElementsIds };
    }, [canvasElements]);

    const getSelectedElement = useCallback(
      (element: SearchedTextElement) => {
        const selectedElement = element.container ? element.container : element;

        onSearch("select", [selectedElement]);
      },
      [onSearch],
    );

    const getAllSelectedElement = useCallback(() => {
      let selectedElements = searchedTextElements.map((element) => {
        return element.container ? element.container : element;
      });
      selectedElements = uniqBy(selectedElements, "id");

      onSearch("select", selectedElements);
    }, [onSearch, searchedTextElements]);

    const changeSearchContent = debounce((event) => {
      setInputValue(event.target.value);
    }, SEARCH_TIMEOUT);

    useEffect(() => {
      if (!inputValue) {
        onSearch("deselect", []);
        setSearchResultPanelVisible(false);
        return;
      }
      // 当inputValue变化时，设置loading为true
      setSearchResultPanelVisible(true);
      setLoading(true);
      const newTimeoutId: NodeJS.Timeout = setTimeout(() => {
        onSearch("deselect", []);

        const searchedTextElements: SearchedTextElement[] = [];
        canvasTextElements.forEach((item) => {
          if (isTextElement(item)) {
            const text = item.text
              .split("")
              .filter((char: string) => !["\n", " "].includes(char))
              .join("");
            if (
              text.toLocaleLowerCase().includes(inputValue.toLocaleLowerCase())
            ) {
              // 找到含有文字的元素
              const element: SearchedTextElement = { ...item };
              // 如果是元素内得文字
              if (item.containerId) {
                const container = canvasElements.find(
                  (iten) => iten.id === item.containerId,
                );
                element.container = container;
                element.containerType = container?.type;
              }
              searchedTextElements.push(element);
            }
          } else if (item.type === "mindmap") {
            // @ts-ignore
            const result = findTextWithChar(item.data, inputValue);

            result.forEach((node) => {
              const element: SearchedTextElement = { ...item, ...node };
              searchedTextElements.push(element);
            });
          } else if (isStickyNotesElement(item)) {
            const text = getTextFromHtml(item.value)
              .split("")
              .filter((char: string) => !["\n", " "].includes(char))
              .join("");
            if (
              text.toLocaleLowerCase().includes(inputValue.toLocaleLowerCase())
            ) {
              // 找到含有文字的元素
              const element = {
                ...item,
                text,
              } as unknown as SearchedTextElement;
              searchedTextElements.push(element);
            }
          }

          if (
            item.comments.text &&
            item.comments.text
              .toLocaleLowerCase()
              .includes(inputValue.toLocaleLowerCase())
          ) {
            const element: SearchedTextElement & {
              uid: string;
              isComment: boolean;
            } = {
              ...item,
              uid: `${item.id}_comment`,
              isComment: true,
            };
            searchedTextElements.push(element);
          }
        });

        setSearchedTextElements(searchedTextElements);
        setLoading(false);
      }, 300);

      return () => clearTimeout(newTimeoutId);
    }, [inputValue, canvasTextElementsIds]); //根据搜索条件和文本元素依赖更新

    return (
      <div
        className="search-content-wrapper"
        style={{ display: searchContent.visible ? "block" : "none" }}
      >
        <Input
          // value={inputValue}
          className="search-input"
          placeholder="Search content"
          prefix={
            <SearchOutlined className="site-form-item-icon" rev={undefined} />
          }
          onChange={changeSearchContent}
        />
        {((
          searchResultPanelVisible: boolean,
          loading: boolean,
          searchedTextElements: SearchedTextElement[],
        ) => {
          if (!searchResultPanelVisible) {
            return null;
          }
          if (loading) {
            return (
              <div className="result-panel">
                <div className="loading">
                  <Spinner />
                </div>
              </div>
            );
          }
          if (searchedTextElements.length === 0) {
            return (
              <div className="result-panel">
                <div className="empty"> No results</div>
              </div>
            );
          }

          return (
            <div className="result-panel">
              {searchedTextElements.length > 1 && (
                <div className="operate-all">
                  <span>{searchedTextElements.length} &thinsp; results</span>
                  <span
                    className="select-all"
                    onClick={() => getAllSelectedElement()}
                  >
                    Select all
                  </span>
                </div>
              )}
              {searchedTextElements.map((item) => {
                return (
                  <SearchElement
                    searchedTextElement={item}
                    // @ts-ignore
                    key={item.uid || item.id}
                    getSelectedElement={getSelectedElement}
                  />
                );
              })}
            </div>
          );
        })(searchResultPanelVisible, loading, searchedTextElements)}
      </div>
    );
  },
);

export default SearchContent;
