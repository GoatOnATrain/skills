import {makeScene2D, type Line, type Rect, type Txt} from '@canvas-commons/2d';
import {all, createRef, delay, waitFor} from '@canvas-commons/core';

import {intro as labels} from '../labels';
import {Arrow, Box, Caption, reveal, say, Title} from '../theme';

/** Fixed box height and centres, so the connector meets both box edges. */
const boxHeight = 110;
const startY = -180;
const approveY = 120;

export default makeScene2D(function* (view) {
  const title = createRef<Txt>();
  const caption = createRef<Txt>();
  const start = createRef<Rect>();
  const link = createRef<Line>();
  const approve = createRef<Rect>();

  // Build the whole frame up front, hidden, then reveal it beat by beat.
  view.add(
    <>
      <Title ref={title} text={labels.title} />
      <Box
        ref={start}
        y={startY}
        width={900}
        height={boxHeight}
        text={labels.start}
        opacity={0}
      />
      <Arrow
        ref={link}
        points={[
          [0, startY + boxHeight / 2],
          [0, approveY - boxHeight / 2],
        ]}
      />
      <Box
        ref={approve}
        kind={'human'}
        y={approveY}
        width={760}
        height={boxHeight}
        text={labels.approve}
        opacity={0}
      />
      <Caption ref={caption} />
    </>,
  );

  // Every scene after the first opens with `yield* fadeTransition(0.5);`.

  // 1. The first step appears.
  yield* all(
    title().opacity(1, 0.6),
    say(caption(), labels.captions.start),
    delay(0.3, reveal(start())),
  );
  yield* waitFor(3);

  // 2. The connector draws, then the human step appears.
  yield* all(
    say(caption(), labels.captions.approve),
    link().end(1, 0.6),
    delay(0.4, reveal(approve())),
  );
  yield* waitFor(3);
});
