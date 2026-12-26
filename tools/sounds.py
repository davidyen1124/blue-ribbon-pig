#!/usr/bin/env python3
"""Builds public/audio from CC0 / public-domain recordings: one .m4a per clip, index.json and SOURCES.md.

usage: python3 -I tools/sounds.py            (needs numpy and ffmpeg; downloads into tools/.sounds, git-ignored)

A take is  cut(source, start, seconds, rate=pitch/speed, db=level, at=delay, f=extra ffmpeg filter).
A clip with several cuts is a mix of them. Freesound sources are the public HQ previews; their page is checked for CC0."""
import numpy as np
from concurrent.futures import ThreadPoolExecutor
import array, html, json, math, os, re, subprocess, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = f'{ROOT}/tools/.sounds', f'{ROOT}/public/audio/s'
RATE, PAD = 44100, 0.06


def cut(src, start=0.0, dur=None, rate=1.0, db=0.0, at=0.0, f=None):
    return dict(src=src, start=start, dur=dur, rate=rate, db=db, at=at, f=f)


C = cut
# name -> list of takes; a take is a cut or a list of cuts (a mix).
B = {
    'hen': [
        C(424076, .08, .64),
        C(424076, 1.45, .35, f='acompressor=threshold=-27dB:attack=.3:ratio=5:release=45'),
        C(536501, .72, .62),
        C(885690, .09, .4),
    ],
    'hen_panic': [C(316920, .22, .66), C(673255, 1.14, .6)],
    'tongue': [[C(72191, .03, .2, db=-4), C(573583, 0, .27, at=.07)]],
    'crunch_eat': [C(235905, .29, .45), C(316926, 0, .49), C(348112, .02, .27)],
    'thud_box': [
        C(465451, .97, .52),
        C(339365, .04, .3),
        C(411678, 2.54, .32, rate=1.08, f='acompressor=threshold=-24dB:ratio=6:attack=.05:release=40:detection=peak'),
    ],
    'boing': [C(540790, .01, .72), C(95613, .03, .6), C(82545, 0, .9), C(537060, .04, .64)],
    'slip': [C(497093, 0, 1.15), C(497092, .03, 1.12)],
    'whoosh': [C(719637, .04, .16), C(719636, .05, .18), C(142348, 1.89, .2, rate=.8), C(683096, .3, .6, rate=1.25)],
    'slap': [C(654051, 1.62, .34, rate=.95), [C(576961, 15.2, .26), C(654051, 3.54, .28, rate=.84, db=-3)]],
    'splat': [
        C(500912, 0, .66, rate=1.09),
        [C(495118, .07, .24), C(546086, 1.8, .51, db=-5, at=.025)],
        [C(495117, .03, .22), C(546089, 2, .44, rate=1.22, db=-4, at=.015)],
    ],
    'bonk': [C(882289, 0, .3), C(529567, .09, .53), C(218460, 0, .14)],
    'stretch': [C(876917, 5.59, .92, rate=1.09), C(645710, .06, .85)],
    'clap_paws': [C(151219, .47, .84, rate=1.09, f='lowpass=f=3700,acompressor=threshold=-24dB:ratio=6:attack=.05:release=40:detection=peak')],
    'cheer': [
        C(863035, .19, 2.26, rate=1.08, f='acompressor=threshold=-28dB:ratio=5:attack=.3:release=55:detection=peak'),
        C(870656, .28, 2.16, rate=1.23, f='afade=t=out:st=1.32:d=0.4'),
    ],
    'china': [C(568758, .13, .3), C(209014, .18, .2), C(206171, .06, .7)],
    'power_on': [
        [
            C(595787, .59, 1.62, rate=1.22, f='acompressor=threshold=-36dB:ratio=4:attack=.5:release=80'),
            C(262510, .32, 1.28, db=-6, at=.05),
        ],
    ],
    'chandelier': [
        [C(629997, .11, .2, rate=1.5), C(506913, 0, .3, rate=1.35, db=-3, at=.08), C(104815, .22, .5, rate=1.7, db=-4, at=.17),
         C(629997, .11, .2, rate=1.8, db=-6, at=.3), C(506913, 0, .3, rate=1.6, db=-7, at=.43), C(104815, .22, .5, rate=1.3, db=-9, at=.55)],
        [C(104815, .22, .5, rate=1.45), C(629997, .11, .2, rate=1.65, db=-3, at=.1), C(506913, 0, .3, rate=1.9, db=-4, at=.2),
         C(104815, .22, .5, rate=1.85, db=-6, at=.34), C(629997, .11, .2, rate=1.4, db=-8, at=.5), C(506913, 0, .3, rate=1.5, db=-10, at=.66)]],
    'balloon_burst': [C(82121, 0, .28)],
    'pump': [C(571275, .09, .45, rate=1.12), C(571275, .62, .4, rate=1.15), C(378359, 5.18, .55, rate=1.32, f='highpass=f=170')],
    'microwave_ding': [C(190582, 0, .45, rate=.88)],
    'water_splash': [
        C(524524, .42, .73, f='acompressor=threshold=-27dB:ratio=5:attack=.05:release=40:detection=peak'),
        C(532886, 1.82, .89, rate=1.07, f='acompressor=threshold=-32dB:ratio=5:attack=.15:release=45'),
    ],
}

