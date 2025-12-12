import { newElementWith } from "..";
import { DuplicateIcon } from "../components/icons";
import { ToolButton } from "../components/ToolButton";
import { ExcalidrawElement } from "../element/types";
import { changeProperty } from "./actionProperties";
import { register } from "./register";

export const actionAddComment = register({
  name: "actionAddComment",
  trackEvent: { category: "element" },
  perform: (elements, appState, value, app) => {
    const selected: ExcalidrawElement[] = [];

    return {
      elements: changeProperty(elements, appState, (el) => {
        const newElement = newElementWith(el, {
          comments: {
            ...el.comments,
            status: "expansion",
          },
        });
        selected.push(newElement);
        return newElement;
      }),
      appState: {
        ...appState,
        comments: { selected, actionType: "click" },
        allComments: {
          isAllMode: false,
          currentText: "show",
        },
      },
      commitToHistory: true,
    };
  },
  contextItemLabel: "Comment",
  PanelComponent: ({ elements, appState, updateData }) => (
    <ToolButton
      type="button"
      icon={DuplicateIcon}
      title={`Comment`}
      aria-label={`Comment`}
      onClick={() => updateData(null)}
    />
  ),
});
