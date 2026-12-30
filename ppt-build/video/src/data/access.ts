import timeline from "./timeline.json";

export type Beat = {
  id: string;
  startFrame: number;
  durFrames: number;
  audioDur: number;
  captions: { startFrame: number; endFrame: number; text: string }[];
};
export type Chapter = {
  id: string;
  index: number;
  title: string;
  startFrame: number;
  durFrames: number;
  beats: Beat[];
};

export const TL = timeline as unknown as {
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  chapters: Chapter[];
};

export const getChapter = (id: string): Chapter => {
  const c = TL.chapters.find((x) => x.id === id);
  if (!c) throw new Error(`chapter ${id} missing`);
  return c;
};

export const getBeat = (chapterId: string, beatId: string): Beat => {
  const b = getChapter(chapterId).beats.find((x) => x.id === beatId);
  if (!b) throw new Error(`beat ${beatId} missing`);
  return b;
};