# Layers for one-shot effects. Rate applies before mixing.
def variants(src, a, d, *rates):
    return [C(src,a,d,r) for r in rates]

def slide(key, dur, pitches, decay=0, vibrato=0):
    t = np.arange(round(dur*RATE))/RATE
    freq = np.interp(t,np.linspace(0,dur,len(pitches)),pitches)
    phase = np.cumsum(freq*(1+vibrato*np.sin(2*np.pi*13*t)))*(2*np.pi/RATE)
    x = (np.sin(phase)+.22*np.sin(2*phase)+.09*np.sin(3*phase))*np.exp(-decay*t)
    SYN[key] = x * np.minimum(1,(dur-t)*18)
    return C(key)

SYN = {}
BELL = 'lowpass=f=2200,highshelf=f=2600:g=-7'
squeaks = [slide('rubber'+str(i),.31,[390,910+i*85,750,260+i*53],3,.11) for i in range(4)]
SFX = {
    'page_turn': [[C(src,a,d,r),C(489974,.18,.38,r,-8,.16),C(683096,.31,.49,.84,-13)]
                  for src,a,d,r in [(828802,.02,.53,.65),(442857,0,.57,.69),(442857,.01,.56,.59)]],
    'page_land': [C(267481,0,.36),C(267482,0,.25)],
    'page_lift': [C(828802,.03,.18),C(442857,.04,.19)],
    'cover_open': [[C(506665,.05,.66,.88), C(489974,.14,.58,.81,-8,.16),C(484906,.27,.28,.85,0,.78)]],
    'cover_shut': [[C(267481,0,.36,.68),C(465451,.97,.5,.9,-3),C(484906,.27,.28,1,-4,.024)]],
    'popup': [[C(637746,.22,.17,r),C(489974,a,.22,r,-4,.04),C(202230,.19,.16,r,-7)]
              for a,r in zip([.2,.45,.8,1.1,1.44],[.86,1,1.18,.93,1.09])],
    'popdown': [[C(489974,a,.29,.87),C(267482,0,.22,r,-3,.13)] for a,r in [(.1,1.22),(.88,.97)]],
    'squash': [[q,C(500912,0,.5,1.2+i*.09,-1,.12),C(515621,0,.24,.92,-4,.11)] for i,q in enumerate(squeaks)],
    'unsquash': [[C(672965,.19,.36,r),C(622150,.12,.16,r,0,.22)] for r in (1.25,1.49)],
    'letter_pop': variants(202230,.19,.16,.84,1,1.13,1.27),
    'oink': [C(442905,0,.56,1.34),C(442905,.03,.51,1.63),C(650924,.04,.61,1.63),C(650924,1.45,.77,1.5)],
    'piglet_squeal': [[C(518531,.12,.41,r,-4),C(442905,.03,.48,r*1.48,-1,.04)] for r in (1.29,1.53,1.11)],
    'piglets_cheer': [[C(442905,0,.56,1.26+i*.16,0,j*.13) for j,i in enumerate(order)] +
                      [C(650924,.03,1.24,r,-3,.05),C(729273,3.48,1.5,1.36,-4,.23)]
                      for order,r in [([0,3,1,4],1.5),([2,1,4,3,0],1.73)]],
    'sniff': [C(656052,.2,.54,1.29),C(368494,.89,.81,1.6),C(656052,.23,.53,1.69)],
    'snort': [C(652361,2.41,.84,1.18),[C(442905,.02,.31,1.03),C(656052,.22,.43,.86,-4,.09)]],
    'pig_big': [C(442905,0,.56,.79),[C(442905,0,.56,.9),C(442905,0,.56,.76,-3,.36)]],
    'cluck': B['hen'][:3], 'hen_scream': B['hen_panic'],
    'wings': [C(240469),[C(240469,0,.56,.85),C(405552,0,.56,1.22,-5)]],
    'egg_crack': [C(244721),C(244735)],
    'egg_flip': [[C(683096,.3,.53,r), C(495118,.07,.24,r,0,.35/r),C(546086,1.8,.36,r,-5,.36/r)] for r in (1.1,1.35)],
    'egg_land': B['splat'][1:], 'chirp': [C(200331,2.25,.36),C(200331,2.78,.28)],
    'growl': [C(829986,0,.93,.9), C(401820,1,.82,.73),C(401820,9.4,1.1,1.14)],
    'howl': [C(753896,.28,2.6,1.23,f='lowpass=f=2200,aecho=0.8:0.75:115:0.27')],
    'gulp': variants(531755,.14,.42,1,.81), 'slurp': [C(568043,.16,1.15),C(19277)],
    'lick': B['tongue'], 'teeth_ping': [[slide('glint',.62,[2040,2032,2032],8),C(629997,.11,.2,1.72,-4)]],
    'drool': [[C(523687,0,.19,r),C(539823,.94,.31,r,-6,.08)] for r in (.67,.89)],
    'paper_wobble': [C(489974,a,.72,r) for a,r in [(0,.81),(.45,.67),(.96,.94)]],
    'glass_smack': [[C(654051,1.62,.34),C(416288,.25,.35,.72,-5)]],
    'glass_squeak': [[C(540146,3.24,1.58,1.31),C(645710,.06,.85,.71,-3)]],
    'cartoon_fall': [slide('fall'+str(i),d,[970,1310,1030,650,185],.6,.022) for i,d in enumerate((.69,1.03))],
    'whimper': [C(461526,1.33,1.53)],
    'salt': [C(816981,.05,.57),C(816981,.55,.64,1.2)],
    'pour_sauce': [C(700151,0,1.46,.91),C(116396,.28,1.68,.86)],
    'veg_drop': [[C(119914,a,.21,1.33),C(334200,.11,.19,1.42,-4),C(202230,.19,.16,r,-6,.064)] for a,r in [(.546,.71),(1.166,.91)]],
    'bath_plop': [[C(523687,0,.19,r),C(524524,.42,.73,r,-2,.04)] for r in (.88,1.21)],
    'bubble_pop': [slide('blip'+str(i),.122,[f,f*2.7,f*3.4],37) for i,f in enumerate((380,530,710))],
    'flour_poof': [[C(728541,.01,.39,r),C(592572,0,.59,r*1.4,-3)] for r in (.9,1.13,1.35)],
    'breadcrumbs': [C(334200,.11,.32,.74),C(508598,.06,.45,.81)],
    'crunch': B['crunch_eat'],
    'oil_drop_in': [[C(524524,.42,.69,.73),C(709951,4.47,2.03,1,1),C(547519,1.25,1.66,.9,1,.09)]],
    'pan_clang': [C(202012,.06,1.42),C(816971),[C(813440,1.85,1.15,.75),C(202012,.06,1.34,1.51,-4,.04)]],
    'plate': B['china'][:2],
    'cloche_open': [[C(206171,.06,.7),C(202012,.09,1.63,1.38,-4)]],
    'cloche_close': [[C(813440,1.85,1),C(568758,.13,.3,.86)]],
    'timer_ding': B['microwave_ding'], 'cutlery': variants(322395,.05,.88,1,.82),
    'stamp': [C(470710,.5,.32),[C(470710,.5,.32,.82),C(339365,.04,.3,1,-4)]],
    'tape_out': [C(765649,.56,.94),C(565501,.22,.85)],
    'tape_snap': [C(707713,.43,.86),C(765649,2.09,1.04)],
    'fan_click': [C(457037,.04,.14)], 'pump': B['pump'], 'stretch': B['stretch'],
    'balloon_fly': [C(765811,.05,1.82,.73)], 'pop_big': B['balloon_burst'],
    'gate': [[C(767058,.58,1.4),C(323564,.56,1.17,.83,-2)]],
    'thunder': [[C(195436,.54,3.4),C(187767,.14,1.7,.91,-3)],[C(195436,2.72,4.1,1.11),C(187767,.14,1.8,1.23,-5,.16)]], 'school_bell': [C(378394,.16,3)],
    'chalk': variants(447925,0,.48,1,.76),
    'water_rise': [[C(754321,3,2),C(532886,1.82,.89,.7,-2,.45),C(539823,.91,1.65,1,-5,.3)]],
    'swim': [C(524524,.42,.43,1.27),C(532886,2.05,.6,1.22)], 'splash': B['water_splash'],
    'boing': B['boing'][:3], 'slip': B['slip'], 'bonk': B['bonk'], 'whoosh': B['whoosh'],
    'thud': B['thud_box'], 'slap': B['slap'], 'skid': [[C(540146,3.07,.77,1.49),C(455673,6.6,.58,1.22,-3)]],
    'crash': [[C(202012,.06,1.55,r),C(322395,.05,.88,r,-2,.13),C(813440,1.85,1,1/r,-1,.34),
               C(206171,.06,.7,r,-4,.52),C(816971,0,.54,r,-3,.78)] for r in (.81,1.26)],
    'feathers': [[C(405552,0,.59,1.4),C(489974,.41,.63,1.37,-5,.19)]],
    'sparkle': B['chandelier'],
    # one real reception bell, struck again and again like a guest in a hurry (a scale would sound like a game); the fifth is a dud
    'star_ding': [C(398281,0,.95*r,r,f=BELL+',afade=t=out:st=0.06:d=0.88:curve=cub') for r in (.655,.645,.662,.65)]
               + [[C(398281,0,.03,.6,-6,f='lowpass=f=2500'),C(795433,3.72,.22,.9,f='lowpass=f=3000'),C(465451,.97,.3,1.1,-5,.03,f='lowpass=f=1500')]],
    'angels': [[C(392172,.1,2*r,r,-i*2) for i,r in enumerate((1,1.25,1.5))]],
    'fanfare': [[C(397355,.02,1.3),C(170583,.01,.78,.92,-7,.59)]],
    'record_scratch': [C(71853)], 'camera_flash': [[C(271010,.7,.56),C(456988,.04,.72,1.4,-6,.13)]],
    'neon_on': B['power_on'], 'cheer': B['cheer'], 'clap': B['clap_paws'], 'laugh_small': [C(678668,.09,.98,1.2)],
    'ui_tap': variants(268108,0,.05,1,1.27), 'lamp_click': [[C(348224,0,.05),C(457037,.04,.14,.91,-4,.11)]],
    'chop': [C(795433,2.42,1.25,.8,f='lowpass=f=4200')], 'chop_last': [[C(795433,3.72,.5,.7,f='lowpass=f=3000'),C(465451,.97,.52,.8,-6,f='lowpass=f=1800')]], 'door_shut': [C(406635,.4,1.02)],
}
LOOPS = {
    'sizzle_loop': (709951,6,4,.4,None),
    'bubbles_loop': (539823,.61,3,.32,None),
    'oil_boil_loop': (547519,.16,4.4,.5,'asetrate=28000,aresample=44100,bass=g=8'),
    'timer_tick_loop': (434841,4.56,2,.08,'highpass=f=640'),
    'fan_loop': (162367,15.78,1.55,.15,None),
    'run_loop': (197212,.275,2.11,.02,'asetrate=65000,aresample=44100'),
    'crickets_loop': (424871,.6,5,.31,None),
    'stew_loop': ('stew',0,9,.55,None)
}


