import mitt from "mitt";

type EmitterEvents = {
  [x: string]: any;
};
export const commentEmitter = mitt<EmitterEvents>();
