import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, act, fireEvent, waitFor } from '@testing-library/react';
import { bus } from '../../src/bus/store';
import { settings } from '../../src/voice/settings';
import { VoiceJack } from '../../src/ui/instruments/VoiceJack';
import { BrainJack } from '../../src/ui/instruments/BrainJack';
import { CoachStrip } from '../../src/ui/instruments/CoachStrip';

describe('jacks', () => {
  beforeEach(() => {
    bus.getState().reset();
    settings.getState().reset();
  });

  it('lamps are dark until a server answered', () => {
    render(
      <>
        <VoiceJack />
        <BrainJack />
      </>,
    );
    expect(screen.getByRole('status', { name: /voice off/i })).toHaveAttribute('data-status', 'off');
    expect(screen.getByRole('status', { name: /brain off/i })).toHaveAttribute('data-status', 'off');
    act(() => bus.getState().set('tts_status', 'ok'));
    expect(screen.getByRole('status', { name: /voice ok/i })).toBeInTheDocument();
  });

  it('brain mode latches persist to settings and reset the lamp', () => {
    render(<BrainJack />);
    fireEvent.click(screen.getByRole('button', { name: 'LLM' }));
    expect(settings.getState().brain.mode).toBe('llm');
    fireEvent.click(screen.getByRole('button', { name: 'OFF' }));
    expect(settings.getState().brain.mode).toBe('off');
    expect(bus.getState().signals.brain_status).toBe('off');
  });

  it('connects by provider name and restores the chosen default after switching providers', async () => {
    const fetch = vi.fn(async (url: string, init: RequestInit) => {
      if (url.endsWith('/status')) return Response.json({saved:false});
      expect(url).toBe('/api/providers/anthropic/models');
      expect(JSON.parse(String(init.body))).toEqual({key:'dummy-test-key'});
      return Response.json({models:['model-a','model-b']});
    });
    vi.stubGlobal('fetch',fetch);
    try {
      render(<BrainJack />);
      const select = screen.getByLabelText('AI provider');
      fireEvent.change(select,{target:{value:'anthropic'}});
      const input = screen.getByLabelText('API key');
      await waitFor(() => expect(input).toBeEnabled());
      fireEvent.change(input,{target:{value:'dummy-test-key'}});
      fireEvent.click(screen.getByRole('button',{name:'Save key & load models'}));
      await screen.findByRole('option',{name:'model-b'});
      fireEvent.change(screen.getByLabelText('Default model'),{target:{value:'model-b'}});
      expect(localStorage.getItem('cymatyx-voice-settings')).not.toContain('dummy-test-key');
      fireEvent.change(select,{target:{value:'openai'}});
      fireEvent.change(select,{target:{value:'anthropic'}});
      await waitFor(() => expect(screen.getByLabelText('API key')).toBeEnabled());
      expect(screen.getByLabelText('Default model')).toHaveValue('model-b');
      expect(settings.getState().brain).toMatchObject({mode:'llm',provider:'anthropic',model:'model-b'});
    } finally { vi.unstubAllGlobals(); }
  });

  it('the strip shows exactly the last line and the mute latch writes the bus', () => {
    render(<CoachStrip />);
    expect(screen.getByTestId('coach-strip')).toHaveTextContent('--');
    act(() => bus.getState().set('coach_last_line', 'Got you — 68 beats a minute.'));
    expect(screen.getByTestId('coach-strip')).toHaveTextContent('68 beats');
    fireEvent.click(screen.getByRole('button', { name: 'COACH' }));
    expect(bus.getState().signals.coach_enabled).toBe(false);
  });
});
