import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

type CoinState = 'superposition' | 'collapsing' | 'heads' | 'tails';

interface CoinData {
  id: number;
  state: CoinState;
  result: 'heads' | 'tails' | null;
  wavePhase: number;
}

interface Stats {
  heads: number;
  tails: number;
  observations: number;
}

const PANEL_TABS = ['シングル', 'もつれ', '統計'] as const;
type PanelTab = typeof PANEL_TABS[number];

export default function App() {
  const [tab, setTab] = useState<PanelTab>('シングル');
  const [coin, setCoin] = useState<CoinData>({ id: 0, state: 'superposition', result: null, wavePhase: 0 });
  const [stats, setStats] = useState<Stats>({ heads: 0, tails: 0, observations: 0 });
  const [entangled, setEntangled] = useState<{ a: CoinData; b: CoinData; resolved: boolean }>({
    a: { id: 1, state: 'superposition', result: null, wavePhase: 0 },
    b: { id: 2, state: 'superposition', result: null, wavePhase: 0 },
    resolved: false,
  });
  const [history, setHistory] = useState<Array<'heads' | 'tails'>>([]);
  const [observing, setObserving] = useState(false);
  const [showInfo, setShowInfo] = useState<{ title: string; text: string } | null>(null);

  const animFrameRef = useRef<number>(0);
  const phaseRef = useRef(0);

  useEffect(() => {
    let running = true;
    const animate = () => {
      if (!running) return;
      phaseRef.current += 0.04;
      setCoin(prev => prev.state === 'superposition' ? { ...prev, wavePhase: phaseRef.current } : prev);
      setEntangled(prev => prev.a.state === 'superposition'
        ? { ...prev, a: { ...prev.a, wavePhase: phaseRef.current }, b: { ...prev.b, wavePhase: phaseRef.current + Math.PI } }
        : prev);
      animFrameRef.current = requestAnimationFrame(animate);
    };
    animFrameRef.current = requestAnimationFrame(animate);
    return () => { running = false; cancelAnimationFrame(animFrameRef.current); };
  }, []);

  const observeSingle = useCallback(() => {
    if (coin.state !== 'superposition' || observing) return;
    setObserving(true);
    setCoin(prev => ({ ...prev, state: 'collapsing' }));
    setTimeout(() => {
      const result: 'heads' | 'tails' = Math.random() < 0.5 ? 'heads' : 'tails';
      setCoin(prev => ({ ...prev, state: result, result }));
      setStats(prev => ({
        heads: prev.heads + (result === 'heads' ? 1 : 0),
        tails: prev.tails + (result === 'tails' ? 1 : 0),
        observations: prev.observations + 1,
      }));
      setHistory(prev => [result, ...prev.slice(0, 49)]);
      setObserving(false);
    }, 900);
  }, [coin.state, observing]);

  const resetSingle = useCallback(() => {
    setCoin({ id: coin.id + 1, state: 'superposition', result: null, wavePhase: phaseRef.current });
  }, [coin.id]);

  const observeEntangled = useCallback(() => {
    if (entangled.a.state !== 'superposition' || observing) return;
    setObserving(true);
    setEntangled(prev => ({
      ...prev,
      a: { ...prev.a, state: 'collapsing' },
      b: { ...prev.b, state: 'collapsing' },
    }));
    setTimeout(() => {
      const resultA: 'heads' | 'tails' = Math.random() < 0.5 ? 'heads' : 'tails';
      const resultB: 'heads' | 'tails' = resultA === 'heads' ? 'tails' : 'heads';
      setEntangled(prev => ({
        ...prev,
        a: { ...prev.a, state: resultA, result: resultA },
        b: { ...prev.b, state: resultB, result: resultB },
        resolved: true,
      }));
      setObserving(false);
    }, 900);
  }, [entangled.a.state, observing]);

  const resetEntangled = useCallback(() => {
    setEntangled({
      a: { id: entangled.a.id + 1, state: 'superposition', result: null, wavePhase: phaseRef.current },
      b: { id: entangled.b.id + 1, state: 'superposition', result: null, wavePhase: phaseRef.current + Math.PI },
      resolved: false,
    });
  }, [entangled.a.id, entangled.b.id]);

  const headsRatio = stats.observations > 0 ? stats.heads / stats.observations : 0.5;

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-inner">
          <span className="header-icon">⚛</span>
          <div>
            <h1 className="header-title">量子コイン</h1>
            <p className="header-sub">観測するまで結果は存在しない</p>
          </div>
        </div>
      </header>

      <div className="tab-bar">
        {PANEL_TABS.map(t => (
          <button
            key={t}
            className={`tab-btn ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'シングル' ? '🪙 シングル' : t === 'もつれ' ? '🔗 量子もつれ' : '📊 統計'}
          </button>
        ))}
      </div>

      <main className="main">
        {tab === 'シングル' && (
          <SinglePanel coin={coin} onObserve={observeSingle} onReset={resetSingle} observing={observing} onInfo={setShowInfo} />
        )}
        {tab === 'もつれ' && (
          <EntangledPanel entangled={entangled} onObserve={observeEntangled} onReset={resetEntangled} observing={observing} onInfo={setShowInfo} />
        )}
        {tab === '統計' && (
          <StatsPanel stats={stats} history={history} headsRatio={headsRatio} />
        )}
      </main>

      {showInfo && (
        <div className="info-overlay" onClick={() => setShowInfo(null)}>
          <div className="info-box" onClick={e => e.stopPropagation()}>
            <h3>{showInfo.title}</h3>
            <p>{showInfo.text}</p>
            <button onClick={() => setShowInfo(null)}>閉じる</button>
          </div>
        </div>
      )}
    </div>
  );
}

function SinglePanel({
  coin, onObserve, onReset, observing, onInfo,
}: {
  coin: CoinData;
  onObserve: () => void;
  onReset: () => void;
  observing: boolean;
  onInfo: (i: { title: string; text: string }) => void;
}) {
  const isDone = coin.state === 'heads' || coin.state === 'tails';
  return (
    <div className="panel">
      <div className="panel-desc">
        <p>量子コインは<strong>観測されるまで</strong>表と裏の<strong>重ね合わせ状態</strong>にあります。<br />
        コイン or ボタンをタップした瞬間、波動関数が収束し結果が確定します。</p>
      </div>

      <div className="coin-stage">
        <WaveBackground phase={coin.wavePhase} collapsed={isDone || coin.state === 'collapsing'} />
        <div
          className={`coin-visual ${coin.state}`}
          onClick={coin.state === 'superposition' ? onObserve : undefined}
          role={coin.state === 'superposition' ? 'button' : undefined}
          tabIndex={coin.state === 'superposition' ? 0 : undefined}
          onKeyDown={coin.state === 'superposition' ? (e) => e.key === 'Enter' && onObserve() : undefined}
          aria-label="コインを観測する"
        >
          {coin.state === 'superposition' && (
            <div className="superposition-display">
              <div className="super-face">表</div>
              <div className="super-sep">⟩+⟨</div>
              <div className="super-face">裏</div>
            </div>
          )}
          {coin.state === 'collapsing' && (
            <div className="collapsing-display">
              <div className="collapse-spin">◎</div>
              <div className="collapse-label">収束中...</div>
            </div>
          )}
          {isDone && (
            <div className="result-display">
              <div className="result-kanji">{coin.state === 'heads' ? '表' : '裏'}</div>
              <div className="result-en">{coin.state === 'heads' ? 'HEADS' : 'TAILS'}</div>
            </div>
          )}
        </div>
      </div>

      <div className="state-label">
        {coin.state === 'superposition' && <span className="state-super">|ψ⟩ = (|表⟩ + |裏⟩) / √2</span>}
        {coin.state === 'collapsing' && <span className="state-collapsing">波動関数 収束中...</span>}
        {(coin.state === 'heads' || coin.state === 'tails') && (
          <span className="state-result">|{coin.state === 'heads' ? '表' : '裏'}⟩ — 観測により確定</span>
        )}
      </div>

      <div className="btn-row">
        {coin.state === 'superposition' && (
          <button className="observe-btn" onClick={onObserve} disabled={observing}>
            👁 観測する（波動関数を収束させる）
          </button>
        )}
        {isDone && (
          <button className="reset-btn" onClick={onReset}>↺ 重ね合わせ状態に戻す</button>
        )}
      </div>

      <div className="info-chips">
        {[
          { label: '重ね合わせとは？', title: '重ね合わせ（スーパーポジション）', text: '量子系は観測されるまで複数の状態が同時に存在します。これはコペンハーゲン解釈の核心で、観測行為そのものが状態を確定させると考えます。シュレーディンガーの猫で有名なパラドックスです。' },
          { label: '波動関数とは？', title: '波動関数（ψ：プサイ）', text: '量子系の状態を記述する数学的関数で、ψ（プサイ）と書きます。二乗すると各状態の出現確率になります。観測によって「収束（崩壊）」し、特定の状態に確定します。' },
          { label: 'コペンハーゲン解釈', title: 'コペンハーゲン解釈', text: 'ボーアとハイゼンベルクが提唱した解釈で、観測されるまで量子系は複数状態の重ね合わせにあり、観測によってのみ状態が確定するとします。最もよく使われますが、哲学的論争が今も続きます。' },
        ].map(({ label, title, text }) => (
          <button key={label} className="info-chip" onClick={() => onInfo({ title, text })}>❓ {label}</button>
        ))}
      </div>
    </div>
  );
}

function EntangledPanel({
  entangled, onObserve, onReset, observing, onInfo,
}: {
  entangled: { a: CoinData; b: CoinData; resolved: boolean };
  onObserve: () => void;
  onReset: () => void;
  observing: boolean;
  onInfo: (i: { title: string; text: string }) => void;
}) {
  const isDone = entangled.resolved;
  return (
    <div className="panel">
      <div className="panel-desc">
        <p>量子もつれ（エンタングルメント）では、2枚のコインがどれほど離れていても<strong>瞬時に相関</strong>します。<br />
        片方を観測するともう片方の状態が即座に決まります。</p>
      </div>

      <div className="entangled-stage">
        <div className="entangled-coin-wrap">
          <div className="entangled-label">コイン A</div>
          <MiniCoin coinData={entangled.a} />
          <div className="mini-state">
            {entangled.a.state === 'superposition' ? '重ね合わせ' :
             entangled.a.state === 'collapsing' ? '収束中...' :
             (entangled.a.result === 'heads' ? '表 ✓' : '裏 ✓')}
          </div>
        </div>

        <div className="entanglement-link">
          <div className={`entangle-beam ${isDone ? 'resolved' : ''}`} />
          <div className="entangle-symbol">⊗</div>
          <div className="entangle-text">{isDone ? '相関確認済み' : '量子もつれ状態'}</div>
        </div>

        <div className="entangled-coin-wrap">
          <div className="entangled-label">コイン B</div>
          <MiniCoin coinData={entangled.b} />
          <div className="mini-state">
            {entangled.b.state === 'superposition' ? '重ね合わせ' :
             entangled.b.state === 'collapsing' ? '収束中...' :
             (entangled.b.result === 'heads' ? '表 ✓' : '裏 ✓')}
          </div>
        </div>
      </div>

      {isDone && (
        <div className="entangle-result-row">
          A: <strong>{entangled.a.result === 'heads' ? '表' : '裏'}</strong>
          B: <strong>{entangled.b.result === 'heads' ? '表' : '裏'}</strong>
          <span className="entangle-note">（必ず反相関）</span>
        </div>
      )}

      <div className="btn-row">
        {!isDone && (
          <button className="observe-btn" onClick={onObserve} disabled={observing}>
            👁 コインAを観測する（Bも瞬時に確定）
          </button>
        )}
        {isDone && (
          <button className="reset-btn" onClick={onReset}>↺ 再度もつれさせる</button>
        )}
      </div>

      <div className="info-chips">
        {[
          { label: '量子もつれとは？', title: '量子もつれ（エンタングルメント）', text: '2つ以上の量子粒子が、どれほど離れていても瞬時に相関する現象です。アインシュタインは「不気味な遠隔作用」と呼び懐疑的でしたが、ベルの不等式実験で存在が確認されました。量子コンピュータや量子暗号の基盤技術です。' },
          { label: '情報は光速超え？', title: 'なぜ光速を超えないのか？', text: 'もつれたコインを観測すると即座に相手が確定しますが、「観測結果は完全にランダム」なため、これを利用して意図的な情報を送ることはできません。コペンハーゲン解釈では、情報の転送には別途古典的な通信（光速以下）が必要です。' },
        ].map(({ label, title, text }) => (
          <button key={label} className="info-chip" onClick={() => onInfo({ title, text })}>❓ {label}</button>
        ))}
      </div>
    </div>
  );
}

function StatsPanel({ stats, history, headsRatio }: { stats: Stats; history: Array<'heads' | 'tails'>; headsRatio: number }) {
  return (
    <div className="panel">
      <div className="panel-desc">
        <p>観測回数が増えるにつれ、表と裏の割合は<strong>理論値 50%</strong>へ近づきます。<br />
        これが「<strong>大数の法則</strong>」の量子版です。</p>
      </div>

      {stats.observations === 0 ? (
        <div className="stats-empty">
          <div className="stats-empty-icon">📊</div>
          <p>「シングル」タブでコインを観測してください</p>
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-card heads-card">
              <div className="stat-value">{stats.heads}</div>
              <div className="stat-label">表</div>
              <div className="stat-ratio">{(headsRatio * 100).toFixed(1)}%</div>
            </div>
            <div className="stat-center">
              <div className="stat-total">{stats.observations}</div>
              <div className="stat-total-label">観測回数</div>
            </div>
            <div className="stat-card tails-card">
              <div className="stat-value">{stats.tails}</div>
              <div className="stat-label">裏</div>
              <div className="stat-ratio">{((1 - headsRatio) * 100).toFixed(1)}%</div>
            </div>
          </div>

          <div className="ratio-bar-wrap">
            <span className="ratio-bar-label">表</span>
            <div className="ratio-bar-outer">
              <div className="ratio-bar-heads" style={{ width: `${headsRatio * 100}%` }} />
              <div className="ratio-bar-center-line" />
            </div>
            <span className="ratio-bar-label">裏</span>
          </div>
          <div className="ratio-bar-note">理論値: 50% ─────────── 50%</div>

          <div className="history-wrap">
            <div className="history-title">直近の観測履歴（最大50回）</div>
            <div className="history-dots">
              {history.map((r, i) => (
                <span key={i} className={`history-dot ${r}`} title={r === 'heads' ? '表' : '裏'} />
              ))}
            </div>
          </div>

          <div className="run-analysis">
            {stats.observations < 10 ? '観測が少なすぎます（10回以上推奨）' :
             Math.abs(headsRatio - 0.5) < 0.1 ? '✅ 非常に均等な分布です' :
             Math.abs(headsRatio - 0.5) < 0.2 ? '🟡 やや偏りがありますが正常範囲' :
             '⚠️ 偏りが大きいです。でもこれも確率の自然な揺らぎです'}
          </div>
        </>
      )}
    </div>
  );
}

function WaveBackground({ phase, collapsed }: { phase: number; collapsed: boolean }) {
  const pts1 = Array.from({ length: 60 }, (_, i) => {
    const x = (i / 59) * 100;
    const y = collapsed ? 50 : 50 + Math.sin(i * 0.4 + phase) * 20 + Math.sin(i * 0.8 - phase * 1.2) * 8;
    return `${x},${y}`;
  }).join(' ');
  const pts2 = Array.from({ length: 60 }, (_, i) => {
    const x = (i / 59) * 100;
    const y = collapsed ? 50 : 50 - Math.sin(i * 0.4 + phase) * 20 - Math.sin(i * 0.8 - phase * 1.2) * 8;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg className={`wave-bg ${collapsed ? 'collapsed' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts1} fill="none" stroke="rgba(139,92,246,0.45)" strokeWidth="0.7" />
      <polyline points={pts2} fill="none" stroke="rgba(196,181,253,0.3)" strokeWidth="0.5" />
    </svg>
  );
}

function MiniCoin({ coinData }: { coinData: CoinData }) {
  const isDone = coinData.state === 'heads' || coinData.state === 'tails';
  return (
    <div className={`mini-coin ${coinData.state}`}>
      {coinData.state === 'superposition' && <span className="mini-super">?</span>}
      {coinData.state === 'collapsing' && <span className="mini-collapse">◎</span>}
      {isDone && <span className="mini-result">{coinData.result === 'heads' ? '表' : '裏'}</span>}
    </div>
  );
}
