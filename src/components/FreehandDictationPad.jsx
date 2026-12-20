import { useState, useEffect, useRef, useCallback } from 'react';
import { Check, RotateCcw, Undo2, CheckCircle2 } from 'lucide-react';
import { evaluateFreehandHanzi } from '../utils/hanziCompare';
import { ALL_HANZI_DATA } from '../data/hanziRegistry';

/**
 * Draw crisp Tianzige (田字格) guides, optional MakeMeAHanzi reference overlay,
 * and user's freehand ink strokes onto a HiDPI HTML5 canvas.
 */
function renderPad(canvas, size, strokes, activeStroke, charData, showRefOverlay) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const targetPx = Math.round(size * dpr);
  if (canvas.width !== targetPx || canvas.height !== targetPx) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  // Paper background
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, size, size);

  // Tianzige dashed crosshairs & diagonals
  ctx.save();
  ctx.strokeStyle = '#e5dccb';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  // Horizontal & vertical center lines
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  ctx.strokeStyle = '#efe8da';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, size);
  ctx.moveTo(size, 0);
  ctx.lineTo(0, size);
  ctx.stroke();
  ctx.restore();

  // Reference character translucent overlay (ONLY shown AFTER submitting!)
  if (showRefOverlay && charData?.strokes?.length) {
    ctx.save();
    const pad = 16;
    const scale = (size - pad * 2) / 1024;
    // MakeMeAHanzi SVG paths live in [0..1024] with Y flipped around y=900
    ctx.translate(pad, pad + 900 * scale);
    ctx.scale(scale, -scale);
    ctx.fillStyle = 'rgba(43, 103, 81, 0.24)';
    ctx.strokeStyle = 'rgba(43, 103, 81, 0.45)';
    ctx.lineWidth = 8;
    for (const d of charData.strokes) {
      try {
        const path = new Path2D(d);
        ctx.fill(path);
        ctx.stroke(path);
      } catch {
        // Ignore Path2D errors in exotic environments
      }
    }
    ctx.restore();
  }

  // User freehand strokes (smooth dark brush ink)
  const allStrokes = activeStroke && activeStroke.length > 0 ? [...strokes, activeStroke] : strokes;
  ctx.save();
  ctx.strokeStyle = '#1f2a24';
  ctx.fillStyle = '#1f2a24';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const s of allStrokes) {
    if (!s || s.length === 0) continue;
    if (s.length === 1) {
      ctx.beginPath();
      ctx.arc(s[0][0], s[0][1], 3.8, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(s[0][0], s[0][1]);
    for (let i = 1; i < s.length - 1; i += 1) {
      const mx = (s[i][0] + s[i + 1][0]) / 2;
      const my = (s[i][1] + s[i + 1][1]) / 2;
      ctx.quadraticCurveTo(s[i][0], s[i][1], mx, my);
    }
    const last = s[s.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

export default function FreehandDictationPad({
  char,
  charData,
  size = 256,
  promptStatus = '请在田字格里完整写出整个汉字，写完后点击「写好了，检查」！',
  onEvaluated,
  onManualConfirm,
  extraButtons = null,
}) {
  const [strokes, setStrokes] = useState([]);
  const [result, setResult] = useState(null);
  const [showOverlay, setShowOverlay] = useState(false);

  const canvasRef = useRef(null);
  const drawingRef = useRef(false);
  const activeStrokeRef = useRef([]);
  const strokesRef = useRef([]);

  // Reset pad cleanly whenever the target character changes
  useEffect(() => {
    drawingRef.current = false;
    activeStrokeRef.current = [];
    strokesRef.current = [];
    setStrokes([]);
    setResult(null);
    setShowOverlay(false);
  }, [char]);

  // Redraw canvas whenever strokes or overlay state updates
  useEffect(() => {
    renderPad(canvasRef.current, size, strokes, activeStrokeRef.current, charData, showOverlay);
  }, [size, strokes, charData, showOverlay]);

  const getLocalPoint = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * size;
    const y = ((e.clientY - rect.top) / rect.height) * size;
    return [x, y];
  }, [size]);

  const handlePointerDown = (e) => {
    if (result) return; // Require clicking 重写一遍 before drawing over a graded result
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    drawingRef.current = true;
    const pt = getLocalPoint(e);
    activeStrokeRef.current = [pt];
    renderPad(canvasRef.current, size, strokesRef.current, activeStrokeRef.current, charData, false);
  };

  const handlePointerMove = (e) => {
    if (!drawingRef.current) return;
    e.preventDefault();
    const pt = getLocalPoint(e);
    const curr = activeStrokeRef.current;
    const last = curr[curr.length - 1];
    if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 2.2) {
      curr.push(pt);
      renderPad(canvasRef.current, size, strokesRef.current, curr, charData, false);
    }
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = [];
    if (finished.length > 0) {
      // Ensure even a short dot has 2 points for comparison
      const clean =
        finished.length === 1
          ? [finished[0], [finished[0][0] + 1.5, finished[0][1] + 1.5]]
          : finished;
      const next = [...strokesRef.current, clean];
      strokesRef.current = next;
      setStrokes(next);
    }
  };

  const handleUndo = () => {
    if (result || strokesRef.current.length === 0) return;
    const next = strokesRef.current.slice(0, -1);
    strokesRef.current = next;
    setStrokes(next);
  };

  const handleClear = () => {
    drawingRef.current = false;
    activeStrokeRef.current = [];
    strokesRef.current = [];
    setStrokes([]);
    setResult(null);
    setShowOverlay(false);
  };

  const handleSubmitCheck = () => {
    const res = evaluateFreehandHanzi(strokesRef.current, charData, ALL_HANZI_DATA, char);
    setResult(res);
    setShowOverlay(true);
    onEvaluated?.(res);
  };

  const handleConfirmSelfRight = () => {
    const confirmed = {
      score: 100,
      passed: true,
      feedbackZh: '已核对通过！继续写下一个字吧！',
      metrics: result?.metrics || {},
      manualConfirmed: true,
    };
    setResult(confirmed);
    onManualConfirm?.(confirmed);
  };

  return (
    <div className="tianzige-wrapper">
      <div
        className="tianzige-box"
        style={{
          width: size,
          height: size,
          padding: 0,
          overflow: 'hidden',
          position: 'relative',
          cursor: result ? 'default' : 'crosshair',
        }}
        aria-label="田字格整字手写听写区"
      >
        <canvas
          ref={canvasRef}
          id="freehand-dictation-canvas"
          style={{
            width: `${size}px`,
            height: `${size}px`,
            display: 'block',
            touchAction: 'none',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {!result ? (
          <>
            <button
              id="freehand-undo-btn"
              className="btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              disabled={strokes.length === 0}
              onClick={handleUndo}
            >
              <Undo2 size={13} /> 撤销一笔
            </button>
            <button
              id="freehand-clear-btn"
              className="btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              disabled={strokes.length === 0}
              onClick={handleClear}
            >
              <RotateCcw size={13} /> 重写
            </button>
            <button
              id="freehand-submit-btn"
              className="btn-primary"
              style={{ padding: '7px 15px', fontSize: 13 }}
              disabled={strokes.length === 0}
              onClick={handleSubmitCheck}
            >
              <Check size={14} /> 写好了，检查
            </button>
          </>
        ) : (
          <>
            <button
              id="freehand-retry-btn"
              className="btn-secondary"
              style={{ padding: '7px 13px', fontSize: 12.5 }}
              onClick={handleClear}
            >
              <RotateCcw size={13} /> 再写一遍
            </button>
            {!result.passed && onManualConfirm && (
              <button
                id="freehand-confirm-right-btn"
                className="btn-secondary"
                style={{
                  padding: '7px 12px',
                  fontSize: 12.5,
                  borderColor: '#86cb9f',
                  color: '#166534',
                }}
                onClick={handleConfirmSelfRight}
                title="对照浅绿色标准字后，如果确认写对了可以手动计为通过"
              >
                <CheckCircle2 size={13} /> 核对是对的
              </button>
            )}
          </>
        )}
        {extraButtons}
      </div>

      {/* Live / Result Feedback Toast */}
      <div
        id="freehand-status-toast"
        className={`status-toast ${result ? (result.passed ? 'success' : 'info') : 'info'}`}
        style={{
          width: '100%',
          ...(result && !result.passed
            ? { background: '#fdf2f0', borderColor: '#f1b5aa', color: '#9c2b1e' }
            : {}),
        }}
      >
        {result ? (
          <div>
            <strong>{result.passed ? '✓ 写对了！' : '✕ 写错了！'}</strong> {result.feedbackZh}
            {result.metrics?.refStrokes > 0 && (
              <span style={{ opacity: 0.8, marginLeft: 6, fontSize: 12 }}>
                （已写 {result.metrics.userStrokes} 笔 / 标准 {result.metrics.refStrokes} 画）
              </span>
            )}
          </div>
        ) : (
          <div>
            {promptStatus}
            {strokes.length > 0 && (
              <span style={{ marginLeft: 6, fontWeight: 700, color: 'var(--brand-green)' }}>
                （已落笔 {strokes.length} 笔，写完后点「写好了，检查」）
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
