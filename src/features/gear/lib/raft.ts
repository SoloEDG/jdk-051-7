import { isRaftPlace, same } from '../../../shared/geometry';
import type { Expedition, RaftPlace, Relic, Tool } from '../../../shared/types';
import { packCount } from './pack';

export const LINTEL_ID = 'lintel';
export const CRATE_ID = 'crate';

/** 筏的唯一事实来源：门楣在筏上的那一格。没有筏时返回 null。 */
export function raftOf(doc: Expedition): RaftPlace | null {
  const lintel = doc.relics.find(relic => relic.id === LINTEL_ID);
  return lintel && isRaftPlace(lintel.place) ? lintel.place : null;
}

export function lintelRelic(doc: Expedition): Relic | undefined {
  return doc.relics.find(relic => relic.id === LINTEL_ID);
}

export function crateTool(doc: Expedition): Tool | undefined {
  return doc.tools.find(tool => tool.id === CRATE_ID);
}

/**
 * 把背囊里的板条箱翻成筏，门楣同时压到筏上。
 * 当了筏，箱子就不再给背囊提供负重加成（它的 place 不再是 pack）。
 */
export function launchRaft(doc: Expedition): { doc: Expedition; error: string } {
  if (raftOf(doc)) return { doc, error: '筏已经在水上，先把它改回背囊才能再翻。' };
  const crate = crateTool(doc);
  const lintel = lintelRelic(doc);
  if (!crate || crate.place !== 'pack') return { doc, error: '板条箱得先装进背囊，才能翻成筏。' };
  if (!lintel || lintel.place !== 'pack') return { doc, error: '只有背囊里的门楣能压到筏上。' };
  const at = { x: doc.player.x, y: doc.player.y };
  return {
    doc: {
      ...doc,
      equipped: doc.equipped === CRATE_ID ? null : doc.equipped,
      tools: doc.tools.map(tool => (tool.id === CRATE_ID ? { ...tool, place: at } : tool)),
      relics: doc.relics.map(relic =>
        relic.id === LINTEL_ID ? { ...relic, place: { raft: true, ...at } } : relic,
      ),
    },
    error: '',
  };
}

/**
 * 中途把筏改回背囊：门楣沉在“这一拍”筏所在的那一格。
 * 沉落点、该格此刻的水面与通道状态，都取自同一个 RaftPlace 与当前潮高，
 * 因此下一拍若该格上水，门楣会按同一格被冲走。
 */
export function beachRaft(
  doc: Expedition,
  height: number,
  flooded: (x: number, y: number) => boolean,
): { doc: Expedition; warning: string; error: string } {
  const raft = raftOf(doc);
  if (!raft) return { doc, warning: '', error: '现在没有筏。' };
  if (!same(doc.player, raft)) return { doc, warning: '', error: '得站在筏上，才能把筏收回背囊。' };
  if (packCount(doc) >= doc.packLimit) return { doc, warning: '', error: '背囊格满，腾不出格子装板条箱。' };
  const point = { x: raft.x, y: raft.y };
  const wet = flooded(point.x, point.y);
  const next: Expedition = {
    ...doc,
    equipped: doc.equipped === CRATE_ID ? null : doc.equipped,
    tools: doc.tools.map(tool => (tool.id === CRATE_ID ? { ...tool, place: 'pack' } : tool)),
    relics: doc.relics.map(relic =>
      relic.id === LINTEL_ID ? { ...relic, place: point } : relic,
    ),
  };
  const warning = wet
    ? `门楣沉在 ${point.x},${point.y} 的水里（潮高 ${height} 格），下一拍不退就要被冲走，快装进背囊。`
    : `门楣沉在 ${point.x},${point.y} 干出的通道上（潮高 ${height} 格）。`;
  return { doc: next, warning, error: '' };
}

/** 门楣去向的档案描述，与地图、背囊读的是同一个 place。 */
export function lintelWhereabouts(doc: Expedition): string {
  const lintel = lintelRelic(doc);
  if (!lintel) return '无门楣记录。';
  const place = lintel.place;
  if (place === 'pack') return `背囊中，${lintel.weight} 担。`;
  if (place === 'camp') return '已入营库房。';
  if (place === 'lost') return '已被潮水卷走。';
  if (isRaftPlace(place)) return `压在 ${place.x},${place.y} 的筏上。`;
  return `沉在 ${place.x},${place.y} 的格面上。`;
}
