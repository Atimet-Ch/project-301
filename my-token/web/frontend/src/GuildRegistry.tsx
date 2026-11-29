import { useEffect, useRef, useState } from 'react';
import { Crest, Scene } from './Artwork';
import { api, connectWallet, signMessage, walletMatches } from './wallet';
import { playSound } from './sound';

type Screen = 'unconnected' | 'signing';
type Session = { address: string; demo: boolean; expiresAt?: number };
type Sound = 'latch' | 'paper' | 'seal';

const steps = [
  ['เชื่อมต่อกระเป๋า', 'Wallet Connected'],
  ['ขอชุดรหัสยืนยันจากเซิร์ฟเวอร์', 'Server-side Nonce'],
  ['ลงนามรับรองตัวตน', 'Signature Verification']
];

export function GuildRegistry() {
  const [screen, setScreen] = useState<Screen>('unconnected');
  const [session, setSession] = useState<Session | null>(null);
  const [step, setStep] = useState(0);
  const [sound, setSound] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoFlow, setDemoFlow] = useState(false);
  const generation = useRef(0);
  const sessionRef = useRef<Session | null>(null);
  const busyRef = useRef(false);

  function effect(kind: Sound) { if (sound) playSound(kind); }
  function setCurrentSession(value: Session | null) {
    sessionRef.current = value;
    setSession(value);
  }

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const response = await fetch('/api/session');
        if (response.status === 401) return;
        if (!response.ok) throw new Error('ไม่สามารถตรวจสอบเซสชันได้');
        const data: { address: string; expiresAt: number } = await response.json();
        if (!active) return;
        if (window.ethereum && await walletMatches(window.ethereum, data.address)) {
          if (active && !busyRef.current) {
            setCurrentSession({ address: data.address, demo: false, expiresAt: data.expiresAt });
          }
        } else if (active && !busyRef.current) {
          await api<void>('logout', {});
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'ไม่สามารถตรวจสอบเซสชันได้');
      }
    }
    void restore();

    const ethereum = window.ethereum;
    const changed = () => {
      generation.current++;
      if (sessionRef.current && !sessionRef.current.demo) {
        setCurrentSession(null);
        setScreen('unconnected');
        setError('บัญชีหรือเครือข่ายเปลี่ยน กรุณาเชื่อมต่อใหม่');
        void api<void>('logout', {}).catch(cause => {
          setError(`ไม่สามารถยกเลิกเซสชัน: ${cause instanceof Error ? cause.message : 'เกิดข้อผิดพลาด'}`);
        });
      }
    };
    ethereum?.on('accountsChanged', changed);
    ethereum?.on('chainChanged', changed);
    ethereum?.on('disconnect', changed);
    return () => {
      active = false;
      ethereum?.removeListener('accountsChanged', changed);
      ethereum?.removeListener('chainChanged', changed);
      ethereum?.removeListener('disconnect', changed);
    };
  }, []);

  useEffect(() => {
    if (!session || session.demo || !session.expiresAt) return;
    const timer = window.setTimeout(() => {
      setCurrentSession(null);
      setScreen('unconnected');
      setError('เซสชันหมดอายุ กรุณาเชื่อมต่อใหม่');
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session]);

  async function connect(demo: boolean) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    setDemoFlow(demo);
    setStep(1);
    setScreen('signing');
    effect('latch');
    let authenticated = false;
    try {
      if (demo) {
        for (const current of [1, 2, 3]) {
          setStep(current);
          await new Promise(resolve => setTimeout(resolve, 350));
        }
        setCurrentSession({ address: '0x0000000000000000000000000000000000000001', demo: true });
      } else {
        const ethereum = window.ethereum;
        if (!ethereum) throw new Error('ไม่พบ MetaMask กรุณาติดตั้งส่วนขยายก่อนเชื่อมต่อ');
        const address = await connectWallet(ethereum);
        const version = generation.current;
        setStep(2);
        const challenge = await api<{ message: string }>('challenge', { address });
        setStep(3);
        const signature = await signMessage(ethereum, address, challenge.message);
        if (version !== generation.current || !await walletMatches(ethereum, address)) throw new Error('บัญชีหรือเครือข่ายเปลี่ยน กรุณาลองใหม่');
        const verified = await api<{ address: string; expiresAt: number }>('verify', { signature });
        authenticated = true;
        if (version !== generation.current || !await walletMatches(ethereum, address)) {
          throw new Error('บัญชีหรือเครือข่ายเปลี่ยน กรุณาลองใหม่');
        }
        setCurrentSession({ address: verified.address, demo: false, expiresAt: verified.expiresAt });
      }
      effect('seal');
    } catch (cause) {
      const rejected = typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === 4001;
      let message = rejected ? 'ยกเลิกการเชื่อมต่อหรือลงนามแล้ว' : cause instanceof Error ? cause.message : 'เชื่อมต่อไม่สำเร็จ';
      if (authenticated) {
        try {
          await api<void>('logout', {});
        } catch (logoutError) {
          message += `; ไม่สามารถยกเลิกเซสชัน: ${logoutError instanceof Error ? logoutError.message : 'เกิดข้อผิดพลาด'}`;
        }
      }
      setError(message);
      setScreen('unconnected');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function disconnect() {
    if (busyRef.current || !session) return;
    busyRef.current = true;
    setBusy(true);
    try {
      if (!session.demo) await api<void>('logout', {});
      setCurrentSession(null);
      setScreen('unconnected');
      setError('');
      effect('latch');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ไม่สามารถตัดการเชื่อมต่อได้');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function copyAddress() {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.address);
      setError('คัดลอกที่อยู่กระเป๋าแล้ว');
      effect('paper');
    } catch {
      setError('ไม่สามารถคัดลอกที่อยู่กระเป๋าได้');
    }
  }

  const shortAddress = session ? `${session.address.slice(0, 6)}...${session.address.slice(-4)}` : '';
  
  return <div className="title-screen" style={{backgroundImage: `url('/images/mine-town-bg.jpg')`}}>
    <Scene />

    {/* Top-left Status Bar */}
    <div className="top-bar">
      <div className="mini-status">
        <span className="status-indicator"></span>
        Hoodi Testnet (Simulated Economy • No Real Value)
      </div>
    </div>

    {/* Top-right Sound Toggle */}
    <div className="sound-btn-bar">
      <button
        type="button"
        onClick={() => setSound(!sound)}
        className="mini-status hover:text-amber-200 transition-colors"
        title={sound ? 'ปิดเสียง' : 'เปิดเสียง'}
      >
        {sound ? '🔊' : '🔇'}
      </button>
    </div>

    <div className="title-content">
      {/* Error Message */}
      {error && <div role="status" className="mb-8 max-w-sm px-6 py-4 bg-red-900/30 backdrop-filter backdrop-blur-sm text-amber-100 text-sm cavern-tagline">
        {error}{!window.ethereum && screen === 'unconnected' && error.startsWith('ไม่พบ MetaMask') && <> · <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer" className="text-amber-300 underline hover:text-amber-100">ติดตั้ง MetaMask</a></>}
      </div>}

      {/* Section 1: Game Emblem & Title */}
      <div className="mb-12 text-center">
        <div className="mb-6 flex justify-center">
          <div className="relative">
            <div className="absolute inset-0 opacity-20 blur-lg" style={{background: 'radial-gradient(circle, #f6d378 0%, transparent 70%)'}}></div>
            <Crest />
          </div>
        </div>
        <h1 className="cavern-title mb-2">SKB CAVERN</h1>
        <p className="cavern-subtitle">THE HOLLOW • MINING EXPEDITION</p>
      </div>

      {/* Section 2: Medieval Filigree Divider */}
      <div className="ornamental-divider mb-12 w-full max-w-sm">
        <div className="divider-line"></div>
        <div className="divider-gem">◆</div>
        <div className="divider-line"></div>
      </div>

      {/* Section 3: Action Buttons & Status */}
      {screen === 'unconnected' && (
        <div className="flex flex-col gap-6 max-w-sm w-full">
          <button 
            type="button" 
            disabled={busy} 
            onClick={() => void connect(false)}
            className="btn-medieval w-full text-white"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor">
              <path d="m2 5 6.8 2.2L12 10l3.2-2.8L22 5l-1.6 9.2L12 21l-8.4-6.8L2 5Z" fill="currentColor"/>
            </svg>
            <span>เชื่อมต่อด้วย METAMASK</span>
          </button>

          <div className="text-center">
            <button 
              type="button" 
              disabled={busy} 
              onClick={() => void connect(true)}
              className="text-link-medieval"
            >
              ทดลองเข้าสู่ระบบแบบจำลอง (Testnet Demo)
            </button>
          </div>

          <p className="cavern-tagline text-center text-xs">
            ลงนามเพื่อยืนยันตัวตนเท่านั้น • ไม่เสียค่า Gas
          </p>
        </div>
      )}

      {/* Signing Process - Hidden */}

      {/* Connected State */}
      {session && screen !== 'signing' && (
        <div className="w-full max-w-sm text-center">
          <div className="mb-6 p-6 bg-amber-900/20 backdrop-filter backdrop-blur-sm">
            <div className="cavern-subtitle mb-4">
              <span className="wax-seal">◆</span> เชื่อมต่อแล้ว <span className="wax-seal">◆</span>
            </div>
            {!session.demo && <p className="cavern-tagline">{shortAddress}</p>}
          </div>

          <div className="space-y-4">
            <button
              type="button"
              disabled={busy}
              onClick={disconnect}
              className="btn-medieval w-full text-white"
            >
              ตัดการเชื่อมต่อ
            </button>
            
            <button
              type="button"
              disabled={busy}
              onClick={copyAddress}
              className="text-link-medieval text-center w-full"
            >
              {session.address}
            </button>
          </div>
        </div>
      )}
    </div>
  </div>;
}
