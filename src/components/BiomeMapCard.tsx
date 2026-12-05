import React from 'react';
import { BookOpen, Check, Layers, Star } from 'lucide-react';
import type { StudyDay, StudyTask, TutorAttitudeId } from '../types';
import { VoxaMascot } from './VoxaMascot';

const FLUENT_3D =
  'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';

interface WorldBiome {
  id: string;
  name: string;
  headerBg: string;
  headerBorder: string;
  progressFill: string;
  badgeLogo: string;
  sceneryLogo: string;
  canvasBg: string;
  hillBack: string;
  hillFront: string;
  trailColor: string;
  nodeCompleted: string;
  nodeActive: string;
  nodeLocked: string;
  labelDark?: boolean;
}

const WORLDS: WorldBiome[] = [
  {
    id: 'sunset-shores',
    name: 'Boracay Sunset Shores',
    headerBg: 'bg-[#5B459E]',
    headerBorder: 'border-[#3E2C75]',
    progressFill: 'bg-gradient-to-r from-amber-400 to-orange-400',
    badgeLogo: `${FLUENT_3D}Sun/3D/sun_3d.png`,
    sceneryLogo: `${FLUENT_3D}Palm%20tree/3D/palm_tree_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FDF0B5] via-[#FCE494] to-[#F6D377]',
    hillBack: '#EAB96B',
    hillFront: '#D99E4E',
    trailColor: 'rgba(255, 255, 255, 0.85)',
    nodeCompleted: 'bg-[#5B459E] border-[#3C2B70] text-white',
    nodeActive: 'bg-[#6D28D9] border-[#4C1D95] text-white ring-8 ring-violet-500/30',
    nodeLocked: 'bg-[#7A68B0]/85 border-[#554487] text-white/90',
  },
  {
    id: 'chocolate-valley',
    name: 'Emerald Highland Valley',
    headerBg: 'bg-[#166534]',
    headerBorder: 'border-[#0E4423]',
    progressFill: 'bg-gradient-to-r from-lime-300 to-emerald-400',
    badgeLogo: `${FLUENT_3D}Herb/3D/herb_3d.png`,
    sceneryLogo: `${FLUENT_3D}Evergreen%20tree/3D/evergreen_tree_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#DCFCE7] via-[#BBF7D0] to-[#86EFAC]',
    hillBack: '#4ADE80',
    hillFront: '#22C55E',
    trailColor: 'rgba(255, 255, 255, 0.9)',
    nodeCompleted: 'bg-[#15803D] border-[#0F5132] text-white',
    nodeActive: 'bg-[#059669] border-[#065F46] text-white ring-8 ring-emerald-500/30',
    nodeLocked: 'bg-[#34A366]/85 border-[#1E6B40] text-white/90',
  },
  {
    id: 'palawan-lagoon',
    name: 'Palawan Lagoon Reef',
    headerBg: 'bg-[#0369A1]',
    headerBorder: 'border-[#07476E]',
    progressFill: 'bg-gradient-to-r from-cyan-300 to-sky-300',
    badgeLogo: `${FLUENT_3D}Water%20wave/3D/water_wave_3d.png`,
    sceneryLogo: `${FLUENT_3D}Spouting%20whale/3D/spouting_whale_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD] to-[#7DD3FC]',
    hillBack: '#38BDF8',
    hillFront: '#0EA5E9',
    trailColor: 'rgba(255, 255, 255, 0.9)',
    nodeCompleted: 'bg-[#0369A1] border-[#0C4A6E] text-white',
    nodeActive: 'bg-[#0284C7] border-[#075985] text-white ring-8 ring-sky-500/30',
    nodeLocked: 'bg-[#3B9BD1]/85 border-[#1E6B99] text-white/90',
  },
  {
    id: 'nebula-ridge',
    name: 'Nebula Starlight Ridge',
    headerBg: 'bg-[#312E81]',
    headerBorder: 'border-[#1E1B4B]',
    progressFill: 'bg-gradient-to-r from-fuchsia-400 to-pink-400',
    badgeLogo: `${FLUENT_3D}Milky%20way/3D/milky_way_3d.png`,
    sceneryLogo: `${FLUENT_3D}Rocket/3D/rocket_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#312E81] via-[#3B2E7E] to-[#1E1B4B]',
    hillBack: '#4C3D99',
    hillFront: '#6346B8',
    trailColor: 'rgba(255, 255, 255, 0.55)',
    nodeCompleted: 'bg-[#A855F7] border-[#7E22CE] text-white',
    nodeActive: 'bg-[#EC4899] border-[#BE185D] text-white ring-8 ring-pink-500/35',
    nodeLocked: 'bg-[#4F4694]/90 border-[#342C6E] text-white/90',
    labelDark: true,
  },
  {
    id: 'mayon-summit',
    name: 'Mayon Golden Summit',
    headerBg: 'bg-[#9A3412]',
    headerBorder: 'border-[#6C230B]',
    progressFill: 'bg-gradient-to-r from-yellow-300 to-amber-400',
    badgeLogo: `${FLUENT_3D}Crown/3D/crown_3d.png`,
    sceneryLogo: `${FLUENT_3D}Volcano/3D/volcano_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FFEDD5] via-[#FED7AA] to-[#FDBA74]',
    hillBack: '#FB923C',
    hillFront: '#EA580C',
    trailColor: 'rgba(255, 255, 255, 0.88)',
    nodeCompleted: 'bg-[#C2410C] border-[#7C2D12] text-white',
    nodeActive: 'bg-[#EA580C] border-[#9A3412] text-white ring-8 ring-orange-500/30',
    nodeLocked: 'bg-[#D97745]/85 border-[#9A4A20] text-white/90',
  },
];

interface BiomeMapCardProps {
  day: StudyDay;
  dayIndex: number;
  activeTaskId?: string;
  attitude: TutorAttitudeId;
  onStartLesson: (dayId: string, task: StudyTask) => void;
  onMascotTap?: () => void;
}

const ROW_GAP = 128;

export const BiomeMapCard: React.FC<BiomeMapCardProps> = ({
  day,
  dayIndex,
  activeTaskId,
  attitude,
  onStartLesson,
  onMascotTap,
}) => {
  const world = WORLDS[dayIndex % WORLDS.length];
  const flipSide = dayIndex % 2 === 1; // Alternate path left/right for rich variety!

  const doneCount = day.tasks.filter((t) => t.completed).length;
  const pct = day.tasks.length
    ? Math.round((doneCount / day.tasks.length) * 100)
    : 0;

  // Path curves gracefully on one side while the illustrated hills + Voxa + 3D scenery sit on the other!
  const basePattern = flipSide ? [58, 72, 62, 74, 58] : [42, 28, 38, 26, 42];
  const nodeCoords = day.tasks.map((task, idx) => ({
    task,
    xPct: basePattern[idx % basePattern.length],
    yPx: idx * ROW_GAP + 92,
  }));

  const mapHeight = Math.max(280, day.tasks.length * ROW_GAP + 76);

  // Smooth cubic Bézier trail connecting the stepping stones
  const svgPath = nodeCoords.reduce((acc, pt, idx) => {
    const x = (pt.xPct / 100) * 400;
    const y = pt.yPx;
    if (idx === 0) return `M ${x} ${y}`;
    const prev = nodeCoords[idx - 1];
    const px = (prev.xPct / 100) * 400;
    const py = prev.yPx;
    const midY = (py + y) / 2;
    return `${acc} C ${px} ${midY}, ${x} ${midY}, ${x} ${y}`;
  }, '');

  return (
    <section
      className={`rounded-[32px] overflow-hidden shadow-lg border-2 border-black/10 ${world.canvasBg}`}
    >
      {/* Floating Educato-Style Chunky Unit Header Card */}
      <div className="p-3.5 sm:p-4 pb-0">
        <div
          className={`${world.headerBg} ${world.headerBorder} border-b-[5px] rounded-2xl p-4 sm:p-5 text-white shadow-md space-y-3`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-extrabold uppercase tracking-wider">
                <span>
                  Stage {day.dayNumber} • {world.name}
                </span>
              </div>
              <h2 className="font-display font-extrabold text-lg sm:text-xl leading-snug">
                {day.focusTopic}
              </h2>
              <div className="text-xs font-semibold text-white/75">
                {day.tasks.length} lessons • {doneCount} completed
              </div>
            </div>

            {/* 3D Fluent Unit Emblem */}
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 shadow-xs">
              <img
                src={world.badgeLogo}
                alt={world.name}
                className="w-9 h-9 object-contain drop-shadow-md"
              />
            </div>
          </div>

          {/* Chunky Built-In Progress Bar */}
          <div className="w-full h-3 rounded-full bg-black/25 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full ${world.progressFill} transition-all duration-500`}
              style={{ width: `${Math.max(8, pct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Illustrated Full-Scene Map Canvas */}
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${mapHeight}px` }}
      >
        {/* Layered Illustrated SVG Landscape Dunes / Hills */}
        <svg
          viewBox="0 0 400 320"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {flipSide ? (
            <>
              <path
                d="M 0 60 Q 150 95, 130 190 T 170 320 L 0 320 Z"
                fill={world.hillBack}
                opacity="0.7"
              />
              <path
                d="M 0 115 Q 115 150, 95 235 T 135 320 L 0 320 Z"
                fill={world.hillFront}
                opacity="0.85"
              />
            </>
          ) : (
            <>
              <path
                d="M 400 55 Q 250 90, 270 185 T 230 320 L 400 320 Z"
                fill={world.hillBack}
                opacity="0.7"
              />
              <path
                d="M 400 110 Q 285 145, 305 230 T 265 320 L 400 320 Z"
                fill={world.hillFront}
                opacity="0.85"
              />
            </>
          )}
        </svg>

        {/* Illustrated 3D Scenery + Living Voxa Mascot on the Landscape! */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center z-10 ${
            flipSide ? 'left-4 sm:left-8' : 'right-4 sm:right-8'
          }`}
        >
          <img
            src={world.sceneryLogo}
            alt={world.name}
            className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-lg -mb-5 animate-float-gentle pointer-events-none select-none"
          />
          <button
            type="button"
            onClick={onMascotTap}
            title="Tap to chat with Voxa!"
            className="hover:scale-110 transition-transform cursor-pointer"
          >
            <VoxaMascot
              mood={pct === 100 ? 'celebrate' : 'happy'}
              attitude={attitude}
              size="md"
            />
          </button>
        </div>

        {/* Dashed Glowing SVG Winding Path */}
        {nodeCoords.length > 1 && (
          <svg
            viewBox={`0 0 400 ${mapHeight}`}
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d={svgPath}
              fill="none"
              stroke={world.trailColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="10 14"
            />
          </svg>
        )}

        {/* Chunky 3D Squircle Stepping-Stone Nodes */}
        {nodeCoords.map(({ task, xPct, yPx }) => {
          const isCurrent = activeTaskId === task.id && !task.completed;
          const Icon = task.completed
            ? Check
            : task.type === 'flashcards'
            ? Layers
            : task.type === 'quiz'
            ? Star
            : BookOpen;

          const nodeColorClass = task.completed
            ? world.nodeCompleted
            : isCurrent
            ? world.nodeActive
            : world.nodeLocked;

          return (
            <div
              key={task.id}
              style={{
                left: `${xPct}%`,
                top: `${yPx}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute flex flex-col items-center z-20"
            >
              {isCurrent && (
                <div className="animate-bounce-prompt mb-1.5 px-3 py-0.5 rounded-xl bg-white text-indigo-700 border-2 border-indigo-300 font-display font-extrabold text-[11px] tracking-wide shadow-md">
                  START
                </div>
              )}

              {/* Educato-Style Chunky 3D Squircle Button with Crisp Inner Circle */}
              <button
                type="button"
                onClick={() => onStartLesson(day.id, task)}
                className={`btn-3d group w-18 h-18 rounded-[24px] border-b-[7px] flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-110 hover:-translate-y-1 cursor-pointer ${nodeColorClass}`}
              >
                <span className="w-10 h-10 rounded-full bg-white/95 text-slate-800 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                  <Icon
                    className={`w-5 h-5 ${
                      task.completed
                        ? 'text-emerald-600 stroke-[3.2]'
                        : isCurrent
                        ? 'text-indigo-600 stroke-[2.6]'
                        : 'text-slate-600'
                    }`}
                  />
                </span>
              </button>

              {/* Crisp Readable Pill Label */}
              <button
                type="button"
                onClick={() => onStartLesson(day.id, task)}
                className={`mt-1.5 px-2.5 py-1 rounded-xl text-center max-w-[175px] shadow-sm transition-transform hover:scale-105 cursor-pointer backdrop-blur-xs border ${
                  world.labelDark
                    ? 'bg-slate-900/85 border-white/20 text-white'
                    : 'bg-white/92 border-black/10 text-slate-900'
                }`}
              >
                <div className="text-[11px] font-extrabold leading-tight truncate">
                  {task.title}
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
