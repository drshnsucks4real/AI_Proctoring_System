import React, { useState, useEffect, useCallback } from 'react';
import { AIProctor } from './components/AIProctor';
import { Dashboard } from './components/Dashboard';
import { ProctorLog, ProctorState } from './types/proctor';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldCheck,
  Play,
  Camera,
  CheckCircle2
} from 'lucide-react';

export default function App() {
  const [view, setView] = useState<'auth' | 'exam'>('auth');
  const [candidateName, setCandidateName] = useState('');
  const [logs, setLogs] = useState<ProctorLog[]>([]);
  const [isActive, setIsActive] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);

  const [proctorState, setProctorState] = useState<ProctorState>({
    isExamActive: false,
    candidateName: '',
    currentRiskScore: 0,
    violationsCount: 0,
    lastViolation: null,
    status: 'low'
  });

  // ---------------- Timer ----------------
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (isActive) {
      timer = setInterval(() => setElapsedTime((e) => e + 1), 1000);
    }

    return () => clearInterval(timer);
  }, [isActive]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    return `${h.toString().padStart(2, '0')}:${m
      .toString()
      .padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // ---------------- Handle Violations ----------------
  const handleViolation = useCallback(
    async (
      violation: Omit<ProctorLog, 'id' | 'timestamp' | 'candidateName'>
    ) => {
      const newLog: ProctorLog = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        candidateName: candidateName || 'Candidate',
        ...violation
      };

      setLogs((prev) => [...prev, newLog]);

      setProctorState((prev) => {
        const score = prev.currentRiskScore + violation.riskScore;

        let status: ProctorState['status'] = 'low';
        if (score > 60) status = 'high';
        else if (score > 30) status = 'medium';

        return {
          ...prev,
          currentRiskScore: score,
          violationsCount: prev.violationsCount + 1,
          lastViolation: violation.type,
          status
        };
      });

      try {
        await fetch('/api/logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newLog)
        });

        if (violation.screenshot) {
          await fetch('/api/evidence', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image: violation.screenshot,
              name: candidateName
            })
          });
        }
      } catch (err) {
        console.error(err);
      }
    },
    [candidateName]
  );

  // ---------------- Start Exam ----------------
  const startExam = () => {
    setLogs([]); // 🔥 Clear old logs

    setIsActive(true);
    setView('exam');

    setProctorState({
      isExamActive: true,
      candidateName,
      currentRiskScore: 0,
      violationsCount: 0,
      lastViolation: null,
      status: 'low'
    });

    handleViolation({
      type: 'EXAM_STARTED',
      description: 'Exam session started',
      riskScore: 0
    });
  };

  // ---------------- Verify ----------------
  const verifyFace = () => {
    if (!candidateName.trim()) return;

    setIsVerifying(true);

    setTimeout(() => {
      setIsVerifying(false);
      setIsVerified(true);
    }, 1500);
  };

  // ---------------- Logout ----------------
  const logout = () => {
    setView('auth');
    setCandidateName('');
    setLogs([]);
    setIsActive(false);
    setIsVerified(false);
    setIsVerifying(false);
    setElapsedTime(0);

    setProctorState({
      isExamActive: false,
      candidateName: '',
      currentRiskScore: 0,
      violationsCount: 0,
      lastViolation: null,
      status: 'low'
    });
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">

      {/* HEADER */}
      <header className="h-16 shrink-0 bg-[var(--surface)] border-b border-[var(--border)] flex items-center justify-between px-6">

        <div className="flex items-center gap-4">
          <div className="w-9 h-9 bg-[var(--accent)] rounded-lg flex items-center justify-center font-black text-black">
            S
          </div>

          <div>
            <h1 className="font-bold text-sm uppercase">
              SENTINEL PROCTOR AI
            </h1>

            <p className="text-[10px] text-[var(--text-dim)] font-mono">
              SESSION #{candidateName || 'DEMO'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">

          <div className="text-right">
            <div className="text-[10px] uppercase text-[var(--text-dim)]">
              Candidate
            </div>
            <div className="font-semibold text-sm">
              {candidateName || 'Not Verified'}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[10px] uppercase text-[var(--text-dim)]">
              Elapsed
            </div>
            <div className="font-bold text-sm text-[var(--accent)] font-mono">
              {formatTime(elapsedTime)}
            </div>
          </div>

          {/* 🔥 Logout Button */}
          {view === 'exam' && (
            <button
              onClick={logout}
              className="px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--border)] text-sm"
            >
              Logout
            </button>
          )}
        </div>
      </header>

      {/* MAIN */}
      <main className="flex-1 overflow-hidden">
        <AnimatePresence mode="wait">

          {/* AUTH */}
          {view === 'auth' && (
            <motion.div
              key="auth"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full flex items-center justify-center p-6"
            >
              <div className="card w-full max-w-md p-8">

                <div className="flex flex-col items-center mb-8">
                  <ShieldCheck className="w-12 h-12 text-[var(--accent)] mb-4" />
                  <h2 className="text-xl font-bold">Biometric Portal</h2>
                  <p className="text-sm text-[var(--text-dim)]">
                    Verification required
                  </p>
                </div>

                <div className="space-y-5">
                  <input
                    type="text"
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="Enter your name"
                    className="w-full bg-[var(--bg)] border border-[var(--border)] rounded-lg px-4 py-3"
                  />

                  {!isVerified ? (
                    <button
                      onClick={verifyFace}
                      disabled={!candidateName || isVerifying}
                      className="btn btn-primary w-full justify-center py-3"
                    >
                      {isVerifying ? 'Processing...' : (
                        <>
                          <Camera className="w-5 h-5" />
                          Validate Identity
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={startExam}
                      className="btn w-full justify-center py-3 bg-green-500 text-black"
                    >
                      <Play className="w-5 h-5" />
                      Begin Session
                    </button>
                  )}

                  {isVerified && (
                    <div className="text-green-400 text-sm flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Identity Verified
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* EXAM */}
          {view === 'exam' && (
            <motion.div
              key="exam"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="h-full grid grid-cols-1 xl:grid-cols-[1.2fr_380px] gap-5 p-5"
            >
              <div className="flex flex-col gap-5 min-h-0">

                {/* CAMERA */}
                <div className="h-[320px] md:h-[420px] xl:h-[460px] rounded-xl bg-black border-2 border-[var(--border)] overflow-hidden">
                  <AIProctor
                    isActive={isActive}
                    candidateName={candidateName}
                    onViolation={handleViolation}
                  />
                </div>

                {/* QUESTIONS */}
                <div className="card flex-1 overflow-auto p-8">
                  <h3 className="text-xl font-bold">
                    Sample Question
                  </h3>
                </div>
              </div>

              {/* DASHBOARD */}
              <Dashboard logs={logs} state={proctorState} minimalist />
            </motion.div>
          )}

        </AnimatePresence>
      </main>
    </div>
  );
}