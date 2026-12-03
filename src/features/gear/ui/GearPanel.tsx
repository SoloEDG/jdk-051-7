import type { Expedition, Tool, Relic } from '../../../shared/types';
import { isWet } from '../../coast';
import { atCamp, carriedWeight, onGroundRelic, onGroundTool, packCount, packedRelics, packedTools, weightCap } from '../lib/pack';
import { beachRaft, crateTool, launchRaft, lintelRelic, raftOf } from '../lib/raft';

interface Props {
  doc: Expedition;
  height: number;
  onEquip: (id: string) => void;
  onTake: (id: string) => void;
  onDrop: (id: string) => void;
  onStash: () => void;
  onLaunch: () => void;
  onBeach: () => void;
}

function crateState(crate: Tool | undefined): string {
  if (!crate) return '不在现场';
  if (crate.place === 'pack') return '已在背囊';
  if (crate.place === 'camp') return '在营地';
  return `在地面 ${crate.place.x},${crate.place.y}`;
}

function lintelState(lintel: Relic | undefined): string {
  if (!lintel) return '无记录';
  if (lintel.place === 'pack') return '已在背囊';
  if (lintel.place === 'camp') return '已入营';
  if (lintel.place === 'lost') return '已流失';
  if (typeof lintel.place === 'object' && 'raft' in lintel.place) return '在筏上';
  return `在地面 ${lintel.place.x},${lintel.place.y}`;
}

export function GearPanel({ doc, height, onEquip, onTake, onDrop, onStash, onLaunch, onBeach }: Props) {
  const ground = [...onGroundRelic(doc), ...onGroundTool(doc)];
  const packed = [...packedRelics(doc), ...packedTools(doc)];
  const raft = raftOf(doc);
  const crate = crateTool(doc);
  const lintel = lintelRelic(doc);
  const launchProbe = launchRaft(doc);
  const beachProbe = beachRaft(doc, height, (x, y) => isWet(doc, x, y, height));
  const raftWet = raft ? isWet(doc, raft.x, raft.y, height) : false;

  return (
    <section className="panel">
      <header>
        <h2>工具与背囊</h2>
        <p>
          {packCount(doc)}/{doc.packLimit} 格 · {carriedWeight(doc)}/{weightCap(doc)} 担
          {atCamp(doc) ? ' · 营地可卸货' : ''}
        </p>
      </header>
      <h3>筏运</h3>
      {raft ? (
        <div className="raft-box">
          <p className="hint">
            筏在 {raft.x},{raft.y}（{raftWet ? `潮高 ${height} 已上水，可撑筏` : `潮高 ${height} 搁浅中`}），
            门楣压在筏上；板条箱不占背囊、也不加负重。
          </p>
          <button type="button" onClick={onBeach} disabled={Boolean(beachProbe.error)}>
            筏改回背囊，门楣沉此格
          </button>
          {beachProbe.error ? <p className="hint">{beachProbe.error}</p> : null}
        </div>
      ) : (
        <div className="raft-box">
          <p className="hint">
            板条箱{crateState(crate)}；门楣{lintelState(lintel)}。翻成筏后背囊失去 3 担负重加成。
          </p>
          <button type="button" onClick={onLaunch} disabled={Boolean(launchProbe.error)}>
            板条箱翻成筏
          </button>
          {launchProbe.error ? <p className="hint">{launchProbe.error}</p> : null}
        </div>
      )}
      <h3>背上</h3>
      <ul className="kit">
        {packed.map(item => (
          <li key={item.id} className={doc.equipped === item.id ? 'on' : ''}>
            <span>
              {item.name}
              {'durability' in item ? ` · 刃口 ${item.durability}` : ` · ${item.weight} 担`}
            </span>
            <button type="button" onClick={() => onEquip(item.id)}>装备</button>
            <button type="button" onClick={() => onDrop(item.id)}>放下</button>
          </li>
        ))}
      </ul>
      <h3>脚下</h3>
      <ul className="kit">
        {ground.length === 0 ? <li>空</li> : ground.map(item => (
          <li key={item.id}>
            <span>{item.name}</span>
            <button type="button" onClick={() => onTake(item.id)}>装入</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={onStash} disabled={!atCamp(doc)}>卸到营地</button>
    </section>
  );
}