def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=120) as r:
                return r.geturl(), r.read()
        except Exception as e:  # rate limits
            err = e
            time.sleep(20 * (i + 1))
    raise err


def meta_load():
    p = f'{SRC}/meta.json'
    return json.load(open(p)) if os.path.exists(p) else {}


META = meta_load()


def source(src):
    """Path of a source file, fetching it (and checking a Freesound page says CC0) if missing."""
    os.makedirs(SRC, exist_ok=True)
    if isinstance(src, str):
        path = f'{SRC}/{src}.wav'
        x = SYN[src]
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','-',path],
                       input=np.float32(.88*x/max(abs(x))).tobytes(),check=True)
        return path
    path, key = f'{SRC}/{src}.mp3', str(src)
    if not os.path.exists(path) or not os.path.getsize(path) or key not in META:
        url, page = get(f'https://freesound.org/s/{src}/')
        page = page.decode('utf8', 'replace')
        if not re.search(r'href="https?://creativecommons\.org/publicdomain/zero/1\.0/?"', page) or 'creativecommons.org/licenses/' in page:
            sys.exit(f'{src}: not CC0')
        mp3 = re.search(r'https://cdn\.freesound\.org/previews/\d+/%d_\d+-[lh]q\.mp3' % src, page).group(0).replace('-lq', '-hq')
        title = html.unescape(re.search(r'property="og:title" content="([^"]*)"', page).group(1))
        data = get(mp3)[1]
        open(path, 'wb').write(data)
        user = url.split('/people/')[1].split('/')[0]
        META[key] = dict(title=title.removesuffix(f' by {user}'), user=user, url=url, licence='CC0 1.0')
        json.dump(META, open(f'{SRC}/meta.json', 'w'), indent=0)
    return path


