import React from "react";
import { Composition } from "remotion";
import { Main } from "./scenes/Main";
import { Chapter } from "./scenes/Chapter";
import { TL } from "./data/access";
import "./fonts";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Main"
        component={Main}
        durationInFrames={TL.totalFrames}
        fps={TL.fps}
        width={TL.width}
        height={TL.height}
      />
      {TL.chapters.map((c) => (
        <Composition
          key={c.id}
          id={`Ch${c.index}`}
          component={() => <Chapter id={c.id} />}
          durationInFrames={c.durFrames}
          fps={TL.fps}
          width={TL.width}
          height={TL.height}
        />
      ))}
    </>
  );
};
