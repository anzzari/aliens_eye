#!/usr/bin/env python3
"""Озвучка предупреждений: бесплатный локальный синтез Supertonic 3 (pip install supertonic), нужен ffmpeg.
Добавить фразу: впиши строку в LINES, запусти скрипт, затем node tools/manifest.mjs.  python build_voice.py [id ...]"""
import sys,os,subprocess,json,numpy as np
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets','voice')
LINES={ # id: ru, en, ko, tr
'near':('Осторожно. Кто-то рядом.','Careful. Something is close.','조심해. 누군가 가까이 있어.','Dikkat et. Yakında biri var.'),
'charge':('Барс! Беги!','Leopard! Run!','눈표범이다! 도망쳐!','Pars! Kaç!'),
'grab':('Вырывайся!','Break free!','뿌리쳐!','Kurtul!'),
'gone':('Опасность миновала.','The danger has passed.','위험은 지나갔어.','Tehlike geçti.'),
'alarm':('Стадо бежит! За ними, наверх!','The herd is running! Follow them, uphill!','무리가 달아난다! 위쪽으로 따라가!','Sürü kaçıyor! Peşlerinden, yukarı!'),
'rocks':('Камнепад! Уходи в сторону!','Rockfall! Get out of the way!','낙석이다! 옆으로 피해!','Kaya düşüyor! Yana kaç!'),
'storm':('Надвигается буран.','A blizzard is coming.','눈보라가 다가온다.','Kar fırtınası geliyor.'),
'hurt':('Ты тяжело ранен.','You are badly wounded.','크게 다쳤어.','Ağır yaralısın.'),
'hungry':('Пора поесть.','You need to eat.','먹이를 먹어야 해.','Bir şeyler yemelisin.'),
'night':('Темнеет. Будь осторожен.','It is getting dark. Be careful.','어두워지고 있어. 조심해.','Hava kararıyor. Dikkatli ol.'),
'seen':('Тебя заметили!','You have been spotted!','들켰어!','Fark edildin!'),
'wary':('Они насторожились. Замри.','They are wary. Freeze.','경계하고 있어. 움직이지 마.','Tedirgin oldular. Kıpırdama.'),
'kill':('Добыча твоя.','The prey is yours.','사냥에 성공했어.','Av senin.'),
'rival':('Это чужая территория.','This is someone else’s territory.','여긴 다른 표범의 영역이야.','Burası başkasının bölgesi.'),
}
if __name__=='__main__':
    from supertonic import TTS
    t=TTS(auto_download=True);st=t.get_voice_style(voice_name=os.environ.get('VOICE','M3'));want=sys.argv[1:] or list(LINES)
    for i in want:
        for lang,txt in zip(('ru','en','ko','tr'),LINES[i]):
            wav,_=t.synthesize(txt,voice_style=st,lang=lang,total_steps=12,speed=.86);a=np.asarray(wav,dtype=np.float32).reshape(-1);a/=max(1e-6,np.abs(a).max())
            d=os.path.join(OUT,lang);os.makedirs(d,exist_ok=True)
            subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(t.sample_rate),'-ac','1','-i','-','-af','silenceremove=start_periods=1:start_threshold=-58dB:start_silence=0.06,areverse,silenceremove=start_periods=1:start_threshold=-58dB:start_silence=0.06,areverse,loudnorm=I=-17','-ar','44100','-b:a','56k',f'{d}/{i}.mp3'],input=a.tobytes(),check=True)
        print(i,flush=True)
