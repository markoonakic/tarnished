import { useEffect, useRef, useState } from 'react';
import api from '@/lib/api';

export interface TranscriptionJobSummary {
  id: string;
  media_id: string;
  state: string;
  stage: string;
}

const running = (job: TranscriptionJobSummary) =>
  ['queued', 'preparing', 'transcribing'].includes(job.state);

// Follows a running transcription for the round page, also when the panel is
// closed: polls while a job runs and calls onDone once it has finished.
export function useActiveTranscription(
  roundId: string,
  version: unknown,
  onDone: () => void
) {
  const [job, setJob] = useState<TranscriptionJobSummary | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    let seen = false;
    async function poll() {
      try {
        const response = await api.get<TranscriptionJobSummary[]>(
          `/api/rounds/${roundId}/transcriptions`
        );
        if (!alive) return;
        const current = response.data.find(running) ?? null;
        setJob(current);
        if (current) {
          seen = true;
          timer = window.setTimeout(() => void poll(), 1500);
        } else if (seen) {
          seen = false;
          done.current();
        }
      } catch {
        if (alive) setJob(null);
      }
    }
    void poll();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [roundId, version]);
  return job;
}
