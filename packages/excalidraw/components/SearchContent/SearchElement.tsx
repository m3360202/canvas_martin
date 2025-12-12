import React, { memo } from "react";
import { ExcalidrawTextElement } from "../../element/types";
import textIcon from "../../assets/tool_text.png";
import elementIcon from "../../assets/tool_element.png";
import commentIcon from "../../assets/commentIcon.svg";
import "./SearchContent.scss";
import { SearchedTextElement } from "./SearchContent";

interface SearchElementProps {
  searchedTextElement: ExcalidrawTextElement & {
    isComment?: boolean;
  };
  getSelectedElement: (element: SearchedTextElement) => void;
}

const SearchElement = memo(
  ({ searchedTextElement, getSelectedElement }: SearchElementProps) => {
    return (
      <div
        className="searched-element"
        onClick={() => getSelectedElement(searchedTextElement)}
      >
        <div className="icon">
          <img
            src={
              searchedTextElement.containerId
                ? elementIcon
                : searchedTextElement.isComment
                ? commentIcon
                : textIcon
            }
            alt="icon"
            style={{ width: "13px" }}
          />
        </div>
        <div className="text" title={searchedTextElement.text}>
          {searchedTextElement.isComment
            ? searchedTextElement.comments.text
            : searchedTextElement.text.replace(/[\n\s]/g, "")}
        </div>
      </div>
    );
  },
);

export default SearchElement;
