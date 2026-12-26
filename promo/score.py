"""Writes the reel's music. Everything here is synthesised from scratch - no sampled
or licensed material - so the track can be shared with the video anywhere.

The one idea: the music is cut off at the same instant the network is, leaving a bare
room hum, and it comes back when the app reloads with no connection."""
import numpy as np, wave, sys

SR = 48000

def secs(x):          return int(round(x * SR))
def hz(midi):         return 440.0 * 2 ** ((midi - 69) / 12.0)

def place(buf, start, sig, gain=1.0, pan=0.0):
    """Mix a mono signal into the stereo buffer at `start` seconds."""
    i = secs(start)
    n = min(len(sig), len(buf) - i)
    if n <= 0: return
    l, r = gain * (1 - max(0.0, pan)), gain * (1 + min(0.0, pan))
    buf[i:i + n, 0] += sig[:n] * l
    buf[i:i + n, 1] += sig[:n] * r

def decay(n, tau):    return np.exp(-np.arange(n) / (SR * tau))
def attack(n, a):
    e = np.ones(n); k = min(secs(a), n)
    if k: e[:k] = np.linspace(0, 1, k) ** 1.6
    return e

def pad(midi, dur, detune=0.14):
    """A soft stacked-sine pad: three slightly detuned voices, gentle swell."""
    n = secs(dur); tt = np.arange(n) / SR; f = hz(midi); out = np.zeros(n)
    for k, (mul, amp) in enumerate([(1, 1.0), (2, .22), (3, .09), (4, .05)]):
        for d in (-detune, 0.0, detune):
            out += amp * np.sin(2 * np.pi * (f * mul + d * mul) * tt + k * 1.7)
    env = attack(n, 0.35) * np.minimum(1.0, decay(n, dur * 0.9) * 1.6)
    return out / 4.6 * env

def pluck(midi, dur=0.5, bright=0.5):
    n = secs(dur); tt = np.arange(n) / SR; f = hz(midi)
    sig = np.sin(2 * np.pi * f * tt) + bright * 0.5 * np.sin(2 * np.pi * 2 * f * tt) \
          + bright * 0.22 * np.sin(2 * np.pi * 3 * f * tt)
    return sig / 1.7 * decay(n, 0.17) * attack(n, 0.004)

def bass(midi, dur=0.55):
    n = secs(dur); tt = np.arange(n) / SR; f = hz(midi)
    sig = np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * 2 * f * tt)
    return sig / 1.3 * decay(n, 0.22) * attack(n, 0.006)

def kick(dur=0.3):
    n = secs(dur); tt = np.arange(n) / SR
    f = 52 + 110 * np.exp(-tt / 0.028)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(n, 0.09)

def hat(dur=0.05, level=1.0):
    n = secs(dur); rng = np.random.default_rng(7)
    noise = rng.standard_normal(n)
    noise = np.diff(np.concatenate(([0.0], noise)))        # a cheap high-pass
    return noise / 3.2 * decay(n, 0.012) * level

def bell(midi, dur=2.6, level=1.0):
    """Inharmonic partials: the sound of the app coming back."""
    n = secs(dur); tt = np.arange(n) / SR; f = hz(midi); out = np.zeros(n)
    for mul, amp, tau in [(1, 1.0, .9), (2.01, .5, .6), (3.01, .3, .4), (4.17, .2, .3), (5.43, .12, .22)]:
        out += amp * np.sin(2 * np.pi * f * mul * tt) * decay(n, tau * (dur / 2.6))
    return out / 2.2 * level

def powerdown(dur=0.55):
    """The sound of the signal going. A falling tone with a breath of noise."""
    n = secs(dur); tt = np.arange(n) / SR
    f = 440 * np.exp(-tt / 0.14) + 40
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(n, 0.13)
    rng = np.random.default_rng(3)
    air = rng.standard_normal(n) * decay(n, 0.05) * 0.1
    return (tone * 0.8 + air) * 0.9

def hum(dur):
    """What is left when everything stops: a very low room tone."""
    n = secs(dur); tt = np.arange(n) / SR
    return (np.sin(2 * np.pi * 54 * tt) * 0.5 + np.sin(2 * np.pi * 108 * tt) * 0.12) \
           * (0.030 + 0.008 * np.sin(2 * np.pi * 0.7 * tt))

