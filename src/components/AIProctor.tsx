import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { ProctorLog } from '../types/proctor';

interface AIProctorProps {
  candidateName: string;
  onViolation: (log: Omit<ProctorLog, 'id' | 'timestamp' | 'candidateName'>) => void;
  isActive: boolean;
}

export const AIProctor: React.FC<AIProctorProps> = ({
  candidateName,
  onViolation,
  isActive
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const requestRef = useRef<number>();
  const yoloInterval = useRef<number>();

  const faceRef = useRef<FaceLandmarker | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const lastViolation = useRef<Record<string, number>>({});
  const eyeFrames = useRef(0);
  const yoloBusy = useRef(false);

  // Screenshot
  const captureScreenshot = () => {
    if (!videoRef.current) return null;

    const video = videoRef.current;
    if (video.videoWidth === 0) return null;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL('image/png');
  };

  // Trigger Violation
  const triggerViolation = useCallback(
    (type: any, description: string, riskScore: number) => {
      const now = Date.now();

      if (
        lastViolation.current[type] &&
        now - lastViolation.current[type] < 3000
      ) {
        return;
      }

      lastViolation.current[type] = now;

      onViolation({
        type,
        description,
        riskScore,
        screenshot: captureScreenshot() || undefined
      });
    },
    [onViolation]
  );

  // Setup Camera + Face Model
  useEffect(() => {
    async function setup() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );

        faceRef.current = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numFaces: 5
        });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: 1280,
            height: 720,
            facingMode: 'user'
          }
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
            setIsInitializing(false);
          };
        }
      } catch (err) {
        console.error(err);
        setError('Failed to initialize camera');
      }
    }

    setup();

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (yoloInterval.current) clearInterval(yoloInterval.current);

      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  // YOLO Request
  const runYolo = async () => {
    if (!videoRef.current || yoloBusy.current) return;

    const frame = captureScreenshot();
    if (!frame) return;

    try {
      yoloBusy.current = true;

      const res = await fetch('/api/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: frame })
      });

      const data = await res.json();

      if (data.phone && data.phoneCount >= 1) {
        triggerViolation('PHONE', 'Mobile phone detected', 50);
      }

      if (data.multiplePersons) {
        triggerViolation(
          'MULTIPLE_FACE',
          'Multiple persons detected',
          40
        );
      }

      if (data.personCount === 0) {
        triggerViolation('NO_FACE', 'No person detected', 20);
      }
    } catch (err) {
      console.error(err);
    } finally {
      yoloBusy.current = false;
    }
  };

  // Main Detection Loop
  const detect = useCallback(() => {
    if (!isActive || !videoRef.current || !faceRef.current) {
      requestRef.current = requestAnimationFrame(detect);
      return;
    }

    const video = videoRef.current;

    if (video.readyState < 2) {
      requestRef.current = requestAnimationFrame(detect);
      return;
    }

    const time = performance.now();

    const face = faceRef.current.detectForVideo(video, time);

    // Looking Away
    if (face.faceLandmarks.length > 0) {
      const lm = face.faceLandmarks[0];

      const nose = lm[1];
      const leftEye = lm[33];
      const rightEye = lm[263];

      const center = (leftEye.x + rightEye.x) / 2;
      const offset = Math.abs(nose.x - center);

      const lookingAway =
        offset > 0.045 ||
        nose.y < 0.35 ||
        nose.y > 0.7;

      if (lookingAway) {
        eyeFrames.current++;
      } else {
        eyeFrames.current = Math.max(0, eyeFrames.current - 1);
      }

      if (eyeFrames.current > 8) {
        triggerViolation(
          'LOOKING_AWAY',
          'Candidate looked away from screen',
          15
        );
        eyeFrames.current = 0;
      }
    }

    requestRef.current = requestAnimationFrame(detect);
  }, [isActive, triggerViolation]);

  useEffect(() => {
    if (!isInitializing) {
      requestRef.current = requestAnimationFrame(detect);
    }
  }, [isInitializing, detect]);

  // Real YOLO Timer
  useEffect(() => {
    if (!isActive || isInitializing) return;

    yoloInterval.current = window.setInterval(() => {
      runYolo();
    }, 700);

    return () => {
      if (yoloInterval.current) clearInterval(yoloInterval.current);
    };
  }, [isActive, isInitializing]);

  return (
    <div className="w-full h-full relative bg-black rounded-xl overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="w-full h-full object-cover"
      />

      {isInitializing && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
          Initializing AI...
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-red-500 px-4 text-center">
          {error}
        </div>
      )}
    </div>
  );
};