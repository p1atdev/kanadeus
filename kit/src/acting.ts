// Seconds. An eye lead, a listening tilt, a reply, laughter, a small wink.
// Keep this performance editable and independent from the model.
export const duration = 10
export function poseAt(t: number) {
  const ramp = (a: number, b: number, s = t) => {
    const u = Math.min(1, Math.max(0, (s - a) / (b - a)))
    return u * u * (3 - 2 * u)
  }
  const hold = (a: number, b: number, c: number, d: number, s = t) => ramp(a, b, s) * (1 - ramp(c, d, s))
  const turn = (s: number) =>
    -19 * hold(0.6, 1.44, 2.13, 3.02, s) +
    13 * hold(4.06, 4.94, 5.38, 6.28, s) +
    7 * hold(7.65, 8.36, 8.84, 9.72, s)
  const nod = (s: number) => -12 * hold(2.56, 2.83, 2.9, 3.26, s) + 4 * hold(3.01, 3.35, 3.54, 3.89, s)
  const laugh = hold(5.05, 5.57, 6.27, 7.05),
    wink = hold(7.99, 8.15, 8.47, 8.74)
  const look = hold(0.37, 0.59, 1.78, 2.2),
    curious = hold(0.88, 1.59, 2.1, 2.8),
    soft = hold(2.83, 3.48, 4.28, 4.91)
  const happy = hold(4.42, 5.16, 6.5, 7.29) + hold(7.45, 8.02, 8.94, 9.73)
  const blink =
    hold(1.92, 2, 2.06, 2.24) +
    hold(3.93, 4.02, 4.06, 4.21) +
    hold(5.19, 5.41, 6.26, 6.68) +
    hold(9.08, 9.17, 9.22, 9.42)
  const syllable = (s: number, len: number, v: number) =>
    v * hold(s, s + len * 0.35, s + len * 0.52, s + len)
  const voice =
    syllable(3.03, 0.36, 0.48) +
    syllable(3.34, 0.26, 0.29) +
    syllable(3.64, 0.49, 0.58) +
    syllable(4.29, 0.35, 0.31) +
    syllable(4.6, 0.46, 0.46)
  const bob = Math.sin(t * 14) * laugh
  const tilt = (s: number) =>
    9 * hold(1.09, 1.82, 2.32, 3.15, s) -
    8 * hold(4.6, 5.61, 6.23, 7.05, s) -
    13 * hold(7.68, 8.16, 8.65, 9.36, s)
  const open = 1 - blink - 0.09 * soft
  const x = turn(t),
    z = tilt(t)
  return {
    AngleX: x,
    AngleY: nod(t) + 5 * curious - 4 * wink + 4 * bob + 3 * laugh,
    AngleZ: z,
    Stance: turn(t - 0.24) / 30,
    BodyAngleX: turn(t - 0.21) * 0.29,
    BodyAngleY: nod(t - 0.15) * 0.26 + 1.8 * bob,
    BodyAngleZ: tilt(t - 0.18) * 0.39,
    EyeLOpen: open * (1 - wink),
    EyeROpen: open,
    EyeLSmile: happy,
    EyeRSmile: happy * 0.96,
    EyeBallX: -0.63 * look + 0.24 * soft - 0.33 * hold(4.76, 5.14, 6.12, 7.12),
    EyeBallY: 0.24 * curious + 0.12 * happy,
    BrowLY: 0.54 * curious + 0.35 * laugh - 0.24 * wink,
    BrowRY: 0.19 * curious + 0.28 * laugh + 0.45 * wink,
    BrowLAngle: -0.22 * curious + 0.2 * happy,
    BrowRAngle: 0.19 * curious + 0.2 * happy,
    MouthOpenY: 0.14 * curious + voice + laugh * 0.71 + bob * 0.14 + 0.21 * wink,
    MouthForm: 0.86 * happy + 0.19 * soft - 0.35 * curious,
    Cheek: 0.17 * soft + 0.77 * happy,
    Breath: 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 3.33),
    HairSwayX: (turn(t - 0.23) - x) * 0.93,
    HairSwayZ: (tilt(t - 0.32) - z) * 0.85,
    HairBackSway: (turn(t - 0.4) - x) * 0.65,
    AmbientSway: 0.5 * Math.sin(t * Math.PI * 0.6),
  }
}
