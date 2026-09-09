#!/usr/bin/env python3
"""Deterministically synthesize the original Neon Heist 48 kHz audio package."""
from __future__ import annotations

import math
import wave
from pathlib import Path
import numpy as np

SR = 48_000
BAR = 60.0 / 98.0 * 4.0
OUT = Path("assets/audio/masters")
RNG = np.random.default_rng(0x4E454F4E)

def envelope(length: int, attack=.006, release=.12):
    env = np.ones(length)
    a, r = min(length, int(SR*attack)), min(length, int(SR*release))
    if a: env[:a] = np.linspace(0, 1, a)
    if r: env[-r:] *= np.linspace(1, 0, r)
    return env

def tone(freq: float, seconds: float, kind="soft", gain=.2):
    t = np.arange(int(SR*seconds))/SR
    if kind == "metal": signal = np.sin(2*np.pi*freq*t)+.35*np.sin(2*np.pi*freq*2.71*t)+.2*np.sin(2*np.pi*freq*4.13*t)
    elif kind == "glass": signal = np.sin(2*np.pi*freq*t)+.3*np.sin(2*np.pi*freq*2*t)
    else: signal = np.sin(2*np.pi*freq*t)+.18*np.sin(2*np.pi*freq*2*t)
    return signal*envelope(len(t))*gain

def add(track, signal, at, pan=0):
    start=int(at*SR); end=min(len(track),start+len(signal)); signal=signal[:end-start]
    track[start:end,0]+=signal*math.sqrt((1-pan)/2); track[start:end,1]+=signal*math.sqrt((1+pan)/2)

def write(path: Path, samples):
    path.parent.mkdir(parents=True, exist_ok=True)
    peak=max(1e-9,float(np.max(np.abs(samples)))); samples=np.clip(samples*(.72/peak),-1,1)
    pcm=(samples*32767).astype("<i2")
    with wave.open(str(path),"wb") as f:
        f.setnchannels(2 if samples.ndim==2 else 1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())

def music():
    duration=BAR*32; n=round(duration*SR)
    base=np.zeros((n,2)); blackout=np.zeros((n,2))
    roots=[73.416,73.416,87.307,65.406]
    for bar in range(32):
        root=roots[bar%4]
        for beat in range(4):
            at=bar*BAR+beat*BAR/4
            add(base,tone(root, .46,"soft",.22),at,(-.18 if beat%2==0 else .18))
            add(base,tone(293.665 if beat%2==0 else 349.228,.065,"metal",.055),at+.01,.35)
            if beat in (1,3): add(base,tone(110,.09,"metal",.06),at,-.35)
        for eighth in range(8):
            at=bar*BAR+eighth*BAR/8
            noise=RNG.normal(0,.018,int(SR*.045))*envelope(int(SR*.045),.001,.04)
            add(base,noise,at,.5 if eighth%2 else -.5)
            if eighth%2: add(blackout,tone(146.832,.10,"glass",.07),at,.25 if eighth%4==1 else -.25)
        if bar%4==3:
            add(base,tone(220,.32,"glass",.07),bar*BAR+BAR*.72,0)
            add(blackout,tone(293.665,.42,"metal",.08),bar*BAR+BAR*.68,0)
    fade=min(int(SR*.02),n//2)
    for track in (base,blackout):
        track[:fade]*=np.linspace(0,1,fade)[:,None]; track[-fade:]*=np.linspace(1,0,fade)[:,None]
    write(OUT/"music_base_98bpm.wav",base); write(OUT/"music_blackout_stem_98bpm.wav",blackout)

def sfx():
    specs={
      "ui_click":(920,.055,"glass"),"ui_cancel":(520,.08,"soft"),"reel_start":(120,.22,"metal"),"reel_stop":(180,.16,"metal"),
      "key_land":(660,.18,"metal"),"vault_open":(82,.48,"metal"),"vault_upgrade":(440,.28,"glass"),"circuit_join":(293.665,.52,"glass"),
      "scatter_collect":(110,.34,"soft"),"blackout_enter":(55,.90,"metal"),"retrigger":(349.228,.54,"glass"),"payout_tick":(1174,.045,"glass"),
      "payout_small":(587.33,.30,"glass"),"big_end":(293.665,.72,"glass"),"mega_end":(349.228,.90,"glass"),"epic_end":(440,1.10,"glass"),
      "cap_end":(73.416,1.30,"metal"),"network_notice":(196,.34,"soft")}
    for name,(freq,duration,kind) in specs.items():
        variants=3 if name in {"ui_click","reel_stop","key_land","payout_tick"} else 1
        for variant in range(variants):
            signal=tone(freq*(1+(variant-1)*.018),duration,kind,.35)
            if name=="circuit_join":
                signal=np.pad(signal,(0,int(SR*.26)))
                for offset,note in ((0,293.665),(.11,349.228),(.22,440.0)):
                    part=tone(note,.28,"glass",.18); start=int(offset*SR); signal[start:start+len(part)]+=part
            stereo=np.column_stack((signal,signal))
            suffix=f"_v{variant+1}" if variants>1 else ""
            write(OUT/f"{name}{suffix}.wav",stereo)

if __name__=="__main__":
    music(); sfx()
    print(f"generated audio in {OUT} at {SR} Hz, loop={BAR*32:.5f}s")
