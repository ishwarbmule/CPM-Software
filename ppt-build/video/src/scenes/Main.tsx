import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { TL } from "../data/access";
import { Chapter } from "./Chapter";

export const Main: React.FC = () => (
  <AbsoluteFill style={{ background: "#070B10" }}>
    {TL.chapters.map((c) => (
      <Sequence key={c.id} from={c.startFrame} durationInFrames={c.durFrames}>
        <Chapter id={c.id} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
