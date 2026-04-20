import React, { useMemo } from 'react';
import { ProctorLog, ProctorState } from '../types/proctor';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import {
  ShieldAlert,
  AlertCircle,
  Clock,
  Download
} from 'lucide-react';
import { motion } from 'motion/react';

interface DashboardProps {
  logs: ProctorLog[];
  state: ProctorState;
  minimalist?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  logs,
  state,
  minimalist = false
}) => {
  const chartData = useMemo(() => {
    return logs.slice(-15).map((log) => ({
      time: new Date(log.timestamp).toLocaleTimeString(),
      risk: log.riskScore
    }));
  }, [logs]);

  const stats = useMemo(() => {
    return {
      phones: logs.filter((l) => l.type === 'PHONE').length,
      eyes: logs.filter((l) => l.type === 'LOOKING_AWAY').length,
      multi: logs.filter((l) => l.type === 'MULTIPLE_FACE').length,
      total: logs.length
    };
  }, [logs]);

  const exportReport = async () => {
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          candidateName: state.candidateName,
          currentRiskScore: state.currentRiskScore,
          logs
        })
      });

      const data = await res.json();

      if (data.success) {
        window.open(data.reportUrl, '_blank');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // ---------------- Minimal Sidebar ----------------
  if (minimalist) {
    return (
      <div className="h-full flex flex-col gap-4 overflow-hidden">

        {/* Risk Meter */}
        <div className="card text-center py-6">
          <div className="text-[10px] uppercase tracking-widest opacity-70">
            Risk Score
          </div>

          <div
            className={`text-5xl font-black mt-2 ${
              state.status === 'low'
                ? 'text-green-400'
                : state.status === 'medium'
                ? 'text-yellow-400'
                : 'text-red-500'
            }`}
          >
            {state.currentRiskScore}%
          </div>

          <div className="mt-4 h-2 rounded-full bg-[var(--bg)] overflow-hidden">
            <motion.div
              animate={{
                width: `${Math.min(state.currentRiskScore, 100)}%`
              }}
              className={`h-full ${
                state.status === 'low'
                  ? 'bg-green-400'
                  : state.status === 'medium'
                  ? 'bg-yellow-400'
                  : 'bg-red-500'
              }`}
            />
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <StatBox label="Phones" value={stats.phones} />
          <StatBox label="Eyes Away" value={stats.eyes} />
          <StatBox label="Multiple" value={stats.multi} />
          <StatBox label="Total" value={stats.total} />
        </div>

        {/* Logs */}
        <div className="card flex-1 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Live Activity
            </h3>

            <span className="text-[10px] text-[var(--accent)] font-bold">
              LIVE
            </span>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {logs
              .slice()
              .reverse()
              .map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3"
                >
                  <div className="flex justify-between text-[10px] opacity-70">
                    <span>
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>

                    {log.riskScore > 0 && (
                      <span className="text-red-400 font-bold">
                        +{log.riskScore}
                      </span>
                    )}
                  </div>

                  <div className="font-semibold text-sm mt-1">
                    {log.type.replaceAll('_', ' ')}
                  </div>

                  <div className="text-[11px] opacity-70 mt-1">
                    {log.description}
                  </div>
                </div>
              ))}
          </div>
        </div>

        <button
          onClick={exportReport}
          className="btn btn-outline w-full justify-center"
        >
          <Download className="w-4 h-4" />
          Export Report
        </button>
      </div>
    );
  }

  // ---------------- Full Dashboard ----------------
  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[var(--accent)]" />
          Security Console
        </h2>

        <button
          onClick={exportReport}
          className="btn btn-outline text-xs"
        >
          Export
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatBox label="Risk" value={`${state.currentRiskScore}%`} />
        <StatBox label="Alerts" value={logs.length} />
        <StatBox label="Status" value={state.status} />
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="time" fontSize={10} />
            <YAxis fontSize={10} />
            <Tooltip />
            <Area
              type="monotone"
              dataKey="risk"
              stroke="var(--accent)"
              fill="var(--accent)"
              fillOpacity={0.2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const StatBox = ({
  label,
  value
}: {
  label: string;
  value: string | number;
}) => (
  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-center">
    <div className="text-lg font-bold">{value}</div>
    <div className="text-[10px] uppercase opacity-70 mt-1">
      {label}
    </div>
  </div>
);