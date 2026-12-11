import {Circle, Line, Node, Rect, Txt, type RectProps} from '@canvas-commons/2d';
import {all, type Reference, type ReferenceArray} from '@canvas-commons/core';

// Swap these for the brand or diagram the film must match.
export const colour = {
  text: '#212121',
  muted: '#9E9E9E',
  card: '#F7F7F7',
  cardEdge: '#BDBDBD',
  pending: '#E0E0E0',
  ok: '#2E7D32',
  okFill: '#E8F5E9',
  okText: '#1B5E20',
  fail: '#C62828',
  failFill: '#FDECEC',
  failText: '#7F1D1D',
  human: '#1A56DB',
  humanFill: '#E8F0FE',
  humanText: '#0B2A6F',
  white: '#FFFFFF',
};

export const font = {fontFamily: 'sans-serif'};
export const mono = {fontFamily: 'monospace'};

/** Vertical position of the scene title and of the caption bar. */
export const titleY = -470;
export const captionY = 480;

export type Kind = 'step' | 'human' | 'ok' | 'fail';

/** Fill, edge and text colour of each kind of box. */
export const look: Record<Kind, {fill: string; stroke: string; text: string}> = {
  step: {fill: colour.white, stroke: colour.cardEdge, text: colour.text},
  human: {fill: colour.humanFill, stroke: colour.human, text: colour.humanText},
  ok: {fill: colour.okFill, stroke: colour.ok, text: colour.okText},
  fail: {fill: colour.failFill, stroke: colour.fail, text: colour.failText},
};

const iconSize = 52;
const padding = 28;
const gap = 20;

/** A white tick inside a filled circle. Pass `end={0}` to draw it later. */
export function Tick({ref, end = 1}: {ref?: Reference<Line>; end?: number}) {
  return (
    <Line
      ref={ref}
      layout={false}
      points={[
        [-11, 1],
        [-3, 10],
        [12, -9],
      ]}
      stroke={colour.white}
      lineWidth={5}
      lineCap={'round'}
      lineJoin={'round'}
      end={end}
    />
  );
}

/** A white cross inside a filled circle. Each stroke is one `Line`. */
export function Cross({refs, end = 1}: {refs?: ReferenceArray<Line>; end?: number}) {
  return (
    <>
      {[
        [
          [-10, -10],
          [10, 10],
        ],
        [
          [10, -10],
          [-10, 10],
        ],
      ].map(points => (
        <Line
          ref={refs}
          layout={false}
          points={points as [number, number][]}
          stroke={colour.white}
          lineWidth={5}
          lineCap={'round'}
          end={end}
        />
      ))}
    </>
  );
}

/** The person icon that marks a step a human takes. */
export function Person({size = iconSize}: {size?: number}) {
  const s = size / iconSize;
  return (
    <Circle size={size} fill={colour.human}>
      <Circle layout={false} y={-9 * s} size={18 * s} fill={colour.white} />
      <Rect
        layout={false}
        y={13 * s}
        width={30 * s}
        height={15 * s}
        radius={[8 * s, 8 * s, 2 * s, 2 * s]}
        fill={colour.white}
      />
    </Circle>
  );
}

/** The icon that leads a box of the given kind, if that kind has one. */
function Icon({kind}: {kind: Kind}) {
  if (kind === 'human') return <Person />;
  if (kind === 'ok')
    return (
      <Circle size={iconSize} fill={colour.ok}>
        <Tick />
      </Circle>
    );
  if (kind === 'fail')
    return (
      <Circle size={iconSize} fill={colour.fail}>
        <Cross />
      </Circle>
    );
  return null;
}

export interface BoxProps extends RectProps {
  ref?: Reference<Rect>;
  kind?: Kind;
  text: string;
  /** A second, smaller line, such as a branch name. */
  detail?: string;
  /** Set the detail line in a monospace font, for code such as a branch name. */
  code?: boolean;
  width: number;
  fontSize?: number;
}

