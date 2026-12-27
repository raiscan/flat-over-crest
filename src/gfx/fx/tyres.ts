/** The two patches in a row sometimes belong to the same tyre. Count it only once, with its whole load. */
export function paired(wheels: readonly { px: number; pz: number; contact: boolean }[], i: number) {
  const wheel = wheels[i], mate = wheels[i ^ 1];
  return wheels.length === 4 && wheel.px === mate.px && wheel.pz === mate.pz && wheel.contact === mate.contact;
}
