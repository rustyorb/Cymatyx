/** Project a standing-wave surface into the visual output. Each row is one depth slice. */
export function drawWaveField(canvas: HTMLCanvasElement, phase: number, carrier: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const density = Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(w * density), height = Math.round(h * density);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(density, 0, 0, density, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const cycles = 1 + Math.log2(1 + carrier / 100);
  const angle = phase * Math.PI * 2;
  const stroke = ctx.createLinearGradient(0,0,w,0);
  stroke.addColorStop(0,'#7140dc');
  stroke.addColorStop(.38,'#b986ff');
  stroke.addColorStop(.65,'#ff52bf');
  stroke.addColorStop(1,'#ff9950');
  for (let row = 0; row < 43; row++) {
    const depth = row / 42;
    ctx.beginPath();
    for (let col = 0; col <= 112; col++) {
      const x = col / 56 - 1;
      const envelope = Math.exp(-2.3 * x*x - 2.6 * (depth-.5)**2);
      const wave = Math.sin(x * cycles * Math.PI + depth * 4 + angle)
        + .38 * Math.sin(x * 5 - depth * 6 - angle);
      const px = w * (.5 + x * (.41 + depth * .08));
      const py = h * (.43 + depth * .32 - envelope * wave * .22);
      if (col === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.globalAlpha = .23 + depth * .65;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
