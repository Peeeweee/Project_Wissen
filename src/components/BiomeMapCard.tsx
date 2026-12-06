import React, { useState } from 'react';
import { BookOpen, Check, Layers, Star } from 'lucide-react';
import type { StudyDay, StudyTask, TutorAttitudeId } from '../types';
import { VoxaMascot } from './VoxaMascot';

const TERRAIN_FALLBACK_EMOJI: Record<TerrainStyle, string> = {
  dunes: '🏜️',
  hills: '⛰️',
  waves: '🌊',
  peaks: '🏔️',
  crystals: '💎',
  clouds: '☁️',
  reef: '🏝️',
  skyline: '🌃',
  temple: '⛩️',
  sakura: '🌸',
  volcano: '🌋',
  glacier: '❄️',
};

const BiomeArtImage: React.FC<{
  src: string;
  alt: string;
  fallbackEmoji: string;
  className: string;
  fallbackClassName?: string;
  ariaHidden?: boolean;
}> = ({ src, alt, fallbackEmoji, className, fallbackClassName, ariaHidden }) => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span
        aria-hidden={ariaHidden}
        role={ariaHidden ? undefined : 'img'}
        aria-label={ariaHidden ? undefined : alt}
        className={fallbackClassName || 'text-3xl leading-none select-none'}
      >
        {fallbackEmoji}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      aria-hidden={ariaHidden}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

const FLUENT_3D =
  'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';

export type TerrainStyle =
  | 'dunes'
  | 'hills'
  | 'waves'
  | 'peaks'
  | 'crystals'
  | 'clouds'
  | 'reef'
  | 'skyline'
  | 'temple'
  | 'sakura'
  | 'volcano'
  | 'glacier';

export interface WorldBiome {
  id: string;
  name: string;
  terrain: TerrainStyle;
  keywords: string[];
  headerBg: string;
  headerBorder: string;
  progressFill: string;
  badgeLogo: string;
  sceneryLogo: string;
  accentLogo: string;
  canvasBg: string;
  hillBack: string;
  hillFront: string;
  trailColor: string;
  nodeCompleted: string;
  nodeActive: string;
  nodeLocked: string;
  labelDark?: boolean;
}

