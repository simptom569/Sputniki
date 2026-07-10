export interface FilterState {
  owner: string
  objectType: string
  orbitType: string
  altMin: number
  altMax: number
  periodMin: number
  periodMax: number
  incMin: number
  incMax: number
  launchYear: string
  launchMonth: string
  launchDay: string
}

export const FILTER_DEFAULTS: FilterState = {
  owner: "",
  objectType: "",
  orbitType: "",
  altMin: 0,
  altMax: 4000,
  periodMin: 0,
  periodMax: 1500,
  incMin: 0,
  incMax: 180,
  launchYear: "",
  launchMonth: "",
  launchDay: "",
}

// Slider range bounds (independent from defaults)
export const FILTER_RANGES = {
  altMin: 0,
  altMax: 50000,
  periodMin: 0,
  periodMax: 1500,
}

export const ORBIT_TYPE_LABELS: Record<string, string> = {
  LEO: "Низкая (LEO)",
  MEO: "Средняя (MEO)",
  GEO: "Геостационарная (GEO)",
  HEO: "Высокоэллиптическая (HEO)",
  IMP: "Промежуточная (IMP)",
  IGO: "IGO",
  DSO: "Глубокий космос (DSO)",
  ORB: "Орбита не уточнена (ORB)",
  DOC: "Деградирующая орбита (DOC)",
}

export const OBJECT_TYPE_LABELS: Record<string, string> = {
  PAY: "Полезная нагрузка (PAY)",
  DEB: "Космический мусор (DEB)",
  R_B: "Ракетная ступень (R_B)",
  "R/B": "Ракетная ступень (R/B)",
  UNK: "Неизвестно (UNK)",

  TBA: "Ожидает классификации (TBA)",
  SPH: "Сферический объект (SPH)",
  PLA: "Платформа / адаптер (PLA)",
  FRG: "Фрагмент (FRG)",
  AUX: "Вспомогательный объект (AUX)",
  INS: "Инструмент / эксперимент (INS)",
  CUB: "Кубсат (CUB)",
  SAT: "Спутник (общее) (SAT)",
  MRO: "Маневрирующий объект (MRO)",
  TST: "Тестовый объект (TST)",
}
