import { isPoint, isRaftPlace } from '../../../shared/geometry';
import type { Expedition } from '../../../shared/types';
import { atCamp, carriedWeight, onGroundRelic, onGroundTool, packCount, packedTools, weightCap } from '../lib/pack';
import { CRATE_ID, raftOf } from '../lib/raft';

export function startingTools(): Expedition['tools'] {
  return [
    { id: 'probe', name: '探针', role: 'probe', durability: 8, place: 'pack' },
    { id: 'pick', name: '短镐', role: 'pick', durability: 6, place: 'pack' },
    { id: 'crate', name: '板条箱', role: 'crate', durability: 12, place: 'camp' },
  ];
}

export function equipTool(doc: Expedition, id: string): Expedition {
  const tool = doc.tools.find(item => item.id === id);
  if (!tool) return doc;
  if (tool.place !== 'pack' && !(isPoint(tool.place) && tool.place.x === doc.player.x && tool.place.y === doc.player.y)) {
    return doc;
  }
  return { ...doc, equipped: id };
}

export function takeItem(doc: Expedition, id: string): { doc: Expedition; error: string } {
  const relic = onGroundRelic(doc).find(item => item.id === id);
  const tool = onGroundTool(doc).find(item => item.id === id);
  if (!relic && !tool) return { doc, error: '脚下没有这件东西。' };
  if (packCount(doc) >= doc.packLimit) return { doc, error: '背囊格已满。' };
  if (relic && carriedWeight(doc) + relic.weight > weightCap(doc)) {
    return { doc, error: `再装 ${relic.name} 会超过 ${weightCap(doc)} 担。` };
  }
  if (relic) {
    return {
      doc: { ...doc, relics: doc.relics.map(item => (item.id === id ? { ...item, place: 'pack' } : item)) },
      error: '',
    };
  }
  return {
    doc: { ...doc, tools: doc.tools.map(item => (item.id === id ? { ...item, place: 'pack' } : item)) },
    error: '',
  };
}

export function dropItem(doc: Expedition, id: string): Expedition {
  const at = { x: doc.player.x, y: doc.player.y };
  return {
    ...doc,
    equipped: doc.equipped === id ? null : doc.equipped,
    // 筏上的门楣只能经“筏改回背囊”沉落，放下按钮不处理筏位。
    relics: doc.relics.map(item =>
      item.id === id && item.place === 'pack' ? { ...item, place: at } : item,
    ),
    tools: doc.tools.map(item => (item.id === id && item.place === 'pack' ? { ...item, place: at } : item)),
  };
}

export function stashAtCamp(doc: Expedition): { doc: Expedition; error: string } {
  if (!atCamp(doc)) return { doc, error: '只有营地能卸进库房。' };
  return {
    doc: {
      ...doc,
      equipped: packedTools(doc).some(tool => tool.id === doc.equipped) ? null : doc.equipped,
      relics: doc.relics.map(item => (item.place === 'pack' ? { ...item, place: 'camp' } : item)),
      tools: doc.tools.map(item => (item.place === 'pack' ? { ...item, place: 'camp' } : item)),
    },
    error: '',
  };
}

export function washAway(doc: Expedition, flooded: (x: number, y: number) => boolean): Expedition {
  const raft = raftOf(doc);
  return {
    ...doc,
    relics: doc.relics.map(relic => {
      if (isRaftPlace(relic.place)) return relic;
      if (!isPoint(relic.place)) return relic;
      return flooded(relic.place.x, relic.place.y) ? { ...relic, place: 'lost' } : relic;
    }),
    tools: doc.tools.map(tool => {
      // 当筏的箱子随筏浮着，不按地面工具冲回营地、也不掉刃口。
      if (raft && tool.id === CRATE_ID && isPoint(tool.place) && tool.place.x === raft.x && tool.place.y === raft.y) {
        return tool;
      }
      if (!isPoint(tool.place) || !flooded(tool.place.x, tool.place.y)) return tool;
      return { ...tool, place: 'camp', durability: Math.max(0, tool.durability - 2) };
    }),
  };
}
