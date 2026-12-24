import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { BallSprite } from './BallSprite';
import { Fiocchi } from './natale/Neve';
import { nascostoAgliScreenReader, useNatale } from './natale/NataleProvider';
import { Txt } from './Txt';
import { LOGO_AVT, LOGO_SMAPIU } from '@/data/assets';
import { blue, palette } from '@/theme/colors';

/** Proporzioni dei due loghi (larghezza / altezza dei PNG) */
const AVT_RATIO = 393 / 381;
const SMAPIU_RATIO = 502 / 226;
/** Altezza (in frazione dello schermo) dove il pallone tocca terra durante l'ingresso e poi come loader */
const IMPACT_Y = 0.4;
const LOADER_Y = 0.78;
/** Tema natalizio: parte bassa del paesaggio (viewBox 0 0 390 844), dagli alberi in giù */
const PAESAGGIO_Y = 540;
const PAESAGGIO_H = 844 - PAESAGGIO_Y;
/** Quota della neve sotto il pallone, al centro dello schermo */
const NEVE_Y = 707;
/** Il paesaggio non supera questa frazione dello schermo (sui monitor larghi diventerebbe enorme) */
const PAESAGGIO_MAX = 0.42;
/** Scritta "CARICAMENTO" quando finisce sulla neve bianca */
const SCRITTA_SU_NEVE = '#33456A';
/** Momenti dei due rimbalzi d'ingresso, per le onde d'urto */
const SHOCKS = [580, 720, 1100];

/**
 * Schermata di caricamento all'avvio: il pallone cade e rimbalza due volte, compare il logo Arena Volley Team
 * in basso, poi Smapiù in alto; infine il pallone scende e rimbalza come indicatore finché i dati non sono pronti.
 * onIntroEnd segnala la fine dell'ingresso, così l'app non lo interrompe a metà.
 */
