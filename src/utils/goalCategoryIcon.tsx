import React from 'react';
import { Laptop, Layers, Plane, ShieldCheck, Target, TrendingUp } from 'lucide-react';

export function renderGoalCategoryIcon(category: string, className = 'w-4 h-4') {
  switch (category) {
    case 'EMERGENCY':
      return <ShieldCheck className={className} />;
    case 'TRAVEL':
      return <Plane className={className} />;
    case 'PURCHASE':
      return <Laptop className={className} />;
    case 'INVESTMENT':
      return <TrendingUp className={className} />;
    case 'DEBT_PAYOFF':
      return <Layers className={className} />;
    default:
      return <Target className={className} />;
  }
}
