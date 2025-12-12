import { CODES, KEYS } from "../keys";
import { register } from "./register";
import { GRID_SIZE } from "../constants";
import { AppState } from "../types";

export const actionToggleGridMode = register({
  name: "gridMode",
  viewMode: true,
  trackEvent: {
    category: "canvas",
    predicate: (appState) => !appState.gridSize,
  },
  perform(elements, appState) {
    return {
      appState: {
        ...appState,
        gridSize: this.checked!(appState) ? null : GRID_SIZE,
        objectsSnapModeEnabled: false,
      },
      commitToHistory: false,
    };
  },
  checked: (appState: AppState) => appState.gridSize !== null,
  predicate: (element, appState, props) => {
    return typeof props.gridModeEnabled === "undefined";
  },
  contextItemLabel: "labels.showGrid",
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.code === CODES.QUOTE,
});

export const actionShowSnapLines = register({
  name: "showSnapLines",
  viewMode: true,
  trackEvent: {
    category: "canvas",
    predicate: (appState) => !appState.gridSize,
  },
  perform(elements, appState) {
    return {
      appState: {
        ...appState,
        showSnapLines: !appState.showSnapLines,
      },
      commitToHistory: false,
    };
  },

  contextItemLabel: (elements, appState, app) => {
    return appState.showSnapLines
      ? "labels.hideSnaplines"
      : "labels.showSnaplines";
  },
});
export const actionShowAllComments = register({
  name: "showAllComments",
  viewMode: true,
  trackEvent: {
    category: "canvas",
  },
  perform(elements, appState) {
    return {
      elements,
      appState: {
        ...appState,
        allComments: {
          isAllMode: true,
          currentText:
            appState.allComments.currentText === "show" ? "hide" : "show",
        },
      },
      commitToHistory: true,
    };
  },

  contextItemLabel: (elements, appState, app) => {
    return appState.allComments.currentText === "show"
      ? "labels.showAllComments"
      : "labels.hideAllComments";
  },
});