export function LoadingScreen({ onIntroEnd }: { onIntroEnd?: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [still, setStill] = useState<boolean | null>(null);
  // tema natalizio deciso una volta sola, appena la scelta salvata è letta: le decorazioni non cambiano a metà animazione
  const { attivo, pronto, setNevePropria } = useNatale();
  // qui la neve è già nel paesaggio: quella che cade su tutta l'app si nasconde finché il caricamento è a schermo
  useEffect(() => {
    setNevePropria(true);
    return () => setNevePropria(false);
  }, [setNevePropria]);
  const [natale, setNatale] = useState<boolean | null>(null);
  if (pronto && natale === null) setNatale(attivo);
  const endRef = useRef(onIntroEnd);
  useEffect(() => { endRef.current = onIntroEnd; }, [onIntroEnd]);

  // valori animati creati una volta sola
  const [v] = useState(() => ({
    ballX: new Animated.Value(0),
    ballY: new Animated.Value(-0.2),
    ballScale: new Animated.Value(1.6),
    bounce: new Animated.Value(0),
    squash: new Animated.Value(0),
    shadow: new Animated.Value(0),
    shocks: SHOCKS.map(() => new Animated.Value(0)),
    arena: new Animated.Value(0),
    smapiu: new Animated.Value(0),
    label: new Animated.Value(0),
    dots: [0, 1, 2].map(() => new Animated.Value(0.2)),
  }));

  // con "riduci movimento" attivo si mostra subito la schermata finale
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => setStill(false));
  }, []);

  const B = Math.min(W * 0.15, 80);
  const paesaggioH = Math.min((W * PAESAGGIO_H) / 390, H * PAESAGGIO_MAX);
  // con il paesaggio il pallone rimbalza sulla neve; mai più in alto del solito, altrimenti sugli schermi larghi tocca il logo
  const loaderY = natale ? Math.max(LOADER_Y, (H - ((844 - NEVE_Y) * paesaggioH) / PAESAGGIO_H - B * 0.96) / H) : LOADER_Y;

  useEffect(() => {
    if (still === null || natale === null) return;
    if (still) {
      v.ballY.setValue(loaderY);
      v.ballScale.setValue(1);
      [v.shadow, v.arena, v.smapiu, v.label, ...v.dots].forEach((a) => a.setValue(1));
      endRef.current?.();
      return;
    }
    const t = (value: Animated.Value, toValue: number, duration: number, easing: (x: number) => number = Easing.inOut(Easing.quad)) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });

    // caduta, due rimbalzi al centro, poi giù fino al loader con una curva verso destra
    const ballIntro = Animated.sequence([
      t(v.ballY, IMPACT_Y, 576, Easing.in(Easing.quad)),
      t(v.ballY, IMPACT_Y - 0.1, 288, Easing.out(Easing.quad)),
      t(v.ballY, IMPACT_Y, 240, Easing.in(Easing.quad)),
      Animated.parallel([
        Animated.sequence([t(v.ballX, 0.34, 432), t(v.ballX, 0, 864)]),
        Animated.sequence([t(v.ballY, IMPACT_Y - 0.02, 432), t(v.ballY, loaderY, 864, Easing.in(Easing.quad))]),
        Animated.sequence([t(v.ballScale, 1.15, 432), t(v.ballScale, 1, 864)]),
      ]),
    ]);
    // rimbalzo continuo, schiacciato quando tocca terra
    const bounceLoop = Animated.loop(Animated.sequence([
      Animated.parallel([t(v.bounce, 1, 450, Easing.out(Easing.quad)), t(v.squash, 0, 110, Easing.out(Easing.quad))]),
      t(v.bounce, 0, 450, Easing.in(Easing.quad)),
      t(v.squash, 1, 60, Easing.linear),
    ]));
    const dotLoops = v.dots.map((d, i) => Animated.sequence([
      Animated.delay(i * 200),
      Animated.loop(Animated.sequence([t(d, 1, 480), t(d, 0.2, 720)])),
    ]));

    const intro = Animated.parallel([
      ...v.shocks.map((s, i) => Animated.sequence([Animated.delay(SHOCKS[i]), t(s, 1, 1100, Easing.out(Easing.quad))])),
      Animated.sequence([Animated.delay(1000), t(v.arena, 1, 900, Easing.bezier(0.2, 0.9, 0.25, 1.15))]),
      Animated.sequence([Animated.delay(1750), t(v.smapiu, 1, 1000, Easing.bezier(0.2, 0.9, 0.25, 1.1))]),
      Animated.sequence([Animated.delay(2100), t(v.shadow, 1, 300)]),
      Animated.sequence([Animated.delay(2500), t(v.label, 1, 500)]),
    ]);

    ballIntro.start(({ finished }) => { if (finished) bounceLoop.start(); });
    intro.start(({ finished }) => {
      if (!finished) return;
      dotLoops.forEach((d) => d.start());
      endRef.current?.();
    });
    return () => {
      [ballIntro, bounceLoop, intro, ...dotLoops].forEach((a) => a.stop());
    };
    // loaderY cambia solo con le dimensioni della finestra: l'animazione non riparte per quello
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, natale, v]);

  const avtW = Math.min(W * 0.4, 220);
  const smapiuW = Math.min(W * 0.84, 460);
  const ringW = W * 1.1;
  const scritta = natale ? SCRITTA_SU_NEVE : 'rgba(255,255,255,0.6)';

  return (
    <View style={{ flex: 1, backgroundColor: blue[900], overflow: 'hidden' }} accessibilityLabel="Caricamento in corso">
      <StatusBar style="light" />

      {natale ? (
        <View pointerEvents="none" {...nascostoAgliScreenReader} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          <Fiocchi larghezza={W} altezza={H} colore="#FFFFFF" numero={40} />
          {/* colline innevate e abeti, ancorati in basso e larghi quanto lo schermo */}
          <Svg width={W} height={paesaggioH} viewBox={`0 ${PAESAGGIO_Y} 390 ${PAESAGGIO_H}`} preserveAspectRatio="none"
            style={{ position: 'absolute', left: 0, bottom: 0 }}>
            <Path d="M0 690Q90 640 200 676T390 650V844H0Z" fill="#0B3166" />
            <Path d="M52 566l24 40h-13l22 34h-14l24 38H9l24-38H19l22-34H28z" fill="#0D4A8C" />
            <Path d="M344 580l21 35h-11l19 30h-12l21 33h-76l21-33h-12l19-30h-11z" fill="#0D4A8C" />
            <Path d="M110 622l14 23h-8l13 20h-8l14 21H85l14-21h-8l13-20h-8z" fill="#0D4A8C" />
            <Path d="M52 552l3.6 7.4 8.2 1.1-6 5.7 1.5 8.1-7.3-3.9-7.3 3.9 1.5-8.1-6-5.7 8.2-1.1z" fill="#FFD503" />
            <Path d="M0 712Q110 676 210 712T390 700V844H0Z" fill="#FFFFFF" />
            <Path d="M0 762Q120 736 240 764T390 752V844H0Z" fill="#E4EAF4" />
          </Svg>
        </View>
      ) : null}

      {/* Arena Volley Team: compare per primo, piccolo, in basso */}
      <Animated.View style={{
        position: 'absolute', top: H * 0.51, left: (W - avtW) / 2, width: avtW, height: avtW / AVT_RATIO,
        opacity: v.arena,
        transform: [{ scale: v.arena.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }],
      }}>
        <Image source={LOGO_AVT} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>

      {/* Smapiù: compare dopo, grande, in alto */}
      <Animated.View style={{
        position: 'absolute', top: H * 0.15, left: (W - smapiuW) / 2, width: smapiuW, height: smapiuW / SMAPIU_RATIO,
        opacity: v.smapiu,
        transform: [
          { translateY: v.smapiu.interpolate({ inputRange: [0, 1], outputRange: [-H * 0.06, 0] }) },
          { scale: v.smapiu.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
        ],
      }}>
        <Image source={LOGO_SMAPIU} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>

      {/* onde d'urto nel punto in cui il pallone tocca terra */}
      {v.shocks.map((s, i) => (
        <Animated.View key={i} pointerEvents="none" style={{
          // cerchio schiacciato in prospettiva: un'ellisse vera, non una pillola
          position: 'absolute', left: (W - ringW) / 2, top: H * IMPACT_Y + B * 1.3 - ringW / 2,
          width: ringW, height: ringW, borderRadius: ringW / 2,
          borderWidth: 2, borderColor: i === 1 ? palette.white : palette.gold,
          opacity: s.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.9, 0] }),
          transform: [{ scaleY: 0.35 }, { scale: s.interpolate({ inputRange: [0, 1], outputRange: [0.045, 1] }) }],
        }} />
      ))}

      {/* ombra del pallone sul "pavimento" del loader */}
      <Animated.View style={{
        position: 'absolute', top: H * loaderY + B * 0.94, left: (W - B * 0.93) / 2,
        width: B * 0.93, height: B * 0.15, borderRadius: B,
        backgroundColor: 'rgba(0,0,0,0.45)',
        opacity: Animated.multiply(v.shadow, v.bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 0.4] })),
        transform: [{ scale: v.bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }],
      }} />

      {/* pallone */}
      <Animated.View style={{
        position: 'absolute', top: 0, left: (W - B) / 2, width: B, height: B,
        transform: [
          { translateX: Animated.multiply(v.ballX, W) },
          { translateY: Animated.multiply(v.ballY, H) },
          { scale: v.ballScale },
        ],
      }}>
        <Animated.View style={{
          transformOrigin: 'bottom',
          transform: [
            { translateY: v.bounce.interpolate({ inputRange: [0, 1], outputRange: [0, -H * 0.07] }) },
            { scaleX: v.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
            { scaleY: v.squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) },
          ],
        }}>
          <BallSprite size={B} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 28, flexDirection: 'row', justifyContent: 'center', opacity: v.label }}>
        <Txt w={600} size={12} color={scritta} style={{ letterSpacing: 4 }}>CARICAMENTO</Txt>
        {v.dots.map((d, i) => (
          <Animated.View key={i} style={{ opacity: d }}>
            <Txt w={600} size={12} color={scritta} style={{ letterSpacing: 4 }}>.</Txt>
          </Animated.View>
        ))}
      </Animated.View>
    </View>
  );
}
