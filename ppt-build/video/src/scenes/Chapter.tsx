import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { GRAD_BG } from "../theme";
import { TL, getChapter, type Chapter as TChapter } from "../data/access";
import { ChapterAudio, ChapterCaptions, ChapterIntro, ProgressBar, TopChrome } from "../components/chrome";
import { SceneCh1 } from "./Ch1";
import { SceneCh2 } from "./Ch2";
import { SceneCh3 } from "./Ch3";
import { SceneCh4 } from "./Ch4";
import { SceneCh5 } from "./Ch5";
import { SceneCh6 } from "./Ch6";
import { SceneCh7 } from "./Ch7";
import { SceneCh8 } from "./Ch8";

const scenes: Record<string, React.FC<{ chapter: TChapter }>> = {
  ch1: SceneCh1,
  ch2: SceneCh2,
  ch3: SceneCh3,
  ch4: SceneCh4,
  ch5: SceneCh5,
  ch6: SceneCh6,
  ch7: SceneCh7,
  ch8: SceneCh8,
};

/** One chapter, rendered chapter-locally (frames start at 0). */
export const Chapter: React.FC<{ id: string }> = ({ id }) => {
  const chapter = getChapter(id);
  const Scene = scenes[id];
  return (
    <AbsoluteFill style={{ background: GRAD_BG }}>
      <Scene chapter={chapter} />
      <ChapterCaptions chapter={chapter} />
      <ChapterIntro chapter={chapter} />
      <TopChrome chapter={chapter} />
      <ProgressBar chapter={chapter} />
      <ChapterAudio chapter={chapter} />
    </AbsoluteFill>
  );
};

/** Full 600s composition: every chapter at its absolute offset. */
export const Main: React.FC = () => (
  <>
    {TL.chapters.map((c) => (
      <Sequence key={c.id} from={c.startFrame} durationInFrames={c.durFrames}>
        <Chapter id={c.id} />
      </Sequence>
    ))}
  </>
);