def decode(path, start=0.0, dur=None, rate=1.0, filters=None, channels=1):
    chain = [f'atrim=start={start}' + (f':duration={dur}' if dur else ''), 'asetpts=PTS-STARTPTS', f'aresample={RATE}']
    if rate != 1.0:
        chain += [f'asetrate={int(RATE * rate)}', f'aresample={RATE}']
    if filters:
        chain.append(filters)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-af', ','.join(chain), '-ac', str(channels),
                          '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return array.array('f', raw)


def peak(x):
    return max(max(x), -min(x)) if len(x) else 1.0


def scale(x, g):
    return array.array('f', (v * g for v in x))


def loudness(x, channels):
    """Integrated LUFS; short material is repeated so the meter has enough to gate on."""
    if not len(x):
        raise ValueError("Empty audio cut")
    y = x
    while len(y) / channels < RATE * 3:
        y = y + x
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-',
                        '-af', 'ebur128', '-f', 'null', '-'], input=y.tobytes(), capture_output=True, check=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode())[-1])


def encode(name, x, channels, kbps):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-',
                    '-map_metadata', '-1', '-c:a', 'aac', '-b:a', f'{kbps}k', '-movflags', '+faststart', f'{OUT}/{name}.m4a'],
                   input=x.tobytes(), check=True)