export const WORLDS: WorldBiome[] = [
  {
    id: 'palawan-lagoon',
    name: 'Palawan Lagoon Reef',
    terrain: 'waves',
    keywords: [
      'water', 'aquatic', 'marine', 'ocean', 'sea', 'fish', 'gill', 'lamella', 'lamellar',
      'algae', 'algaecide', 'aquaculture', 'fluid', 'hydro', 'liquid', 'current', 'tide',
      'river', 'lake', 'coastal', 'salinity', 'osmosis', 'diffusion', 'concentration', 'mg/l',
    ],
    headerBg: 'bg-[#0369A1]',
    headerBorder: 'border-[#07476E]',
    progressFill: 'bg-gradient-to-r from-cyan-300 to-sky-300',
    badgeLogo: `${FLUENT_3D}Water%20wave/3D/water_wave_3d.png`,
    sceneryLogo: `${FLUENT_3D}Spouting%20whale/3D/spouting_whale_3d.png`,
    accentLogo: `${FLUENT_3D}Tropical%20fish/3D/tropical_fish_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#E0F2FE] via-[#BAE6FD] to-[#7DD3FC]',
    hillBack: '#38BDF8',
    hillFront: '#0EA5E9',
    trailColor: 'rgba(255, 255, 255, 0.92)',
    nodeCompleted: 'bg-[#0369A1] border-[#0C4A6E] text-white',
    nodeActive: 'bg-[#0284C7] border-[#075985] text-white ring-8 ring-sky-500/30',
    nodeLocked: 'bg-[#3B9BD1]/85 border-[#1E6B99] text-white/90',
  },
  {
    id: 'coral-biolume',
    name: 'Coral Biolume Trench',
    terrain: 'reef',
    keywords: [
      'coral', 'reef', 'species', 'zoology', 'biodiversity', 'fauna', 'invertebrate',
      'vertebrate', 'habitat', 'ecosystem', 'deep', 'abyss', 'plankton', 'organism',
      'histopathology', 'tissue', 'epithelium', 'epithelial', 'morphology', 'specimen',
    ],
    headerBg: 'bg-[#0F766E]',
    headerBorder: 'border-[#094D47]',
    progressFill: 'bg-gradient-to-r from-teal-300 to-cyan-300',
    badgeLogo: `${FLUENT_3D}Coral/3D/coral_3d.png`,
    sceneryLogo: `${FLUENT_3D}Octopus/3D/octopus_3d.png`,
    accentLogo: `${FLUENT_3D}Coral/3D/coral_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#134E4A] via-[#115E59] to-[#0F3D3E]',
    hillBack: '#14B8A6',
    hillFront: '#0D9488',
    trailColor: 'rgba(153, 246, 228, 0.65)',
    nodeCompleted: 'bg-[#14B8A6] border-[#0F766E] text-white',
    nodeActive: 'bg-[#06B6D4] border-[#0E7490] text-white ring-8 ring-cyan-400/35',
    nodeLocked: 'bg-[#1D7A72]/90 border-[#114F4A] text-white/90',
    labelDark: true,
  },
  {
    id: 'emerald-valley',
    name: 'Emerald Highland Valley',
    terrain: 'hills',
    keywords: [
      'biology', 'bio', 'botany', 'plant', 'forest', 'ecology', 'nature', 'evolution',
      'genetics', 'heredity', 'photosynthesis', 'chlorophyll', 'taxonomy', 'life',
      'environment', 'agriculture', 'soil', 'growth', 'development', 'cleavage', 'embryo',
    ],
    headerBg: 'bg-[#166534]',
    headerBorder: 'border-[#0E4423]',
    progressFill: 'bg-gradient-to-r from-lime-300 to-emerald-400',
    badgeLogo: `${FLUENT_3D}Herb/3D/herb_3d.png`,
    sceneryLogo: `${FLUENT_3D}Evergreen%20tree/3D/evergreen_tree_3d.png`,
    accentLogo: `${FLUENT_3D}Butterfly/3D/butterfly_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#DCFCE7] via-[#BBF7D0] to-[#86EFAC]',
    hillBack: '#4ADE80',
    hillFront: '#22C55E',
    trailColor: 'rgba(255, 255, 255, 0.92)',
    nodeCompleted: 'bg-[#15803D] border-[#0F5132] text-white',
    nodeActive: 'bg-[#059669] border-[#065F46] text-white ring-8 ring-emerald-500/30',
    nodeLocked: 'bg-[#34A366]/85 border-[#1E6B40] text-white/90',
  },
  {
    id: 'sakura-garden',
    name: 'Sakura Bio-Sanctuary',
    terrain: 'sakura',
    keywords: [
      'cell', 'cellular', 'dna', 'rna', 'gene', 'protein', 'mitosis', 'meiosis',
      'gastrulation', 'blastula', 'zygote', 'fertilization', 'embryology', 'reproduction',
      'organ', 'respiratory', 'nervous', 'endocrine', 'immune', 'blood', 'heart', 'brain',
      'nursing', 'medical', 'health', 'clinical', 'patient', 'pharma', 'drug', 'care',
      'anatomy', 'physiology', 'pathology', 'pnle', 'nclex',
    ],
    headerBg: 'bg-[#9D174D]',
    headerBorder: 'border-[#6B0F34]',
    progressFill: 'bg-gradient-to-r from-pink-300 to-rose-400',
    badgeLogo: `${FLUENT_3D}Cherry%20blossom/3D/cherry_blossom_3d.png`,
    sceneryLogo: `${FLUENT_3D}Dna/3D/dna_3d.png`,
    accentLogo: `${FLUENT_3D}Sparkling%20heart/3D/sparkling_heart_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FCE7F3] via-[#FBCFE8] to-[#F9A8D4]',
    hillBack: '#F472B6',
    hillFront: '#EC4899',
    trailColor: 'rgba(255, 255, 255, 0.92)',
    nodeCompleted: 'bg-[#BE185D] border-[#831843] text-white',
    nodeActive: 'bg-[#E11D48] border-[#9F1239] text-white ring-8 ring-rose-500/30',
    nodeLocked: 'bg-[#D46293]/85 border-[#993661] text-white/90',
  },
  {
    id: 'alchemist-cavern',
    name: 'Alchemist Crystal Cavern',
    terrain: 'crystals',
    keywords: [
      'chemistry', 'chem', 'chemical', 'molecule', 'atom', 'bond', 'acid', 'base',
      'reaction', 'copper', 'sulfate', 'metal', 'compound', 'solution', 'toxic',
      'toxicity', 'dose', 'dosage', 'lab', 'experiment', 'assay', 'enzyme', 'atp',
      'metabolic', 'metabolism', 'glycolysis', 'organic', 'biochem', 'stoichiometry',
    ],
    headerBg: 'bg-[#581C87]',
    headerBorder: 'border-[#3B0764]',
    progressFill: 'bg-gradient-to-r from-violet-300 to-fuchsia-400',
    badgeLogo: `${FLUENT_3D}Test%20tube/3D/test_tube_3d.png`,
    sceneryLogo: `${FLUENT_3D}Gem%20stone/3D/gem_stone_3d.png`,
    accentLogo: `${FLUENT_3D}Microscope/3D/microscope_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#EDE9FE] via-[#DDD6FE] to-[#C4B5FD]',
    hillBack: '#A78BFA',
    hillFront: '#8B5CF6',
    trailColor: 'rgba(255, 255, 255, 0.9)',
    nodeCompleted: 'bg-[#6D28D9] border-[#4C1D95] text-white',
    nodeActive: 'bg-[#9333EA] border-[#6B21A8] text-white ring-8 ring-purple-500/30',
    nodeLocked: 'bg-[#8668C9]/85 border-[#5B3E9E] text-white/90',
  },
  {
    id: 'nebula-ridge',
    name: 'Nebula Starlight Ridge',
    terrain: 'peaks',
    keywords: [
      'physics', 'space', 'astronomy', 'cosmos', 'star', 'planet', 'gravity', 'quantum',
      'light', 'wave', 'optic', 'electromagnetic', 'nuclear', 'energy', 'force', 'motion',
      'relativity', 'mechanics', 'thermodynamics', 'vector', 'theory', 'model', 'framework',
    ],
    headerBg: 'bg-[#312E81]',
    headerBorder: 'border-[#1E1B4B]',
    progressFill: 'bg-gradient-to-r from-fuchsia-400 to-pink-400',
    badgeLogo: `${FLUENT_3D}Milky%20way/3D/milky_way_3d.png`,
    sceneryLogo: `${FLUENT_3D}Rocket/3D/rocket_3d.png`,
    accentLogo: `${FLUENT_3D}Ringed%20planet/3D/ringed_planet_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#312E81] via-[#3B2E7E] to-[#1E1B4B]',
    hillBack: '#4C3D99',
    hillFront: '#6346B8',
    trailColor: 'rgba(255, 255, 255, 0.58)',
    nodeCompleted: 'bg-[#A855F7] border-[#7E22CE] text-white',
    nodeActive: 'bg-[#EC4899] border-[#BE185D] text-white ring-8 ring-pink-500/35',
    nodeLocked: 'bg-[#4F4694]/90 border-[#342C6E] text-white/90',
    labelDark: true,
  },
  {
    id: 'cyber-skyline',
    name: 'Cyber Neon Skyline',
    terrain: 'skyline',
    keywords: [
      'code', 'coding', 'computer', 'algorithm', 'data', 'structure', 'dsa', 'software',
      'program', 'programming', 'database', 'sql', 'network', 'web', 'api', 'system',
      'ai', 'machine', 'learning', 'math', 'calculus', 'algebra', 'statistics', 'stat',
      'probability', 'logic', 'complexity', 'array', 'tree', 'graph', 'engineering',
      'analysis', 'quantitative', 'computation', 'digital',
    ],
    headerBg: 'bg-[#1E293B]',
    headerBorder: 'border-[#0F172A]',
    progressFill: 'bg-gradient-to-r from-cyan-400 to-indigo-400',
    badgeLogo: `${FLUENT_3D}Laptop/3D/laptop_3d.png`,
    sceneryLogo: `${FLUENT_3D}Robot/3D/robot_3d.png`,
    accentLogo: `${FLUENT_3D}Cityscape%20at%20dusk/3D/cityscape_at_dusk_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#0F172A] via-[#1E293B] to-[#312E81]',
    hillBack: '#334155',
    hillFront: '#475569',
    trailColor: 'rgba(56, 189, 248, 0.65)',
    nodeCompleted: 'bg-[#0284C7] border-[#075985] text-white',
    nodeActive: 'bg-[#6366F1] border-[#3730A3] text-white ring-8 ring-indigo-400/35',
    nodeLocked: 'bg-[#3B4C66]/90 border-[#1E293B] text-white/90',
    labelDark: true,
  },
  {
    id: 'sunset-shores',
    name: 'Boracay Sunset Shores',
    terrain: 'dunes',
    keywords: [
      'language', 'english', 'filipino', 'tagalog', 'grammar', 'reading', 'writing',
      'communication', 'speech', 'literature', 'culture', 'art', 'music', 'tourism',
      'hospitality', 'basics', 'fundamental', 'intro', 'introduction', 'overview', 'context',
    ],
    headerBg: 'bg-[#5B459E]',
    headerBorder: 'border-[#3E2C75]',
    progressFill: 'bg-gradient-to-r from-amber-400 to-orange-400',
    badgeLogo: `${FLUENT_3D}Sun/3D/sun_3d.png`,
    sceneryLogo: `${FLUENT_3D}Palm%20tree/3D/palm_tree_3d.png`,
    accentLogo: `${FLUENT_3D}Hibiscus/3D/hibiscus_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FDF0B5] via-[#FCE494] to-[#F6D377]',
    hillBack: '#EAB96B',
    hillFront: '#D99E4E',
    trailColor: 'rgba(255, 255, 255, 0.88)',
    nodeCompleted: 'bg-[#5B459E] border-[#3C2B70] text-white',
    nodeActive: 'bg-[#6D28D9] border-[#4C1D95] text-white ring-8 ring-violet-500/30',
    nodeLocked: 'bg-[#7A68B0]/85 border-[#554487] text-white/90',
  },
  {
    id: 'athena-acropolis',
    name: 'Athena Marble Acropolis',
    terrain: 'temple',
    keywords: [
      'law', 'legal', 'constitution', 'civics', 'civil', 'service', 'government', 'policy',
      'history', 'ethics', 'philosophy', 'education', 'teaching', 'pedagogy', 'let',
      'curriculum', 'social', 'society', 'psychology', 'rights', 'governance', 'politics',
      'principles', 'regulation', 'standard', 'management', 'business', 'economics',
    ],
    headerBg: 'bg-[#78350F]',
    headerBorder: 'border-[#451A03]',
    progressFill: 'bg-gradient-to-r from-amber-300 to-yellow-400',
    badgeLogo: `${FLUENT_3D}Scroll/3D/scroll_3d.png`,
    sceneryLogo: `${FLUENT_3D}Classical%20building/3D/classical_building_3d.png`,
    accentLogo: `${FLUENT_3D}Compass/3D/compass_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FEF3C7] via-[#FDE68A] to-[#FCD34D]',
    hillBack: '#D97706',
    hillFront: '#B45309',
    trailColor: 'rgba(255, 255, 255, 0.9)',
    nodeCompleted: 'bg-[#92400E] border-[#78350F] text-white',
    nodeActive: 'bg-[#D97706] border-[#92400E] text-white ring-8 ring-amber-500/35',
    nodeLocked: 'bg-[#B87B3B]/85 border-[#82521E] text-white/90',
  },
  {
    id: 'aurora-glacier',
    name: 'Aurora Glacier Peaks',
    terrain: 'glacier',
    keywords: [
      'climate', 'weather', 'temperature', 'arctic', 'cold', 'ice', 'crystal', 'solid',
      'state', 'pressure', 'atmosphere', 'geography', 'earth', 'geology', 'mineral',
      'structure', 'plane', 'axis', 'symmetry', 'geometry', 'precision', 'diagnostic',
    ],
    headerBg: 'bg-[#155E75]',
    headerBorder: 'border-[#083344]',
    progressFill: 'bg-gradient-to-r from-emerald-300 to-cyan-300',
    badgeLogo: `${FLUENT_3D}Snowflake/3D/snowflake_3d.png`,
    sceneryLogo: `${FLUENT_3D}Snow-capped%20mountain/3D/snow-capped_mountain_3d.png`,
    accentLogo: `${FLUENT_3D}Crescent%20moon/3D/crescent_moon_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#ECFEFF] via-[#CFFAFE] to-[#A5F3FC]',
    hillBack: '#67E8F9',
    hillFront: '#22D3EE',
    trailColor: 'rgba(255, 255, 255, 0.95)',
    nodeCompleted: 'bg-[#0E7490] border-[#164E63] text-white',
    nodeActive: 'bg-[#0891B2] border-[#155E75] text-white ring-8 ring-cyan-500/30',
    nodeLocked: 'bg-[#4AA3B8]/85 border-[#296F80] text-white/90',
  },
  {
    id: 'mayon-summit',
    name: 'Mayon Golden Summit',
    terrain: 'volcano',
    keywords: [
      'volcano', 'heat', 'thermal', 'fire', 'combustion', 'stress', 'hazard', 'risk',
      'critical', 'emergency', 'acute', 'impact', 'damage', 'lesion', 'necrosis',
      'challenge', 'drill', 'intense', 'power', 'force', 'kinetic', 'magma',
    ],
    headerBg: 'bg-[#9A3412]',
    headerBorder: 'border-[#6C230B]',
    progressFill: 'bg-gradient-to-r from-yellow-300 to-amber-400',
    badgeLogo: `${FLUENT_3D}Fire/3D/fire_3d.png`,
    sceneryLogo: `${FLUENT_3D}Volcano/3D/volcano_3d.png`,
    accentLogo: `${FLUENT_3D}Sun/3D/sun_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#FFEDD5] via-[#FED7AA] to-[#FDBA74]',
    hillBack: '#FB923C',
    hillFront: '#EA580C',
    trailColor: 'rgba(255, 255, 255, 0.88)',
    nodeCompleted: 'bg-[#C2410C] border-[#7C2D12] text-white',
    nodeActive: 'bg-[#EA580C] border-[#9A3412] text-white ring-8 ring-orange-500/30',
    nodeLocked: 'bg-[#D97745]/85 border-[#9A4A20] text-white/90',
  },
  {
    id: 'cloudtop-citadel',
    name: 'Cloudtop Sky Citadel',
    terrain: 'clouds',
    keywords: [
      'mastery', 'review', 'synthesis', 'mock', 'exam', 'final', 'capstone', 'summary',
      'integration', 'application', 'evaluation', 'strategy', 'case', 'scenario',
      'comprehensive', 'boss', 'practice', 'conclusion', 'findings', 'implication',
    ],
    headerBg: 'bg-[#4338CA]',
    headerBorder: 'border-[#312E81]',
    progressFill: 'bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-300',
    badgeLogo: `${FLUENT_3D}Crown/3D/crown_3d.png`,
    sceneryLogo: `${FLUENT_3D}Castle/3D/castle_3d.png`,
    accentLogo: `${FLUENT_3D}Rainbow/3D/rainbow_3d.png`,
    canvasBg: 'bg-gradient-to-b from-[#E0E7FF] via-[#C7D2FE] to-[#A5B4FC]',
    hillBack: '#818CF8',
    hillFront: '#6366F1',
    trailColor: 'rgba(255, 255, 255, 0.92)',
    nodeCompleted: 'bg-[#4338CA] border-[#312E81] text-white',
    nodeActive: 'bg-[#4F46E5] border-[#3730A3] text-white ring-8 ring-indigo-500/30',
    nodeLocked: 'bg-[#6F73D4]/85 border-[#494CA8] text-white/90',
  },
];

function hashTopic(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Assigns a topic-matched, non-repeating WorldBiome to every unit in a course.
 * Never uses a fixed 1-2-3-4-5 order — each unit's world depends on its actual topic,
 * task titles, and course subject, with deterministic topic-based tiebreaking.
 */
export function assignBiomesForCourse(
  courseName: string,
  days: StudyDay[]
): WorldBiome[] {
  const usedIds = new Set<string>();
  const courseLower = courseName.toLowerCase();

  return days.map((day, idx) => {
    const topicLower = day.focusTopic.toLowerCase();
    const tasksLower = day.tasks.map((t) => t.title.toLowerCase()).join(' ');
    const seed = hashTopic(`${courseLower}|${topicLower}|${idx}`);

    const scored = WORLDS.map((world, worldIdx) => {
      let score = 0;
      for (const kw of world.keywords) {
        if (topicLower.includes(kw)) score += 10;
        if (tasksLower.includes(kw)) score += 4;
        if (courseLower.includes(kw)) score += 2;
      }
      // Subtle bonus for Cloudtop Sky Citadel on the very last unit if it's a review/final
      if (idx === days.length - 1 && world.id === 'cloudtop-citadel') {
        score += 3;
      }
      // Deterministic topic-driven jitter so unrelated topics never repeat the same constant order
      const tieBreak = ((seed + worldIdx * 7919) % 100) / 100;
      return { world, score: score + tieBreak };
    });

    scored.sort((a, b) => b.score - a.score);

    // Pick the best topic-matching world not yet used in this course (reset if > 12 units)
    if (usedIds.size >= WORLDS.length) {
      usedIds.clear();
    }
    const chosen =
      scored.find((entry) => !usedIds.has(entry.world.id))?.world || scored[0].world;
    usedIds.add(chosen.id);
    return chosen;
  });
}

const TerrainBackdrop: React.FC<{
  world: WorldBiome;
  flipSide: boolean;
}> = ({ world, flipSide }) => {
  const mirrorTransform = flipSide ? 'scale(-1, 1) translate(-400, 0)' : undefined;

  return (
    <svg
      viewBox="0 0 400 320"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
    >
      {/* Ambient sky details */}
      {(world.terrain === 'peaks' || world.terrain === 'skyline') && (
        <g fill="white" opacity="0.55">
          <circle cx="48" cy="36" r="2.2" />
          <circle cx="115" cy="22" r="1.5" />
          <circle cx="210" cy="44" r="2" />
          <circle cx="295" cy="28" r="2.5" />
          <circle cx="356" cy="54" r="1.6" />
          <circle cx="170" cy="78" r="1.4" />
        </g>
      )}
      {(world.terrain === 'waves' || world.terrain === 'reef') && (
        <g fill="white" opacity="0.32">
          <circle cx="64" cy="54" r="7" />
          <circle cx="84" cy="40" r="4" />
          <circle cx="315" cy="65" r="8" />
          <circle cx="338" cy="48" r="4.5" />
        </g>
      )}
      {world.terrain === 'sakura' && (
        <g fill="#F43F5E" opacity="0.28">
          <ellipse cx="75" cy="48" rx="6" ry="3" transform="rotate(-25 75 48)" />
          <ellipse cx="185" cy="34" rx="5" ry="2.5" transform="rotate(20 185 34)" />
          <ellipse cx="320" cy="58" rx="6" ry="3" transform="rotate(-15 320 58)" />
        </g>
      )}
      {world.terrain === 'glacier' && (
        <g fill="white" opacity="0.65">
          <circle cx="62" cy="42" r="3" />
          <circle cx="145" cy="28" r="2.5" />
          <circle cx="260" cy="48" r="3.5" />
          <circle cx="345" cy="36" r="2.5" />
        </g>
      )}

      {/* Landscape Silhouette */}
      <g transform={mirrorTransform}>
        {world.terrain === 'peaks' || world.terrain === 'glacier' || world.terrain === 'volcano' ? (
          <>
            <path
              d="M 400 45 L 310 145 L 250 105 L 185 320 L 400 320 Z"
              fill={world.hillBack}
              opacity="0.72"
            />
            <path
              d="M 400 105 L 330 185 L 275 155 L 225 320 L 400 320 Z"
              fill={world.hillFront}
              opacity="0.88"
            />
          </>
        ) : world.terrain === 'skyline' ? (
          <>
            <path
              d="M 400 85 L 360 85 L 360 130 L 325 130 L 325 95 L 290 95 L 290 165 L 250 165 L 250 320 L 400 320 Z"
              fill={world.hillBack}
              opacity="0.72"
            />
            <path
              d="M 400 135 L 372 135 L 372 175 L 335 175 L 335 145 L 298 145 L 298 220 L 265 220 L 265 320 L 400 320 Z"
              fill={world.hillFront}
              opacity="0.9"
            />
          </>
        ) : world.terrain === 'crystals' ? (
          <>
            <path
              d="M 400 40 L 320 95 L 285 180 L 220 240 L 200 320 L 400 320 Z"
              fill={world.hillBack}
              opacity="0.68"
            />
            <path
              d="M 400 105 L 345 145 L 315 220 L 255 270 L 240 320 L 400 320 Z"
              fill={world.hillFront}
              opacity="0.86"
            />
          </>
        ) : world.terrain === 'clouds' ? (
          <>
            <path
              d="M 400 65 C 335 55, 310 105, 275 125 C 235 145, 250 200, 215 235 C 185 265, 210 320, 210 320 L 400 320 Z"
              fill={world.hillBack}
              opacity="0.62"
            />
            <path
              d="M 400 120 C 350 110, 325 160, 295 180 C 260 205, 280 255, 255 320 L 400 320 Z"
              fill={world.hillFront}
              opacity="0.82"
            />
          </>
        ) : world.terrain === 'waves' || world.terrain === 'reef' ? (
          <>
            <path
              d="M 400 60 C 310 75, 290 140, 255 180 C 220 220, 265 265, 215 320 L 400 320 Z"
              fill={world.hillBack}
              opacity="0.7"
            />
            <path
              d="M 400 120 C 325 135, 315 190, 285 230 C 255 270, 285 295, 255 320 L 400 320 Z"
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
      </g>
    </svg>
  );
};

const DARK_BIOME_CANVAS: Record<string, string> = {
  'palawan-lagoon': 'bg-gradient-to-b from-[#0B2239] via-[#0E2E4D] to-[#08192B]',
  'coral-biolume': 'bg-gradient-to-b from-[#0D302E] via-[#0F3C39] to-[#092425]',
  'emerald-valley': 'bg-gradient-to-b from-[#0D231A] via-[#123124] to-[#0A1B14]',
  'sakura-garden': 'bg-gradient-to-b from-[#2B1222] via-[#3B172F] to-[#1F0D19]',
  'alchemist-cavern': 'bg-gradient-to-b from-[#1D1233] via-[#281847] to-[#140C24]',
  'nebula-ridge': 'bg-gradient-to-b from-[#1E1B4B] via-[#282060] to-[#131130]',
  'cyber-skyline': 'bg-gradient-to-b from-[#0A101F] via-[#131C31] to-[#1E1B4B]',
  'sunset-shores': 'bg-gradient-to-b from-[#291C36] via-[#3D2542] to-[#1E1429]',
  'athena-acropolis': 'bg-gradient-to-b from-[#2A1D0E] via-[#3A2712] to-[#1F150B]',
  'aurora-glacier': 'bg-gradient-to-b from-[#0B2530] via-[#103442] to-[#081B24]',
  'mayon-summit': 'bg-gradient-to-b from-[#2C140C] via-[#3E1C10] to-[#1F0E08]',
  'cloudtop-citadel': 'bg-gradient-to-b from-[#1A1A3E] via-[#232357] to-[#12122B]',
};

interface BiomeMapCardProps {
  day: StudyDay;
  dayIndex: number;
  world: WorldBiome;
  activeTaskId?: string;
  attitude: TutorAttitudeId;
  darkMode?: boolean;
  onStartLesson: (dayId: string, task: StudyTask) => void;
  onInspectUnit?: (day: StudyDay, world: WorldBiome) => void;
  onMascotTap?: () => void;
}

const ROW_GAP = 128;

export const BiomeMapCard: React.FC<BiomeMapCardProps> = ({
  day,
  dayIndex,
  world,
  activeTaskId,
  attitude,
  darkMode = false,
  onStartLesson,
  onInspectUnit,
  onMascotTap,
}) => {
  const flipSide = dayIndex % 2 === 1;

  const doneCount = day.tasks.filter((t) => t.completed).length;
  const pct = day.tasks.length
    ? Math.round((doneCount / day.tasks.length) * 100)
    : 0;

  // Varied path curve based on topic hash so every world has its own organic trail
  const curveShift = (hashTopic(day.focusTopic) % 3) * 3;
  const basePattern = flipSide
    ? [56 + curveShift, 72, 60 + curveShift, 74, 58]
    : [44 - curveShift, 28, 40 - curveShift, 26, 42];

  const nodeCoords = day.tasks.map((task, idx) => ({
    task,
    xPct: basePattern[idx % basePattern.length],
    yPx: idx * ROW_GAP + 92,
  }));

  const mapHeight = Math.max(285, day.tasks.length * ROW_GAP + 76);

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

  const activeCanvasBg =
    darkMode && DARK_BIOME_CANVAS[world.id]
      ? DARK_BIOME_CANVAS[world.id]
      : world.canvasBg;
  const activeTrailColor = darkMode
    ? 'rgba(255, 255, 255, 0.42)'
    : world.trailColor;
  const useDarkLabel = darkMode || world.labelDark;

  return (
    <section
      className={`rounded-[32px] overflow-hidden border-2 transition-colors duration-300 ${
        darkMode
          ? 'border-white/10 shadow-xl shadow-black/35'
          : 'border-black/10 shadow-lg'
      } ${activeCanvasBg}`}
    >
      {/* Floating Chunky Unit Header Card — Clickable for 3D Unit Info Card */}
      <div className="p-3.5 sm:p-4 pb-0">
        <button
          type="button"
          onClick={() => onInspectUnit?.(day, world)}
          title="Click to inspect unit lessons & details"
          className={`w-full text-left card-3d-interactive cursor-pointer ${world.headerBg} ${world.headerBorder} border-b-[5px] rounded-2xl p-4 sm:p-5 text-white shadow-md space-y-3 hover:brightness-105`}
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
              <div className="text-xs font-semibold text-white/75 flex items-center gap-2">
                <span>
                  {day.tasks.length} lessons • {doneCount} completed
                </span>
                <span className="text-[10px] font-extrabold text-white/90 bg-white/15 px-2 py-0.5 rounded-full">
                  View Info →
                </span>
              </div>
            </div>

            {/* 3D Fluent Unit Emblem (with offline emoji fallback) */}
            <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 shadow-xs">
              <BiomeArtImage
                src={world.badgeLogo}
                alt={world.name}
                fallbackEmoji={TERRAIN_FALLBACK_EMOJI[world.terrain]}
                className="w-9 h-9 object-contain drop-shadow-md"
                fallbackClassName="text-2xl leading-none select-none"
              />
            </div>
          </div>

          {/* Chunky Built-In Progress Bar */}
          <div className="w-full h-3 rounded-full bg-black/25 overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full ${world.progressFill} transition-all duration-500`}
              style={{ width: `${pct > 0 ? Math.max(8, pct) : 0}%` }}
            />
          </div>
        </button>
      </div>

      {/* Illustrated Full-Scene Map Canvas */}
      <div
        className="relative w-full overflow-hidden"
        style={{ height: `${mapHeight}px` }}
      >
        {/* Unique Per-World SVG Landscape & Ambient Sky */}
        <div className={darkMode ? 'opacity-45' : 'opacity-100'}>
          <TerrainBackdrop world={world} flipSide={flipSide} />
        </div>

        {/* Floating Secondary 3D Scenery Accent */}
        <BiomeArtImage
          src={world.accentLogo}
          alt=""
          ariaHidden
          fallbackEmoji={TERRAIN_FALLBACK_EMOJI[world.terrain]}
          className={`absolute top-6 w-11 h-11 sm:w-13 sm:h-13 object-contain drop-shadow-md opacity-90 animate-float-gentle pointer-events-none select-none z-10 ${
            flipSide ? 'left-6 sm:left-10' : 'right-6 sm:right-10'
          }`}
          fallbackClassName={`absolute top-6 text-3xl opacity-85 animate-float-gentle pointer-events-none select-none z-10 ${
            flipSide ? 'left-6 sm:left-10' : 'right-6 sm:right-10'
          }`}
        />

        {/* Illustrated 3D Scenery Landmark + Living Voxa Mascot */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 flex flex-col items-center z-10 ${
            flipSide ? 'left-4 sm:left-8' : 'right-4 sm:right-8'
          }`}
        >
          <BiomeArtImage
            src={world.sceneryLogo}
            alt={world.name}
            fallbackEmoji={TERRAIN_FALLBACK_EMOJI[world.terrain]}
            className="w-20 h-20 sm:w-24 sm:h-24 object-contain drop-shadow-lg -mb-5 animate-float-gentle pointer-events-none select-none"
            fallbackClassName="text-5xl drop-shadow-lg -mb-2 animate-float-gentle pointer-events-none select-none"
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
              stroke={activeTrailColor}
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
                <div
                  className={`animate-bounce-prompt mb-1.5 px-3 py-0.5 rounded-xl border-2 font-display font-extrabold text-[11px] tracking-wide shadow-md ${
                    darkMode
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-white text-indigo-700 border-indigo-300'
                  }`}
                >
                  START
                </div>
              )}

              {/* Educato-Style Chunky 3D Squircle Button with Crisp Inner Circle */}
              <button
                type="button"
                onClick={() => onStartLesson(day.id, task)}
                className={`btn-3d group w-18 h-18 rounded-[24px] border-b-[7px] flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-110 hover:-translate-y-1 cursor-pointer ${nodeColorClass}`}
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform ${
                    darkMode
                      ? 'bg-slate-900/90 text-slate-100'
                      : 'bg-white/95 text-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 ${
                      task.completed
                        ? darkMode
                          ? 'text-emerald-400 stroke-[3.2]'
                          : 'text-emerald-600 stroke-[3.2]'
                        : isCurrent
                        ? darkMode
                          ? 'text-indigo-400 stroke-[2.6]'
                          : 'text-indigo-600 stroke-[2.6]'
                        : darkMode
                        ? 'text-slate-300'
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
                  useDarkLabel
                    ? 'bg-slate-900/90 border-white/15 text-slate-100'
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
