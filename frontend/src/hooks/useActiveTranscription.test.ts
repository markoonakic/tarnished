import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import api from '@/lib/api';
import { useActiveTranscription } from './useActiveTranscription';

afterEach(() => vi.restoreAllMocks());

it('follows a running job without the panel and reloads once when it ends', async () => {
  const running = {
    id: 'job',
    media_id: 'media',
    state: 'transcribing',
    stage: 'structuring',
  };
  const get = vi
    .spyOn(api, 'get')
    .mockResolvedValueOnce({ data: [running] })
    .mockResolvedValue({
      data: [{ ...running, state: 'complete', stage: 'complete' }],
    });
  const onDone = vi.fn();
  const { result } = renderHook(() =>
    useActiveTranscription('round', 1, onDone)
  );
  await waitFor(() => expect(result.current?.stage).toBe('structuring'));
  await waitFor(() => expect(result.current).toBeNull(), { timeout: 4000 });
  expect(onDone).toHaveBeenCalledOnce();
  expect(get).toHaveBeenCalledWith('/api/rounds/round/transcriptions');
});

it('does not reload when no job was running', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: [] });
  const onDone = vi.fn();
  const { result } = renderHook(() =>
    useActiveTranscription('round', 1, onDone)
  );
  await waitFor(() => expect(api.get).toHaveBeenCalled());
  expect(result.current).toBeNull();
  expect(onDone).not.toHaveBeenCalled();
});