def echo(buf, delay=0.26, fb=0.26, n_rep=3):
    out = buf.copy()
    for i in range(1, n_rep + 1):
        d = secs(delay * i); g = fb ** i
        if d < len(buf): out[d:] += buf[:len(buf) - d] * g
    return out

# Am - F - C - G, two bars each: warm, and it never resolves hard, so it loops cleanly.
CHORDS = [(57, [57, 60, 64], 45), (53, [53, 57, 60], 41), (60, [60, 64, 67], 48), (55, [55, 59, 62], 43)]

def score(dur, cut, back, signal_returns, bpm=100):
    """cut = the network is cut; back = the app reloads; signal_returns = online again."""
    beat = 60.0 / bpm; bar = 4 * beat
    n = secs(dur + 1.0)
    music = np.zeros((n, 2))        # everything that the cut silences
    always = np.zeros((n, 2))       # the hum and the cut itself: these survive it

    # --- the groove, from the first bar to the end, in two halves around the cut
    t = 0.0; i = 0
    while t < dur:
        root, notes, low = CHORDS[i % len(CHORDS)]
        after = t >= back                      # the second half, once the app is back
        intro = t < bar                        # bar one: pad only, let it breathe
        place(music, t, pad(root, bar * 1.55), 0.30 if not after else 0.34, -0.12)
        place(music, t, pad(notes[2], bar * 1.55), 0.16, 0.18)
        if not intro:
            for b in range(4):                 # bass on 1 and 3, kick with it
                bt = t + b * beat
                if b in (0, 2):
                    place(music, bt, bass(low), 0.5)
                    place(music, bt, kick(), 0.34)
                place(music, bt + beat / 2, hat(level=0.5 if b % 2 else 0.8), 0.22, 0.1 if b % 2 else -0.1)
            seq = [notes[0] + 12, notes[2] + 12, notes[1] + 12, notes[2] + 12,
                   notes[0] + 24 if after else notes[0] + 12, notes[2] + 12, notes[1] + 12, notes[2] + 12]
            for k, m in enumerate(seq):        # eighth-note arp, a touch right
                place(music, t + k * beat / 2, pluck(m, 0.5, 0.6 if after else 0.42),
                      0.17 if not after else 0.21, 0.22)
        t += bar; i += 1

    # --- the cut: stop the music dead, leave the room tone
    gap = max(0.0, back - cut)
    k = secs(cut)
    fade = np.linspace(1, 0, secs(0.05))[:, None]           # 50 ms, so it stops, not clicks
    music[k:k + len(fade)] *= fade
    music[k + len(fade):secs(back - 0.02)] = 0.0
    place(always, cut, powerdown(), 0.5)
    place(always, cut + 0.1, hum(gap + 0.4), 1.0, -0.05)
    place(always, cut + 0.1, hum(gap + 0.4), 1.0, 0.05)

    # --- the app comes back, with no network: a bell, then the groove again
    place(always, back - 0.02, echo(bell(72, 2.8)), 0.42, 0.0)
    place(always, back + 0.08, bell(79, 1.8), 0.14, 0.15)
    rise = secs(0.5); j = secs(back)
    music[j:j + rise] *= np.linspace(0, 1, rise)[:, None]

    # --- the signal comes back at the end: one quiet, bright chime
    if signal_returns and signal_returns < dur:
        place(always, signal_returns, bell(84, 1.6), 0.10, -0.2)

    mix = music + always
    mix = np.tanh(mix * 1.25) * 0.82                         # soft saturation, no hard clip
    out = mix[:secs(dur)]
    f = np.linspace(0, 1, secs(0.25))[:, None]; out[:len(f)] *= f
    g = np.linspace(1, 0, secs(0.8))[:, None]; out[-len(g):] *= g
    return out

def write(path, a):
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(path, round(len(a) / SR, 2), 's   peak', round(float(np.abs(a).max()), 3))

if __name__ == '__main__':
    dur, cut, back, ret, out = float(sys.argv[1]), float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
    write(out, score(dur, cut, back, ret))
