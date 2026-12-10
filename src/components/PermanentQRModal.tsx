import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, Check, Copy } from 'lucide-react';

export function PermanentQRGenerator({ customUrl }: { customUrl?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [svgString, setSvgString] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Permanent URL: always points to the customer landing page
  const targetUrl =
    customUrl?.trim() ||
    import.meta.env.VITE_PUBLIC_APP_URL ||
    window.location.origin + window.location.pathname;

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, targetUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#21472E',
          light: '#F2E4CA',
        },
        errorCorrectionLevel: 'H',
      });
    }
    QRCode.toString(
      targetUrl,
      {
        type: 'svg',
        margin: 2,
        color: {
          dark: '#21472E',
          light: '#F2E4CA',
        },
        errorCorrectionLevel: 'H',
      },
      (err, str) => {
        if (!err && str) setSvgString(str);
      }
    );
  }, [targetUrl]);

  const downloadPng = () => {
    const offscreen = document.createElement('canvas');
    offscreen.width = 900;
    offscreen.height = 1120;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;

    // Cream Beige card sticker background
    ctx.fillStyle = '#F2E4CA';
    ctx.fillRect(0, 0, offscreen.width, offscreen.height);

    // Subtle border
    ctx.strokeStyle = '#21472E';
    ctx.lineWidth = 10;
    ctx.strokeRect(36, 36, offscreen.width - 72, offscreen.height - 72);

    // Header text
    ctx.fillStyle = '#2C2324';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('macha.go', offscreen.width / 2, 145);

    ctx.fillStyle = '#21472E';
    ctx.font = '600 26px sans-serif';
    ctx.fillText('SCAN FOR DIGITAL LOYALTY CARD', offscreen.width / 2, 198);

    // Draw QR code in center
    const qrCanvas = document.createElement('canvas');
    QRCode.toCanvas(
      qrCanvas,
      targetUrl,
      {
        width: 620,
        margin: 2,
        color: { dark: '#21472E', light: '#F2E4CA' },
        errorCorrectionLevel: 'H',
      },
      () => {
        ctx.drawImage(qrCanvas, (offscreen.width - 620) / 2, 250);
        ctx.fillStyle = '#2C2324';
        ctx.font = '500 28px Georgia, serif';
        ctx.fillText('Every cup brings you closer to something special.', offscreen.width / 2, 955);

        ctx.fillStyle = '#21472E';
        ctx.font = '600 20px monospace';
        ctx.fillText(targetUrl, offscreen.width / 2, 1015);

        const link = document.createElement('a');
        link.download = 'macha-go-permanent-loyalty-qr.png';
        link.href = offscreen.toDataURL('image/png');
        link.click();
      }
    );
  };

  const downloadSvg = () => {
    if (!svgString) return;
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'macha-go-permanent-loyalty-qr.svg';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(targetUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white/75 backdrop-blur-sm rounded-3xl p-6 border border-[#2C2324]/10 shadow-sm">
      <div className="flex items-center gap-2.5 mb-3">
        <div className="w-9 h-9 rounded-xl bg-[#21472E] text-[#F2E4CA] flex items-center justify-center">
          <QrCode className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-serif-editorial text-2xl font-bold text-[#2C2324]">
            Permanent Store QR Code
          </h3>
          <p className="text-xs text-[#2C2324]/70">
            Print once for your counter, stickers, and sleeves — never expires when card styles or rewards change.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
        <div className="p-4 rounded-2xl bg-[#F2E4CA] border-2 border-[#21472E]/20 shadow-inner shrink-0">
          <canvas ref={canvasRef} className="w-48 h-48 rounded-lg" />
        </div>

        <div className="flex-1 space-y-3 w-full">
          <div className="p-3 rounded-xl bg-[#F2E4CA]/60 border border-[#2C2324]/10 flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-[#2C2324]/80 truncate">{targetUrl}</span>
            <button
              onClick={copyLink}
              className="px-2.5 py-1.5 rounded-lg bg-[#21472E]/10 hover:bg-[#21472E]/20 text-[#21472E] text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={downloadPng}
              className="py-2.5 px-4 rounded-xl bg-[#21472E] text-[#F2E4CA] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#21472E]/90 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Sticker PNG
            </button>
            <button
              onClick={downloadSvg}
              className="py-2.5 px-4 rounded-xl bg-[#8EAF68]/25 text-[#21472E] border border-[#21472E]/20 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#8EAF68]/35 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Vector SVG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