/**
 * A rounded box with wrapped text. Human, ok and fail boxes lead with an icon,
 * so a viewer can tell them apart without relying on colour alone.
 */
export function Box({
  ref,
  kind = 'step',
  text,
  detail,
  code = false,
  width,
  fontSize = 34,
  ...rest
}: BoxProps) {
  const style = look[kind];
  const hasIcon = kind !== 'step';
  const textWidth = width - 2 * padding - (hasIcon ? iconSize + gap : 0);
  return (
    <Rect
      ref={ref}
      width={width}
      radius={kind === 'human' ? 48 : 16}
      fill={style.fill}
      stroke={style.stroke}
      lineWidth={kind === 'step' ? 3 : 4}
      layout
      direction={'row'}
      alignItems={'center'}
      justifyContent={'center'}
      padding={padding}
      gap={gap}
      {...rest}
    >
      {hasIcon ? <Icon kind={kind} /> : null}
      <Rect layout direction={'column'} gap={10}>
        <Txt
          {...font}
          width={textWidth}
          textWrap
          textAlign={hasIcon ? 'left' : 'center'}
          fontSize={fontSize}
          fontWeight={kind === 'step' ? 400 : 700}
          fill={style.text}
          text={text}
        />
        {detail ? (
          <Txt
            {...(code ? mono : font)}
            width={textWidth}
            textWrap
            textAlign={hasIcon ? 'left' : 'center'}
            fontSize={fontSize - 8}
            fill={style.text}
            text={detail}
          />
        ) : null}
      </Rect>
    </Rect>
  );
}

/** A connector with an arrowhead. It starts undrawn: animate `end` to 1. */
export function Arrow({
  ref,
  points,
  dashed = false,
}: {
  ref?: Reference<Line>;
  points: [number, number][];
  dashed?: boolean;
}) {
  return (
    <Line
      ref={ref}
      points={points}
      radius={12}
      stroke={colour.cardEdge}
      lineWidth={4}
      lineDash={dashed ? [14, 10] : undefined}
      endArrow
      arrowSize={14}
      end={0}
    />
  );
}

/** The scene title along the top of the frame. */
export function Title({ref, text}: {ref?: Reference<Txt>; text: string}) {
  return (
    <Txt
      ref={ref}
      {...font}
      y={titleY}
      fontSize={48}
      fontWeight={700}
      fill={colour.text}
      text={text}
      opacity={0}
    />
  );
}

/** The burnt-in caption bar along the bottom of the frame. */
export function Caption({ref}: {ref: Reference<Txt>}) {
  return (
    <Rect
      y={captionY}
      width={1920}
      height={120}
      fill={colour.text}
      layout
      justifyContent={'center'}
      alignItems={'center'}
    >
      <Txt
        ref={ref}
        {...font}
        width={1760}
        textWrap
        textAlign={'center'}
        fontSize={36}
        fill={colour.white}
        text={''}
        opacity={0}
      />
    </Rect>
  );
}

/** Replace the caption: fade the old text out and the new text in. */
export function* say(caption: Txt, text: string) {
  yield* caption.opacity(0, 0.2);
  caption.text(text);
  yield* caption.opacity(1, 0.25);
}

/** Show a node: fade it in from slightly smaller. */
export function* reveal(node: Node, duration = 0.5) {
  node.scale(0.94);
  yield* all(node.opacity(1, duration), node.scale(1, duration));
}

/** A short label on a connector, such as "yes" or "upgrade PR only". */
export function EdgeLabel({
  ref,
  text,
  x,
  y,
}: {
  ref?: Reference<Txt>;
  text: string;
  x: number;
  y: number;
}) {
  return (
    <Txt
      ref={ref}
      {...font}
      x={x}
      y={y}
      fontSize={28}
      fontStyle={'italic'}
      fill={colour.text}
      text={text}
      opacity={0}
    />
  );
}
