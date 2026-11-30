import React, { useEffect, useRef, useState } from 'react';
import { Music2, Pause, Play, SkipForward, Upload, Volume2, VolumeX } from 'lucide-react';
import { BUILTIN_GOSPEL_TRACKS, GospelChoirEngine } from '../utils/gospelAudio.ts';
import type { StoreSettings } from '../types.ts';

interface GospelPlayerProps {
  settings: StoreSettings;
}

export const GospelPlayer: React.FC<GospelPlayerProps> = ({ settings }) => {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [trackIndex, setTrackIndex] = useState(0);
  const [lyricIdx, setLyricIdx] = useState(0);
  const [localAudioUrl, setLocalAudioUrl] = useState('');
  const [localAudioName, setLocalAudioName] = useState('');

  const engineRef = useRef<GospelChoirEngine | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userStoppedRef = useRef(false);

  const activeAudioUrl = localAudioUrl || settings.gospelCustomAudioUrl?.trim() || '';
  const hasCustomAudio = Boolean(activeAudioUrl);
  const currentTrack = BUILTIN_GOSPEL_TRACKS[trackIndex] || BUILTIN_GOSPEL_TRACKS[0];

  useEffect(() => {
    const engine = new GospelChoirEngine();
    engine.setLyricCallback((idx) => setLyricIdx(idx));
    engineRef.current = engine;
    return () => {
      engine.stop();
    };
  }, []);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setVolume(muted ? 0 : volume);
    }
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  useEffect(() => {
    if (!settings.gospelEnabled) {
      engineRef.current?.stop();
      audioRef.current?.pause();
      setPlaying(false);
    }
  }, [settings.gospelEnabled]);

  useEffect(() => {
    if (localAudioUrl && audioRef.current) {
      engineRef.current?.stop();
      audioRef.current.load();
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  }, [localAudioUrl]);

  const startPlayback = () => {
    if (!settings.gospelEnabled) return;
    if (hasCustomAudio && audioRef.current) {
      engineRef.current?.stop();
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else if (engineRef.current) {
      audioRef.current?.pause();
      engineRef.current.setTrackIndex(trackIndex);
      engineRef.current.setVolume(muted ? 0 : volume);
      engineRef.current.start();
      setPlaying(true);
    }
  };

  const stopPlayback = () => {
    engineRef.current?.stop();
    audioRef.current?.pause();
    setPlaying(false);
  };

  const togglePlay = () => {
    if (playing) {
      userStoppedRef.current = true;
      stopPlayback();
    } else {
      userStoppedRef.current = false;
      startPlayback();
    }
  };

  const nextTrack = () => {
    const next = (trackIndex + 1) % BUILTIN_GOSPEL_TRACKS.length;
    setTrackIndex(next);
    setLyricIdx(0);
    if (engineRef.current) {
      engineRef.current.setTrackIndex(next);
      if (playing && !hasCustomAudio) {
        engineRef.current.stop();
        engineRef.current.start();
      }
    }
  };

  const handleQuickLocalMp3 = (file: File) => {
    const url = URL.createObjectURL(file);
    setLocalAudioUrl(url);
    setLocalAudioName(file.name.replace(/\.[^/.]+$/, ''));
    userStoppedRef.current = false;
  };

  // Attempt immediate playback if browser allows, and fall back to first interaction
  useEffect(() => {
    if (!settings.gospelEnabled || !settings.gospelAutoplayOnClick) return;

    if (hasCustomAudio && audioRef.current && !userStoppedRef.current && !playing) {
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => {
          // Browser blocked unmuted autoplay until first interaction; listener below handles it
        });
    }

    const handleFirstInteraction = () => {
      if (!userStoppedRef.current && !playing) {
        startPlayback();
      }
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    window.addEventListener('pointerdown', handleFirstInteraction, { once: true });
    window.addEventListener('keydown', handleFirstInteraction, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.gospelEnabled, settings.gospelAutoplayOnClick, activeAudioUrl]);

  if (!settings.gospelEnabled) return null;

  return (
    <div className="bg-zinc-950 text-white rounded-2xl border border-zinc-800 p-4 space-y-3">
      {hasCustomAudio && (
        <audio
          ref={audioRef}
          src={activeAudioUrl}
          loop
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className="hidden"
        />
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pausar música gospel' : 'Tocar música gospel'}
            className="w-11 h-11 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-zinc-950 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {playing ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-yellow-400 font-bold">
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {localAudioName
                  ? localAudioName
                  : hasCustomAudio
                    ? settings.gospelTrackTitle
                    : currentTrack.title}
              </span>
            </div>
            <p className="text-xs text-zinc-300 truncate mt-0.5">
              {hasCustomAudio
                ? playing
                  ? '♪ Tocando agora: Vem para Linda Lajes, o lugar da construção!'
                  : `${settings.gospelTrackArtist} · Clique no botão amarelo para tocar`
                : playing
                  ? `♪ "${currentTrack.lyrics[lyricIdx]}"`
                  : `${currentTrack.artist} · Clique para ouvir o coral cantando`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!hasCustomAudio && (
            <button
              type="button"
              onClick={nextTrack}
              title="Próximo louvor"
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>Trocar</span>
            </button>
          )}

          <label
            title="Trocar MP3 dos cantores"
            className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Trocar MP3</span>
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleQuickLocalMp3(file);
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 transition-colors cursor-pointer"
          >
            {muted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={(e) => {
              setMuted(false);
              setVolume(Number(e.target.value));
            }}
            aria-label="Volume da música gospel"
            className="w-16 accent-yellow-400 cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};
