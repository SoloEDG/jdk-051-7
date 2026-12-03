import { adjacent, cellAt, isPoint, isRaftPlace, same } from '../../../shared/geometry';
import type { Expedition, Point } from '../../../shared/types';
import { raftOf } from '../../gear/lib/raft';
import { walkableKind } from '../model/grid';
import { isWet } from './flood';

export function canStand(doc: Expedition, point: Point, height: number): boolean {
  const cell = cellAt(doc, point.x, point.y);
  if (!cell || !cell.revealed) return false;
  if (!walkableKind(cell.trueKind)) return false;
  return !isWet(doc, point.x, point.y, height);
}

export function canStep(doc: Expedition, to: Point, height: number): boolean {
  if (!adjacent(doc.player, to)) return false;
  return canStand(doc, to, height);
}

/**
 * 筏载着门楣随人走：人站在筏上时，筏与人一起挪到相邻格。
 * 筏在水里要靠潮——目标格此刻必须上水；筏搁浅时原地不动（人也下不了水）。
 * 砌体格与外海格挡筏，通道与被潮水淹没的低地放行。
 */
export function stepTo(doc: Expedition, to: Point, height: number): Expedition | null {
  if (!adjacent(doc.player, to)) return null;
  const cell = cellAt(doc, to.x, to.y);
  if (!cell || !cell.revealed || !walkableKind(cell.trueKind)) return null;

  const raft = raftOf(doc);
  const riding = raft !== null && same(doc.player, raft);
  if (riding) {
    if (!isWet(doc, to.x, to.y, height)) return null;
    const rafted = { raft: true, x: to.x, y: to.y } as const;
    return {
      ...doc,
      player: { x: to.x, y: to.y },
      relics: doc.relics.map(relic =>
        isRaftPlace(relic.place) && same(relic.place, raft) ? { ...relic, place: rafted } : relic,
      ),
      tools: doc.tools.map(tool => {
        if (tool.id !== 'crate' || !isPoint(tool.place) || !same(tool.place, raft)) return tool;
        return { ...tool, place: { x: to.x, y: to.y } };
      }),
    };
  }

  if (isWet(doc, to.x, to.y, height)) return null;
  return { ...doc, player: { x: to.x, y: to.y } };
}