def one_shot(name, take):
    cuts = take if isinstance(take, list) else [take]
    mix = array.array('f')
    for c in cuts:
        x = decode(source(c['src']), c['start'], c['dur'], c['rate'], ','.join(filter(None, ['highpass=f=45', c['f']])))
        x = scale(x, 10 ** (c['db'] / 20) / (peak(x) or 1))
        n = min(len(x) // 2, int(.012 * RATE))  # no click where a cut ends
        for i in range(n):
            x[-1 - i] *= i / n
        off = int(c['at'] * RATE)
        if len(mix) < off + len(x):
            mix.extend([0.0] * (off + len(x) - len(mix)))
        for i, v in enumerate(x):
            mix[off + i] += v
    # the attack starts at once
    th = peak(mix) * .032
    first = next((i for i, v in enumerate(mix) if abs(v) > th), 0)
    mix = mix[max(0, first - int(.002 * RATE)):]
    n_in, n_out = int(.002 * RATE), min(len(mix) // 4, int(.15 * RATE) if len(mix) > RATE else int(.02 * RATE))
    for i in range(min(n_in, len(mix))):
        mix[i] *= i / n_in
    for i in range(n_out):
        mix[-1 - i] *= i / n_out
    # Round isolated peaks on quieter takes to match their siblings.
    drive = {'page_turn_1': 1.9, 'oink_1': 1.95, 'oink_2': 1.83,
             'snort_1': 2.65, 'wings_1': 2.1, 'slurp_1': 1.95,
             'paper_wobble_3': 2.1, 'pan_clang_2': 2.2, 'pan_clang_3': 1.85,
             'tape_out_2': 2.25, 'thud_1': 2, 'thud_2': 1.8}.get(name)
    if drive:
        mix = array.array('f', np.tanh(np.array(mix) * (drive / peak(mix))))
    mix = scale(mix, min(10 ** ((-19-loudness(mix,1))/20), .68 / peak(mix)))
    encode(name, mix, 1, 72)
    return dict(file=f'{name}.m4a', dur=round(len(mix) / RATE, 3))


def looped(name, body, channels, kbps):
    """Level, pad with the other end of the loop (so encoder delay cannot open a gap) and write."""
    g = 10 ** ((-20 - loudness(body, channels)) / 20)
    g = min(g, 0.68 / (peak(body) or 1))
    body = scale(body, g)
    p = int(PAD * RATE) * channels
    encode(name, body[-p:] + body + body[:p], channels, kbps)
    secs = len(body) / channels / RATE
    return dict(file=f'{name}.m4a', dur=round(secs + 2 * PAD, 3), loop=[PAD, round(PAD + secs, 4)])


def sfx_loop(name, src, start, secs, xfade, filt):
    x = decode(source(src), start, secs + xfade, filters=','.join(filter(None, ['highpass=f=45', filt])))
    n, f = int(secs * RATE), int(xfade * RATE)
    f = min(f, len(x) - n)
    body = x[:n]
    for i in range(f):  # equal power: what follows the end fades out over the start
        t = i / f * math.pi / 2
        body[i] = body[i] * math.sin(t) + x[n + i] * math.cos(t)
    if name in ('timer_tick_loop','run_loop'):
        # Rotate the cycle so the first transient follows the encoder guard.
        onset = next(i for i,v in enumerate(body) if abs(v) > peak(body)*.06)
        offset = (onset + int(PAD*RATE) - int(.004*RATE)) % len(body)
        body = body[offset:] + body[:offset]
    return looped(name, body, 1, 72)


def stew():
    # nothing above 1.6 kHz: the crickets that were here before rang at 3.4 kHz all through the last page
    x = np.array(decode(source(124584),4,8.2,.8,'lowpass=f=1500:p=2,lowpass=f=1500:p=2,lowpass=f=1800:p=2'))
    t = np.arange(len(x))/RATE
    motor = np.cumsum(np.interp(t,[0,2,4,4.5,7,10],[86,95,133,102,118,88]))*2*np.pi/RATE
    SYN['stew'] = x/max(abs(x))*.5+.06*np.sin(2*np.pi*120*t)+sum(
        np.sin(motor*n)/n**.64 for n in range(1,10))*.044/(1+(t-4.2)**2)


def sources_md():
    rows = ['# Sound sources','', 'Built with `tools/sounds.py`. Each linked Freesound page identified its HQ preview as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).',
            'Original synthesis uses swept oscillators for squeaks, glints, drips, falls and pops, plus a motor and fridge under the simmering pot.', '',
            '| Clips | Recording | Author | Licence |','|---|---|---|---|']
    used = {}
    for name, cuts in jobs.items():
        for c in cuts if isinstance(cuts,list) else [cuts]:
            used.setdefault(c['src'],set()).add(name)
    for name,args in LOOPS.items():
        used.setdefault(args[0],set()).add(name)
    used.setdefault(124584,set()).add('stew_loop')
    for src,names in used.items():
        clips = ', '.join(sorted(names))
        if isinstance(src,str):
            rows.append(f'| {clips} | Synthesized ({src}) | Original | Original |')
        else:
            m = META[str(src)]
            rows.append(f"| {clips} | [{m['title'].replace('|','/')}]({m['url']}) | {m['user']} | CC0 1.0 |")
    open(f'{OUT}/SOURCES.md','w').write('\n'.join(rows)+'\n')


jobs = {f'{k}_{i}' if len(v)>1 else k:take for k,v in SFX.items() for i,take in enumerate(v,1)}

def render(name):
    return one_shot(name,jobs[name]) if name in jobs else sfx_loop(name,*LOOPS[name])


if __name__ == '__main__':
    os.makedirs(OUT,exist_ok=True)
    os.makedirs(SRC,exist_ok=True)
    ids = {c['src'] for take in jobs.values() for c in (take if isinstance(take,list) else [take])}
    ids.update(args[0] for args in LOOPS.values())
    for src in ids:
        if isinstance(src,int):
            source(src)
    stew()
    path = f'{OUT}/index.json'
    index = json.load(open(path)) if sys.argv[1:] else {}
    names = sys.argv[1:] or list(jobs)+list(LOOPS)
    with ThreadPoolExecutor(5) as pool:
        index.update(zip(names,pool.map(render,names)))
    sources_md()
    json.dump(index,open(path+'.tmp','w'),indent=2)
    os.replace(path+'.tmp',path)
    print(len(index),'clips')
