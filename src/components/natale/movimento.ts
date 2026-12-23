import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

/** "Riduci movimento" delle impostazioni del telefono: con l'opzione attiva le decorazioni restano ferme */
export function useRiduciMovimento(): boolean {
  const [riduci, setRiduci] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setRiduci).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setRiduci);
    return () => sub.remove();
  }, []);
  return riduci;
}

/** true quando l'app è in primo piano: in background le animazioni si fermano */
export function useInPrimoPiano(): boolean {
  const [attiva, setAttiva] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAttiva(s === 'active'));
    return () => sub.remove();
  }, []);
  return attiva;
}

/** Pseudo-casuale stabile: le decorazioni non cambiano posto a ogni render */
export function caso(seme: number): number {
  const x = Math.sin(seme * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}
