export const fmtMoney = (n) => `$${Math.round(n || 0).toLocaleString()}`;

export const fmtShortMoney = (n) => {
  const abs = Math.abs(n || 0);
  if (abs >= 1000000) return `${n < 0 ? '-' : ''}$${(abs / 1000000).toFixed(2)}M`;
  if (abs >= 1000) return `${n < 0 ? '-' : ''}$${Math.round(abs / 1000)}k`;
  return fmtMoney(n);
};

export const isAerial = (cat) => cat === 'aerial-stick' || cat === 'tower-ladder';
export const isEngine = (cat) => cat === 'pumper' || cat === 'rescue-pumper';
export const isHeavyRescue = (cat) => cat === 'heavy-rescue';
export const isBrush = (cat) => cat === 'brush';
export const isTanker = (cat) => cat === 'tanker';
export const isHazMat = (cat) => cat === 'hazmat';
export const isCommandSuv = (cat) => cat === 'command-suv';

export function getNfpaLimits(cat) {
  if (cat === 'ambulance' || cat === 'command-suv') {
    return { frontline: 7, retire: 10 };
  }
  if (cat === 'brush') {
    return { frontline: 10, retire: 15 };
  }
  return { frontline: 15, retire: 20 };
}

export const getConditionColor = (c) => {
  if (c >= 75) return 'text-emerald-400';
  if (c >= 55) return 'text-amber-400';
  return 'text-rose-400';
};

export const getConditionBg = (c) => {
  if (c >= 75) return 'bg-emerald-500';
  if (c >= 55) return 'bg-amber-500';
  return 'bg-rose-500';
};
