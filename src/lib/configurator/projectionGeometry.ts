// Below 100 mm a sash value is only the formula offset (opening not entered yet), so use a typical door ratio.
export function projectionGeometry(sashWidth: number, sashHeight: number, sashCount: number) {
  const ratio = sashWidth >= 100 && sashHeight >= 100 ? sashWidth / sashHeight : 0.45;
  const overallRatio = ratio * sashCount;
  const drawH = Math.min(336, 668 / overallRatio);
  const drawW = drawH * overallRatio;
  return { drawW, drawH, sashPxW: drawW / sashCount };
}