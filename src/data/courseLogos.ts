const FLUENT_3D_BASE =
  'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/';

export interface CourseLogoOption {
  id: string;
  label: string;
  url: string;
}

export const COURSE_LOGOS: CourseLogoOption[] = [
  {
    id: 'microscope',
    label: 'Biology / Lab',
    url: `${FLUENT_3D_BASE}Microscope/3D/microscope_3d.png`,
  },
  {
    id: 'stethoscope',
    label: 'Nursing / Med',
    url: `${FLUENT_3D_BASE}Stethoscope/3D/stethoscope_3d.png`,
  },
  {
    id: 'brain',
    label: 'Neuro / Psych',
    url: `${FLUENT_3D_BASE}Brain/3D/brain_3d.png`,
  },
  {
    id: 'test-tube',
    label: 'Chemistry',
    url: `${FLUENT_3D_BASE}Test%20tube/3D/test_tube_3d.png`,
  },
  {
    id: 'atom',
    label: 'Physics / Math',
    url: `${FLUENT_3D_BASE}Atom%20symbol/3D/atom_symbol_3d.png`,
  },
  {
    id: 'laptop',
    label: 'CS / Coding',
    url: `${FLUENT_3D_BASE}Laptop/3D/laptop_3d.png`,
  },
  {
    id: 'grad-cap',
    label: 'Education / LET',
    url: `${FLUENT_3D_BASE}Graduation%20cap/3D/graduation_cap_3d.png`,
  },
  {
    id: 'building',
    label: 'Law / Civil Service',
    url: `${FLUENT_3D_BASE}Classical%20building/3D/classical_building_3d.png`,
  },
  {
    id: 'books',
    label: 'Literature / Study',
    url: `${FLUENT_3D_BASE}Books/3D/books_3d.png`,
  },
  {
    id: 'rocket',
    label: 'STEM / Sprint',
    url: `${FLUENT_3D_BASE}Rocket/3D/rocket_3d.png`,
  },
  {
    id: 'fire',
    label: 'Intensive Drill',
    url: `${FLUENT_3D_BASE}Fire/3D/fire_3d.png`,
  },
  {
    id: 'trophy',
    label: 'Board Exam',
    url: `${FLUENT_3D_BASE}Trophy/3D/trophy_3d.png`,
  },
];

export const BIOME_3D_LOGOS = {
  nebula: `${FLUENT_3D_BASE}Milky%20way/3D/milky_way_3d.png`,
  canopy: `${FLUENT_3D_BASE}Herb/3D/herb_3d.png`,
  canyon: `${FLUENT_3D_BASE}Sun/3D/sun_3d.png`,
  reef: `${FLUENT_3D_BASE}Water%20wave/3D/water_wave_3d.png`,
  summit: `${FLUENT_3D_BASE}Crown/3D/crown_3d.png`,
  trophy: `${FLUENT_3D_BASE}Trophy/3D/trophy_3d.png`,
};

/** Pick custom saved logo if chosen, otherwise smart-match based on course title! */
export function resolveCourseLogo(
  courseName: string,
  iconId?: string
): CourseLogoOption {
  if (iconId) {
    const exact = COURSE_LOGOS.find((l) => l.id === iconId);
    if (exact) return exact;
  }

  const lower = (courseName || '').toLowerCase();
  if (/bio|zool|anat|physio|cell|micro|aqua|gill|eco/.test(lower)) {
    return COURSE_LOGOS[0]; // microscope
  }
  if (/nurs|pnle|nclex|med|clin|usmle|pharma|health/.test(lower)) {
    return COURSE_LOGOS[1]; // stethoscope
  }
  if (/neuro|psych|mind|brain/.test(lower)) {
    return COURSE_LOGOS[2]; // brain
  }
  if (/chem|organ|biochem/.test(lower)) {
    return COURSE_LOGOS[3]; // test-tube
  }
  if (/phys|math|calc|eng|atom|quant/.test(lower)) {
    return COURSE_LOGOS[4]; // atom
  }
  if (/comp|code|algo|dsa|python|java|web|it\b|software/.test(lower)) {
    return COURSE_LOGOS[5]; // laptop
  }
  if (/let\b|teach|educ|pedag/.test(lower)) {
    return COURSE_LOGOS[6]; // grad-cap
  }
  if (/civil|law|constit|gov|hist|pol/.test(lower)) {
    return COURSE_LOGOS[7]; // classical building
  }
  return COURSE_LOGOS[8]; // books
}
