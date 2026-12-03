"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface RecordedAudio {
  blob: Blob;
  mimeType: string;
  extension: string;
  durationMs: number;
  url: string;
}

const MAX_RECORDING_MS = 12_000;
const MIN_RECORDING_MS = 300;

const MIME_CANDIDATES = [
  "audio/mp4",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
];

function detectSupportedMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "";
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  for (const candidate of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return "";
}

function getExtensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("mp4") || lower.includes("m4a") || lower.includes("aac")) {
    return "m4a";
  }
  if (lower.includes("ogg")) {
    return "ogg";
  }
  if (lower.includes("wav")) {
    return "wav";
  }
  return "webm";
}

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [lastRecording, setLastRecording] = useState<RecordedAudio | null>(
    null
  );

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUrlRef = useRef<string | null>(null);
  const onCompleteCallbackRef = useRef<((rec: RecordedAudio) => void) | null>(
    null
  );

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const clearRecording = useCallback(() => {
    if (lastUrlRef.current) {
      URL.revokeObjectURL(lastUrlRef.current);
      lastUrlRef.current = null;
    }
    setLastRecording(null);
    setElapsedMs(0);
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore teardown errors
        }
      }
      stopTracks();
      if (lastUrlRef.current) {
        URL.revokeObjectURL(lastUrlRef.current);
      }
    };
  }, [clearTimers, stopTracks]);

  const stopRecording = useCallback(() => {
    clearTimers();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        stopTracks();
        setIsRecording(false);
      }
    } else {
      stopTracks();
      setIsRecording(false);
    }
  }, [clearTimers, stopTracks]);

  const startRecording = useCallback(
    async (onComplete?: (rec: RecordedAudio) => void) => {
      setError(null);
      onCompleteCallbackRef.current = onComplete ?? null;

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setError(
          "Microphone recording isn't available here. Open this page in Safari (HTTPS) to record."
        );
        return false;
      }

      if (typeof MediaRecorder === "undefined") {
        setError(
          "Your browser does not support MediaRecorder. Update iOS Safari to 14.3+."
        );
        return false;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        const chosenMime = detectSupportedMimeType();
        const options: MediaRecorderOptions = chosenMime
          ? { mimeType: chosenMime }
          : {};

        const recorder = new MediaRecorder(stream, options);
        mediaRecorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (event: BlobEvent) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onerror = () => {
          clearTimers();
          stopTracks();
          setIsRecording(false);
          setError("Recording was interrupted. Please try again.");
        };

        recorder.onstop = () => {
          clearTimers();
          stopTracks();
          setIsRecording(false);

          const durationMs = Math.max(0, Date.now() - startTimeRef.current);
          const actualMime =
            recorder.mimeType || chosenMime || "audio/mp4";
          const blob = new Blob(chunksRef.current, { type: actualMime });
          chunksRef.current = [];

          if (durationMs < MIN_RECORDING_MS || blob.size === 0) {
            setError(
              "Recording was too short. Tap record, say the word clearly, then tap stop."
            );
            return;
          }

          if (lastUrlRef.current) {
            URL.revokeObjectURL(lastUrlRef.current);
          }
          const url = URL.createObjectURL(blob);
          lastUrlRef.current = url;

          const recorded: RecordedAudio = {
            blob,
            mimeType: actualMime,
            extension: getExtensionForMime(actualMime),
            durationMs,
            url,
          };
          setLastRecording(recorded);

          if (onCompleteCallbackRef.current) {
            onCompleteCallbackRef.current(recorded);
          }
        };

        // Call start() without small timeslices for reliable iOS Safari MP4 container headers
        recorder.start();
        startTimeRef.current = Date.now();
        setElapsedMs(0);
        setIsRecording(true);

        timerRef.current = setInterval(() => {
          setElapsedMs(Date.now() - startTimeRef.current);
        }, 100);

        autoStopRef.current = setTimeout(() => {
          stopRecording();
        }, MAX_RECORDING_MS);

        return true;
      } catch (err: unknown) {
        stopTracks();
        setIsRecording(false);

        if (err instanceof DOMException) {
          if (
            err.name === "NotAllowedError" ||
            err.name === "PermissionDeniedError"
          ) {
            setError(
              "Microphone permission was denied. Allow microphone access in Safari settings and try again."
            );
            return false;
          }
          if (err.name === "NotFoundError") {
            setError("No microphone was detected on this device.");
            return false;
          }
        }
        setError("Could not start the microphone. Please try again.");
        return false;
      }
    },
    [clearTimers, stopRecording, stopTracks]
  );

  return {
    isRecording,
    elapsedMs,
    error,
    setError,
    lastRecording,
    startRecording,
    stopRecording,
    clearRecording,
  };
}
