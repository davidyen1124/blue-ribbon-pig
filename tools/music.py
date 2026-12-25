# Background music from the local ACE-Step server (MIT, ~/.local/share/ace-step), text only.   python3 tools/music.py [name,name…|all] [seeds]  → .local/music/<name>-<seed>.wav
import json,sys,time,urllib.request,urllib.parse,os
API='http://127.0.0.1:8001'
MIX='recorded in a professional studio, real musicians, rich full modern mix, deep warm bass, wide stereo, punchy live drums'
I='[Intro]\n[Instrumental]\n[Theme - Instrumental]\n[Variation]\n[Theme - Instrumental]\n[Outro]'
S={
 'cover':(84,'A minor',I,f'Sweet and slightly creepy lullaby waltz for a picture book opened at midnight, wind-up music box melody, celesta, soft pizzicato strings, a sleepy bassoon answering, tiny finger cymbals, playful, mischievous, intimate, slow three-four time, {MIX}',False,62,'3'),
 'farm':(112,'G Major',I,f'Silly cheerful farmyard comedy music from the Taiwanese countryside, moon lute and banjo plucking a catchy tune, tuba bassline, accordion, whistled hook, washboard, cowbell, hand claps, clumsy trombone slides, sunny, naive, cartoon humour, {MIX}',False,62,'4'),
 'home':(118,'F Major',I,f'Retro 1970s Taiwanese nakashi lounge comedy, wobbly transistor organ lead melody, cha-cha rhythm, upright bass, cowbell, guiro, muted trumpet with a cheeky answer, vibraphone, kitsch, warm, tongue in cheek, {MIX}',False,62,'4'),
 'school':(138,'D minor',I,f'Pompous villain waltz for a sinister French cooking academy in a cartoon, accordion and harpsichord lead, bassoon and contrabassoon sneaking, pizzicato strings, tuba oom-pah-pah, mock-grand brass, snare rolls, comic suspense, three-four time, {MIX}',False,62,'3'),
 'chase':(168,'E minor',I,f'Frantic cartoon chase galop, Taiwanese suona and small temple gongs and cymbals racing against a drunken brass band, xylophone runs, slapped double bass, breakneck snare drum, slide whistle, wild accordion, hilarious chaos, stop-and-go hits, {MIX}',False,62,'4'),
 'party':(126,'C Major',I,f'Joyful Taiwanese night market victory song, brass band and suona playing a big singable melody, nakashi organ, disco drums, funky bass, hand claps, firecracker accents, crowd shouting hey, triumphant and ridiculous, {MIX}',False,62,'4'),
 'stall':(70,'A minor',I,f'Dark cosy night jazz in an empty market, lone music box melody over upright bass and brushed drums, musical saw, distant erhu, low clarinet, vinyl warmth, slow, polite and deeply suspicious, black comedy, {MIX}',False,62,'4'),
}
def post(p,d):
    r=urllib.request.Request(API+p,json.dumps(d).encode(),{'Content-Type':'application/json'}); return json.load(urllib.request.urlopen(r,timeout=60))
names=sys.argv[1].split(',') if len(sys.argv)>1 and sys.argv[1]!='all' else list(S); seeds=[int(x) for x in (sys.argv[2] if len(sys.argv)>2 else '11,12').split(',')]
os.makedirs('.local/music',exist_ok=True); T={}
for n in names:
    bpm,key,ly,cap,sung,sec,sig=S[n]
    if all(os.path.exists(f'.local/music/{n}-{s}.wav') for s in seeds): continue
    for s in seeds:
        r=post('/release_task',dict(prompt=cap,lyrics=ly,thinking=True,use_cot_caption=False,use_cot_language=False,vocal_language='zh' if sung else 'unknown',bpm=bpm,key_scale=key,time_signature=sig,audio_duration=sec,inference_steps=8,use_random_seed=False,seed=s,batch_size=1,audio_format='wav',task_type='text2music'))
        T[r['data']['task_id']]=(f'{n}-{s}',time.time())
t0=time.time()
while T:
    time.sleep(3)
    for d in post('/query_result',dict(task_id_list=list(T)))['data']:
        if d['status']==0: continue
        n,_=T.pop(d['task_id'])
        try: r=json.loads(d['result'])[0]
        except Exception: r={}
        if d['status']==1 and r.get('file'):
            open(f'.local/music/{n}.wav','wb').write(urllib.request.urlopen(API+r['file'],timeout=120).read()); print(n,'ok',round(time.time()-t0),'s',(r.get('metas') or {}),flush=True)
        else: print(n,'FAILED',str(d)[:300],flush=True)
