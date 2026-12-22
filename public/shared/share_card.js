/**
 * Victory Share Card Generator (Zero-Dependency HTML5 Canvas PNG).
 * Creates a crisp glowing card ready for Messenger / FB Story / Gallery!
 */

export async function generateVictoryCard({ playerName, gameName, gameIcon = '🏆', opponentName = '', themeColor = '#f59e0b' }) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');

  // Rich radial background
  const grad = ctx.createRadialGradient(360, 120, 40, 360, 210, 460);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(1, '#090f1d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 420);

  // Glowing frame
  ctx.strokeStyle = themeColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(18, 18, 684, 384, 28);
  ctx.stroke();

  // Brand tag
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CRAZY GAMES · DEVELOPER: R.D.L 👑', 360, 74);

  // Trophy / Icon
  ctx.font = '72px system-ui, sans-serif';
  ctx.fillText(`🏆 ${gameIcon}`, 360, 165);

  // Winner Headline
  ctx.fillStyle = themeColor;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${String(playerName || 'Champion').slice(0, 18)} WON!`, 360, 240);

  // Subtext
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(opponentName ? `${gameName} vs ${opponentName}` : `${gameName} Victory!`, 360, 290);

  // Date stamp
  ctx.fillStyle = '#64748b';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(new Date().toLocaleDateString() + ' · Play Crazy Games!', 360, 354);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

export async function shareOrDownloadVictoryCard(opts) {
  const blob = await generateVictoryCard(opts);
  if (!blob) return false;
  const fileName = `crazy-games-win-${Date.now()}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: 'Crazy Games Victory!',
        text: `${opts.playerName} won ${opts.gameName} on Crazy Games! 👑`,
        files: [file],
      });
      return true;
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
